import { decide } from './calibration';
import { describePose, HAND, validLabel, type Example, type Label, type PoseDecision } from '../poseLearning';
import { readCue, ReactionEngine, type Cue } from '../reactionEngine';
import { holdFor, type Model } from './adaptiveProfile';
import type { TrackingResult } from '../types';

export interface Sample {
  values: number[];
  baseline: Label;
  predicted: Label;
  time: number;
  uncertain?: boolean;
  personalUnknown?: boolean;
  defaultUnknown?: boolean;
}

const sameChannel = (a: number[], b: number[]) => a[0] === b[0] && a[HAND] === b[HAND];

/** Discard gaps, changes of tracking channel and transitions between poses.
 * The label is chosen by the person, never by the displayed meme. */
export class ReactionSample {
  private frames: Sample[] = [];
  private lastTime = -Infinity;
  private lastStable: Sample | null = null;

  latest(now: number) {
    const take = this.lastStable;
    return take && now >= take.time && now - take.time < 350 ? take : null;
  }

  push(frame: TrackingResult, rows: Example[]) {
    const values = describePose(frame);
    const base = readCue(frame);
    return this.collect(frame.timestampMs, values, base, decide(frame, values, base, rows), 210);
  }

  collect(
    time: number,
    values: number[] | null,
    base: Cue | null,
    decision: PoseDecision,
    duration: number,
    live = false,
  ) {
    if (!Number.isFinite(time) || time <= this.lastTime) return null;
    const previous = this.frames.at(-1);
    if (!values || !previous || time - this.lastTime > 275 || !sameChannel(previous.values, values)) {
      this.frames = [];
      this.lastStable = null;
    }
    this.lastTime = time;
    if (!values) return null;

    const predicted = decision.cue ?? 'none';
    this.frames.push({
      time,
      values,
      predicted,
      baseline: base ?? 'none',
      uncertain: decision.source === 'conflict',
    });
    this.frames = this.frames.filter((s) => time - s.time <= Math.min(550, duration + 340)).slice(-18);
    this.lastStable = null;
    const minFrames = duration < 150 && predicted === 'wink' ? 2 : 3;
    if (this.frames.length < minFrames || time - this.frames[0].time < duration) return null;
    // Older neutral frames must not impose an extra delay on short live gestures.
    if (live) {
      while (this.frames.length > minFrames && time - this.frames[1].time >= duration) this.frames.shift();
    }
    // Select a robust center for the short burst and reject frames far from it.
    const median = values.map((_, i) => {
      const sorted = this.frames.map((s) => s.values[i]).sort((a, b) => a - b);
      return sorted[Math.floor(sorted.length / 2)];
    });
    const stable = this.frames.filter((s) =>
      s.values.every((v, i) => Math.abs(v - median[i]) <= (i > HAND ? 0.26 : 0.19)),
    );
    if (
      stable.at(-1)?.time !== time ||
      stable.length < Math.max(minFrames, this.frames.length * 0.7) ||
      time - stable[0].time < duration * 0.85
    )
      return null;
    const consensus = (field: 'baseline' | 'predicted'): Label | null => {
      const latest = stable[stable.length - 1][field];
      return stable.filter((f) => f[field] === latest).length >= stable.length * 0.7 ? latest : null;
    };
    const uncertain = stable.filter((f) => f.uncertain).length >= stable.length * 0.7;
    const standard = consensus('baseline');
    const personal = uncertain ? null : consensus('predicted');
    this.lastStable = {
      values: median,
      time,
      baseline: standard ?? 'none',
      predicted: personal ?? 'none',
      uncertain,
      personalUnknown: personal === null,
      defaultUnknown: standard === null,
    };
    return this.lastStable;
  }
}

export interface Match {
  cue: Cue;
  values: number[];
  source: 'default' | 'personal';
}

// Gate the live reaction and the editable snapshot on the same burst. No additional
// waiting period after a pose has already held for the required duration.
export class LiveReactions {
  private buffer = new ReactionSample();
  private engine = new ReactionEngine();
  private last = -Infinity;
  private candidate: Cue | null = null;
  private promptedAt = -Infinity;

  latest(now: number) {
    return this.buffer.latest(now);
  }

  // Retain per-gesture cooldowns when a person corrects a pose they are still holding.
  clearEvidence() {
    this.buffer = new ReactionSample();
    this.candidate = null;
  }

  observe(frame: TrackingResult, model: Model): { match?: Match; question?: Sample } {
    const time = frame.timestampMs;
    if (!Number.isFinite(time) || time <= this.last) return {};
    const holding = time - this.last <= 275 ? this.candidate : null;
    const base = readCue(frame, holding);
    this.last = time;
    const values = describePose(frame);
    const decision = decide(frame, values, base, model.examples, holding);
    const cue = decision.cue && values && validLabel(decision.cue, values) ? decision.cue : null;
    this.candidate = cue;
    const duration = cue ? holdFor(model, cue) : 210;
    const sample = this.buffer.collect(time, values, base, decision, Math.min(duration, 210), true);
    const fired = this.engine.update(cue, time, duration, !!sample && sample.predicted === cue);
    if (fired && sample) {
      return {
        match: {
          cue: fired,
          values: sample.values,
          source: decision.source === 'personal' ? 'personal' : 'default',
        },
      };
    }
    if (sample?.uncertain && time - this.promptedAt >= 12000) {
      this.promptedAt = time;
      return { question: sample };
    }
    return {};
  }
}

export interface Score {
  total: number;
  personal: number;
  standard: number;
}
export const emptyScore: Score = { total: 0, personal: 0, standard: 0 };
export function check(score: Score, sample: Sample, truth: Label): Score {
  return {
    total: score.total + 1,
    personal:
      score.personal + Number(!sample.personalUnknown && !sample.uncertain && sample.predicted === truth),
    standard: score.standard + Number(!sample.defaultUnknown && sample.baseline === truth),
  };
}
