import { classifyPose, HAND, train, type Example, type PoseDecision } from '../poseLearning';
import { faceThresholds, readCue, type Cue, type FaceThresholds } from '../reactionEngine';
import type { TrackingResult } from '../types';
import { revise, type Profile } from './adaptiveProfile';

export const steps = ['none', 'smile', 'like'] as const;
export type Step = (typeof steps)[number];
export type Setup = Partial<Record<Step, number[]>>;

// Indices refer to the versioned movement vector in describePose, never to raw landmarks.
const signals = {
  smile: (x: number[]) => (x[1] + x[2]) / 2,
  surprise: (x: number[]) => x[3],
  pout: (x: number[]) => x[4],
  brow: (x: number[]) => Math.max(x[5], (x[6] + x[7]) / 2),
};

export function setupHint(step: Step, x: number[], draft: Setup): string | null {
  if (step === 'like') {
    if (!x[HAND]) return 'Bring one whole hand into view.';
    // A weak thumbs up is useful, but teaching a different high-scoring sign is not.
    if (x[HAND + 1] < 0.25 || x[HAND + 1] < Math.max(...x.slice(HAND + 2, HAND + 8)))
      return 'Point your thumb up and curl your other fingers.';
    return null;
  }
  if (!x[0]) return 'Move closer so both eyes are visible.';
  if (x[HAND]) return 'Lower your hands for this step.';
  if (Math.max(x[8], x[9]) > 0.65) return 'Open your eyes and look at the camera.';
  if (step === 'none' && (signals.smile(x) > 0.66 || signals.surprise(x) > 0.45))
    return 'Relax your mouth, then hold still.';
  if (
    step === 'smile' &&
    (signals.smile(x) < 0.24 || (draft.none && signals.smile(x) - signals.smile(draft.none) < 0.18))
  )
    return 'Try a clearer smile so it differs from your resting pose.';
  return null;
}

// Commit once, after review. Cancelling or skipping a step never writes examples.
export function calibrate(profile: Profile, draft: Setup): Profile {
  let examples = profile.examples;
  for (const label of steps) {
    const values = draft[label];
    if (!values) continue;
    const hint = setupHint(label, values, draft);
    if (hint) throw new Error(hint);
    examples = train(examples, { label, values });
  }
  if (examples === profile.examples) throw new Error('Choose at least one pose to save.');
  return revise(profile, { ...profile, examples });
}

const cache = new WeakMap<Example[], FaceThresholds>();
// Training always produces a fresh array. Cache derived thresholds for all frames in that revision.
// Use face-only examples so that a rejected hand gesture never redefines the resting face.
export function fitThresholds(rows: Example[]): FaceThresholds {
  const cached = cache.get(rows);
  if (cached) return cached;
  const result = { ...faceThresholds };
  const faces = rows.filter((r) => r.values[0] && !r.values[HAND]);
  const negatives = faces.filter((r) => r.label === 'none');
  if (negatives.length) {
    for (const key of Object.keys(signals) as (keyof FaceThresholds)[]) {
      const positives = faces.filter((r) => r.label === key);
      if (!positives.length) continue;
      const signal = signals[key];
      // Ignore overlapping ranges. With limited evidence, cap the change at six points.
      const highRest = Math.max(...negatives.map((r) => signal(r.values)));
      const lowPose = Math.min(...positives.map((r) => signal(r.values)));
      if (lowPose - highRest < 0.18) continue;
      const limit = Math.min(negatives.length, positives.length) < 2 ? 0.06 : 0.12;
      const base = faceThresholds[key];
      const boundary = (highRest + lowPose) / 2;
      // Ease sensitivity only for a weak deliberate cue. Tighten only near a strong rest signal.
      if (lowPose < base + 0.12 || highRest > base - 0.12) {
        result[key] = Math.max(base - limit, Math.min(base + limit, boundary));
      }
    }
  }
  cache.set(rows, result);
  return result;
}

export function decide(
  frame: TrackingResult,
  values: number[] | null,
  baseline: Cue | null,
  rows: Example[],
  holding: Cue | null = null,
): PoseDecision {
  const vote = classifyPose(values, baseline, rows);
  // Direct corrections, hard negatives, missing evidence and abstentions always win.
  if (vote.source !== 'default' || !rows.length || !values?.[0] || values[HAND]) return vote;
  const tuned = readCue(frame, holding, fitThresholds(rows));
  return tuned === baseline ? vote : { cue: tuned, source: 'personal' };
}
