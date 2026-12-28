import { cueIds, type Cue } from './reactionEngine';
import type { TrackingResult } from './types';

export const LEARNING_KEY = 'memisite:pose-examples:v1';
export type Label = Cue | 'none';
export interface Example {
  label: Label;
  values: number[];
}
const faceCues = new Set<Cue>(['smile', 'surprise', 'brow', 'wink', 'tilt', 'turn', 'pout']);
const poses = ['Thumb_Up', 'Open_Palm', 'Victory', 'Closed_Fist', 'Pointing_Up', 'Thumb_Down', 'ILoveYou'];
const faceKeys = [
  'mouthSmileLeft',
  'mouthSmileRight',
  'jawOpen',
  'mouthPucker',
  'browInnerUp',
  'browOuterUpLeft',
  'browOuterUpRight',
  'eyeBlinkLeft',
  'eyeBlinkRight',
  'eyeWideLeft',
  'eyeWideRight',
  'mouthFrownLeft',
  'mouthFrownRight',
  'browDownLeft',
  'browDownRight',
];
// Presence, face movements, roll/yaw, hand presence, gesture scores and finger extension.
const weights = [
  1,
  1,
  1,
  1.8,
  1.5,
  1.1,
  0.45,
  0.45,
  1.3,
  1.3,
  0.35,
  0.35,
  0.3,
  0.3,
  0.3,
  0.3,
  1.8,
  1.8,
  1,
  ...poses.map(() => 1),
  0.6,
  0.6,
  0.6,
  0.6,
  0.6,
];
const HAND = 18;
const clamp = (x: number) => Math.round(Math.min(1, Math.max(0, Number.isFinite(x) ? x : 0)) * 100) / 100;

/** Compact expression/pose features only. Never retain pixels, face meshes or absolute positions. */
export function describePose(frame: TrackingResult): number[] | null {
  const { frameWidth: w, frameHeight: h } = frame;
  if (!(w > 0 && h > 0)) return null;
  const f = frame.faces[0];
  const p = f?.landmarks;
  const a = p?.[33],
    b = p?.[263],
    n = p?.[1];
  let tilt = 0,
    turn = 0;
  if (a && b && n) {
    const dx = (b.x - a.x) * w,
      dy = (b.y - a.y) * h,
      span = Math.hypot(dx, dy);
    if (span > 0.055 * Math.min(w, h)) {
      tilt = Math.abs(dy) / span;
      turn = Math.abs(((n.x - (a.x + b.x) / 2) * w * dx + (n.y - (a.y + b.y) / 2) * h * dy) / (span * span));
    }
  }
  const face = !!f && (!!f.shapes || !!(a && b && n));
  const hand = frame.hands
    .filter(
      ({ landmarks: l }) =>
        l.length >= 21 && Math.hypot((l[0].x - l[9].x) * w, (l[0].y - l[9].y) * h) >= 0.05 * Math.min(w, h),
    )
    .sort((x, y) => (y.gesture?.score ?? 0) - (x.gesture?.score ?? 0));
  if (!face && !hand.length) return null;
  const top = hand[0];
  // Don't train on an arbitrary hand when two disagree with equal evidence.
  if (
    hand[1] &&
    top.gesture?.name !== hand[1].gesture?.name &&
    Math.abs((top.gesture?.score ?? 0) - (hand[1].gesture?.score ?? 0)) < 0.045
  )
    return null;
  const l = top?.landmarks;
  const reach = (i: number) => Math.hypot((l[i].x - l[0].x) * w, (l[i].y - l[0].y) * h);
  return [
    +face,
    ...faceKeys.map((k) => f?.shapes?.[k] ?? 0),
    tilt,
    turn,
    Number(!!top),
    ...poses.map((k) => (top?.gesture?.name === k ? top.gesture.score : 0)),
    ...[4, 8, 12, 16, 20].map((i) => (top ? reach(i) / reach(9) / 2.45 : 0)),
  ].map(clamp);
}

export function validLabel(label: Label, values: number[]) {
  return label === 'none' || (cueIds.includes(label) && values[faceCues.has(label) ? 0 : HAND] === 1);
}
export function parseExamples(raw: string | null): Example[] {
  try {
    if (!raw || raw.length > 50000) return [];
    const rows = JSON.parse(raw);
    if (!Array.isArray(rows)) return [];
    return rows
      .slice(-120)
      .filter(
        (e) =>
          Array.isArray(e?.values) &&
          e.values.length === weights.length &&
          e.values.every((n: number) => Number.isFinite(n) && n >= 0 && n <= 1) &&
          (e.values[0] === 1 || e.values[HAND] === 1) &&
          validLabel(e.label, e.values),
      )
      .map(({ label, values }) => ({ label, values }));
  } catch {
    return [];
  }
}

export function readExamples() {
  try {
    return parseExamples(localStorage.getItem(LEARNING_KEY));
  } catch {
    return [];
  }
}

export function train(rows: Example[], example: Example) {
  const [safe] = parseExamples(JSON.stringify([example]));
  if (!safe) throw new Error('This pose is no longer available.');
  // Relabel exact repeats instead of allowing a single pose to overwhelm its neighbors.
  const next = rows.filter((e) => e.values.some((x, i) => x !== safe.values[i]));
  if (next.filter((e) => e.label === safe.label).length >= 8)
    next.splice(
      next.findIndex((e) => e.label === safe.label),
      1,
    );
  return [...next, safe].slice(-120);
}

/** Incremental distance-weighted kNN. Abstain on unfamiliar or ambiguous poses. */
export function personalize(values: number[] | null, baseline: Cue | null, rows: Example[]): Cue | null {
  if (!values || !rows.length) return baseline;
  const near: { label: Label; d: number }[] = [];
  for (const row of rows) {
    const v = row.values;
    if (values[HAND] !== v[HAND]) continue;
    const handOnly =
      row.label === 'none'
        ? v[HAND] === 1 && v.slice(HAND + 1, HAND + 1 + poses.length).some((score) => score >= 0.62)
        : !faceCues.has(row.label);
    if (!handOnly && v[0] !== values[0]) continue;
    let sum = 0;
    // A raised hand can look the same even when the person changes expression.
    for (let j = handOnly ? HAND + 1 : 1; j < v.length; j++) {
      sum += weights[j] * (values[j] - v[j]) ** 2;
      if (sum > 0.083) break;
    }
    if (sum <= 0.083) near.push({ label: row.label, d: sum });
  }
  const votes = new Map<Label, number>();
  for (const { label, d } of near.sort((a, b) => a.d - b.d).slice(0, 5)) {
    votes.set(label, (votes.get(label) ?? 0) + Math.exp(-d / 0.025));
  }
  const [first, second] = [...votes].sort((a, b) => b[1] - a[1]);
  if (!first || first[1] < 0.25 || first[1] < (second?.[1] ?? 0) * 1.55) return baseline;
  return first[0] === 'none' ? null : first[0];
}
