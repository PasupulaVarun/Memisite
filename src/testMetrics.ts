import type { Label } from '../poseLearning';
import { check, emptyScore, type Sample } from './reactionSample';

export interface Metrics {
  truePositive: number;
  falsePositive: number;
  falseNegative: number;
  neutral: number;
  unintended: number;
  missed: number;
  swaps: number;
  unknown: number;
}

export const emptyMetrics: Metrics = {
  truePositive: 0,
  falsePositive: 0,
  falseNegative: 0,
  neutral: 0,
  unintended: 0,
  missed: 0,
  swaps: 0,
  unknown: 0,
};

// Micro-average the 14 gesture labels. Wrong gestures cost one FP and one FN.
// No reaction is a negative, so a room full of neutral samples cannot inflate F1.
export function countTrial(old: Metrics, prediction: Label | 'unknown', truth: Label): Metrics {
  const m = { ...old };
  if (truth === 'none') m.neutral++;
  if (prediction === 'unknown') {
    m.unknown++;
    if (truth !== 'none') {
      m.missed++;
      m.falseNegative++;
    }
  } else if (prediction === truth) {
    if (truth !== 'none') m.truePositive++;
  } else {
    if (prediction !== 'none') m.falsePositive++;
    if (truth !== 'none') m.falseNegative++;
    if (truth === 'none') m.unintended++;
    else if (prediction === 'none') m.missed++;
    else m.swaps++;
  }
  return m;
}

type PoseCounts = Partial<Record<Label, typeof emptyScore>>;
export const emptyTrials = {
  personal: emptyMetrics,
  standard: emptyMetrics,
  score: emptyScore,
  byPose: {} as PoseCounts,
};

// Aggregate once the user has supplied the ground truth. The feature vector, time,
// media ID and capture order are deliberately absent from test results.
export function scoreTrial(old: typeof emptyTrials, sample: Sample, truth: Label) {
  const personal = sample.uncertain || sample.personalUnknown ? 'unknown' : sample.predicted;
  const standard = sample.defaultUnknown ? 'unknown' : sample.baseline;
  return {
    personal: countTrial(old.personal, personal, truth),
    standard: countTrial(old.standard, standard, truth),
    score: check(old.score, sample, truth),
    byPose: { ...old.byPose, [truth]: check(old.byPose[truth] ?? emptyScore, sample, truth) },
  };
}

export function summarize({ truePositive: tp, falsePositive: fp, falseNegative: fn }: Metrics) {
  return {
    precision: tp + fp ? tp / (tp + fp) : null,
    recall: tp + fn ? tp / (tp + fn) : null,
    f1: 2 * tp + fp + fn ? (2 * tp) / (2 * tp + fp + fn) : null,
  };
}

export function testReport(trials: typeof emptyTrials) {
  return {
    version: 1,
    kind: 'blind-pose-comparison',
    counts: trials.score,
    byPose: trials.byPose,
    personal: { ...trials.personal, ...summarize(trials.personal) },
    standard: { ...trials.standard, ...summarize(trials.standard) },
  };
}
