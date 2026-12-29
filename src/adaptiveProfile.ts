import {
  currentProfile,
  parseExamples,
  readExamples,
  saveExamples,
  type Example,
  type Label,
  train,
} from '../poseLearning';
import { cueIds, type Cue } from '../reactionEngine';

export const speeds = ['Quick', 'Balanced', 'Steady'] as const;
export type Speed = (typeof speeds)[number];
export interface Model {
  examples: Example[];
  speed: Speed;
  adjustments: Partial<Record<Cue, number>>;
}
export interface Profile extends Model {
  previous: Model | null;
}
export type Feedback = 'correct' | 'wrong' | 'slow' | 'false' | 'teach';
export const blankModel = (): Model => ({ examples: [], speed: 'Balanced', adjustments: {} });
export function holdFor(model: Model, cue: Cue) {
  const base = cue === 'wink' ? [120, 145, 240] : [150, 230, 350];
  return Math.min(
    500,
    Math.max(cue === 'wink' ? 110 : 130, base[speeds.indexOf(model.speed)] + (model.adjustments[cue] ?? 0)),
  );
}

// Timing feedback changes the required hold for this cue only. Never label a frame as a side effect of latency feedback.
export function applyFeedback(
  model: Model,
  type: Feedback,
  cue: Cue | null,
  values: number[],
  label?: Label,
): Model {
  const adjustments = { ...model.adjustments };
  if (cue && (type === 'slow' || type === 'false')) {
    const step = type === 'slow' ? -50 : 75;
    adjustments[cue] = Math.max(-100, Math.min(150, (adjustments[cue] ?? 0) + step));
  }
  const truth = type === 'false' ? 'none' : type === 'correct' ? cue : type === 'slow' ? null : label;
  const examples = truth ? train(model.examples, { label: truth, values }) : model.examples;
  return { examples, speed: model.speed, adjustments };
}

function timing(input: Partial<Model> | undefined) {
  const speed: Speed = input?.speed && speeds.includes(input.speed) ? input.speed : 'Balanced';
  const adjustments: Model['adjustments'] = {};
  for (const cue of cueIds) {
    const n = input?.adjustments?.[cue];
    if (typeof n === 'number' && Number.isInteger(n) && n >= -100 && n <= 150) adjustments[cue] = n;
  }
  return { speed, adjustments };
}
const memory = new Map<number, Profile>();
const key = () => 'memisite:adaptive:v2:' + currentProfile();

export function readProfile(): Profile {
  const temporary = memory.get(currentProfile());
  if (temporary) return temporary;
  const examples = readExamples();
  try {
    const raw = localStorage.getItem(key());
    if (raw && raw.length < 160000) {
      const meta = JSON.parse(raw);
      const old = meta?.previous;
      const previous = Array.isArray(old?.examples)
        ? { ...timing(old), examples: parseExamples(JSON.stringify(old.examples)) }
        : null;
      return { examples, ...timing(meta), previous };
    }
  } catch {
    /* Keep existing examples even if metadata is corrupt. */
  }
  return { ...blankModel(), examples, previous: null };
}

export function revise(current: Profile, next: Model): Profile {
  const { examples, speed, adjustments } = current;
  return { ...next, previous: { examples, speed, adjustments } };
}
export function writeProfile(profile: Profile): boolean {
  const { previous, examples, speed, adjustments } = profile;
  // Keep V1 keys readable by existing installations. Clear both slots on Forget.
  const saved = saveExamples(examples);
  let metaSaved = false;
  try {
    if (!previous && !examples.length && speed === 'Balanced' && !Object.keys(adjustments).length) {
      localStorage.removeItem(key());
    } else if (saved) {
      localStorage.setItem(key(), JSON.stringify({ previous, speed, adjustments }));
    }
    metaSaved = true;
  } catch {
    /* If quotas are exhausted, the in-memory profile still works. */
  }
  if (!saved || !metaSaved) {
    memory.set(currentProfile(), profile);
    return false;
  }
  memory.delete(currentProfile());
  return true;
}
export function clearProfile(): Profile {
  return { ...blankModel(), previous: null };
}
