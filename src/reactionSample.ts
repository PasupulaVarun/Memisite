import { describePose, HAND, personalize, type Example, type Label } from '../poseLearning';
import { readCue } from '../reactionEngine';
import type { TrackingResult } from '../types';

export interface Sample {
  values: number[];
  baseline: Label;
  predicted: Label;
  time: number;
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
    const time = frame.timestampMs;
    if (!Number.isFinite(time) || time <= this.lastTime) return null;
    const values = describePose(frame);
    const previous = this.frames.at(-1);
    if (!values || !previous || time - this.lastTime > 275 || !sameChannel(previous.values, values)) {
      this.frames = [];
      this.lastStable = null;
    }
    this.lastTime = time;
    if (!values) return null;

    const base = readCue(frame);
    const predicted = personalize(values, base, rows) ?? 'none';
    this.frames.push({ time, values, predicted, baseline: base ?? 'none' });
    this.frames = this.frames.filter((s) => time - s.time <= 550).slice(-12);
    this.lastStable = null;
    if (this.frames.length < 3 || time - this.frames[0].time < 210) return null;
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
      stable.length < Math.max(3, this.frames.length * 0.7) ||
      time - stable[0].time < 180
    )
      return null;
    const consensus = (field: 'baseline' | 'predicted'): Label => {
      const latest = stable[stable.length - 1][field];
      return stable.filter((f) => f[field] === latest).length >= stable.length * 0.7 ? latest : 'none';
    };
    this.lastStable = {
      values: median,
      time,
      baseline: consensus('baseline'),
      predicted: consensus('predicted'),
    };
    return this.lastStable;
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
    personal: score.personal + Number(sample.predicted === truth),
    standard: score.standard + Number(sample.baseline === truth),
  };
}
