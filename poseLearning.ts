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
export const HAND = 18;
export const MAX_PER_LABEL = 24;
const CAPACITY = (cueIds.length + 1) * MAX_PER_LABEL;
const clamp = (x: number) => Math.round(Math.min(1, Math.max(0, Number.isFinite(x) ? x : 0)) * 100) / 100;

/** Compact expression/pose features only. Never retain pixels, face meshes or absolute positions. */
export function describePose(frame: TrackingResult): number[] | null {
  const { frameWidth: w, frameHeight: h } = frame;
  if (!(w > 0 && h > 0) || !Number.isFinite(w + h) || frame.faces.length > 1) return null;
  const f = frame.faces[0];
  // Invalid tracker output is missing evidence. Clamping NaNs to zero would train a false neutral.
  if (f?.shapes && faceKeys.some(key => key in f.shapes! && !Number.isFinite(f.shapes![key]))) return null;
  const p = f?.landmarks;
  const a = p?.[33],
    b = p?.[263],
    n = p?.[1];
  let tilt = 0,
    turn = 0;
  if (a && b && n) {
    if (![a, b, n].every(point => Number.isFinite(point.x) && Number.isFinite(point.y))) return null;
    const dx = (b.x - a.x) * w,
      dy = (b.y - a.y) * h,
      span = Math.hypot(dx, dy);
    if (span > 0.055 * Math.min(w, h)) {
      tilt = Math.abs(dy) / span;
      turn = Math.abs(((n.x - (a.x + b.x) / 2) * w * dx + (n.y - (a.y + b.y) / 2) * h * dy) / (span * span));
    }
  }
  const visibleEyes = a && b && n && Math.hypot((b.x - a.x) * w, (b.y - a.y) * h) > 0.055 * Math.min(w, h);
  const face = !!f && (p.length ? !!visibleEyes : !!f.shapes && Object.keys(f.shapes).length > 0);
  const hand = frame.hands
    .filter(
      ({ landmarks: l, gesture }) =>
        l.length >= 21 && [0, 4, 8, 9, 12, 16, 20].every(i =>
          Number.isFinite(l[i]?.x) && Number.isFinite(l[i]?.y)) &&
        (!gesture || Number.isFinite(gesture.score) && gesture.score >= 0 && gesture.score <= 1) &&
        Math.hypot((l[0].x - l[9].x) * w, (l[0].y - l[9].y) * h) >= 0.05 * Math.min(w, h),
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
    ...faceKeys.map((k) => (face ? (f.shapes?.[k] ?? 0) : 0)),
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
    if (!raw || raw.length > 150000) return [];
    const rows = JSON.parse(raw);
    if (!Array.isArray(rows)) return [];
    return rows
      .slice(-CAPACITY)
      .filter(
        (e) =>
          Array.isArray(e?.values) &&
          e.values.length === weights.length &&
          e.values.every((n: number) => Number.isFinite(n) && n >= 0 && n <= 1) &&
          [0, HAND].every((i) => e.values[i] === 0 || e.values[i] === 1) &&
          (e.values[0] === 1 || e.values[HAND] === 1) &&
          validLabel(e.label, e.values),
      )
      .map(({ label, values }) => ({ label, values }));
  } catch {
    return [];
  }
}

// Preserve the original storage key for Profile 1, including existing Studio corrections.
// Session selection is independent in each browser tab. Slots are not access controls.
export const profiles = ['Profile 1', 'Profile 2', 'Profile 3', 'Profile 4'] as const;
const profileKey = 'memisite:active-profile';
let active = 0;
try {
  const saved = Number(sessionStorage.getItem(profileKey));
  if (Number.isInteger(saved) && saved >= 0 && saved < profiles.length) active = saved;
} catch {
  /* Private mode or server-side tests. */
}

export function currentProfile() {
  return active;
}
export function selectProfile(index: number) {
  if (!Number.isInteger(index) || index < 0 || index >= profiles.length) return;
  active = index;
  try {
    sessionStorage.setItem(profileKey, String(index));
  } catch {
    /* In-memory selection. */
  }
}
function storageKey() {
  return active ? LEARNING_KEY + ':' + active : LEARNING_KEY;
}
const transient = new Map<number, Example[]>();
export function readExamples() {
  const rows = transient.get(active);
  if (rows) return rows;
  try {
    return parseExamples(localStorage.getItem(storageKey()));
  } catch {
    return [];
  }
}

export function saveExamples(rows: Example[]): boolean {
  try {
    if (rows.length) localStorage.setItem(storageKey(), JSON.stringify(rows));
    else localStorage.removeItem(storageKey());
    transient.delete(active);
    return true;
  } catch {
    transient.set(active, rows);
    return false;
  }
}

function handExample(row: Example) {
  if (row.label !== 'none') return !faceCues.has(row.label);
  return !!row.values[HAND] && (!row.values[0] || poses.some((_, i) => row.values[HAND + 1 + i] >= 0.62));
}

function handDistance(x: number[], y: number[]) {
  if (!x[HAND] || !y[HAND]) return Infinity;
  let sum = 0;
  for (let j = HAND + 1; j < x.length; j++) {
    const delta = x[j] - y[j];
    // Compress confidence drift only when the two hand classifiers agree.
    const scale = j <= HAND + poses.length && x[j] >= 0.45 && y[j] >= 0.45 ? 0.24 : weights[j];
    sum += scale * delta ** 2;
  }
  return sum;
}

function distance(x: number[], row: Example, baseline: Cue | null) {
  const y = row.values;
  if (handExample(row)) return handDistance(x, y);
  if (!x[0] || !y[0]) return Infinity;
  // A hand takes priority unless the user explicitly chose a face label while
  // holding this same gesture. A different gesture must not inherit that override.
  let sum = baseline && !faceCues.has(baseline) ? handDistance(x, y) : 0;
  if (sum > 0.095) return Infinity;
  for (let j = 1; j < HAND; j++) {
    const secondary = j >= 10 && j <= 15;
    const blink = j === 8 || j === 9;
    const weight = secondary ? 0.12 : blink && row.label !== 'wink' ? 0.55 : weights[j];
    sum += weight * (x[j] - y[j]) ** 2;
  }
  return sum;
}

export function train(rows: Example[], example: Example) {
  const [safe] = parseExamples(JSON.stringify([example]));
  if (!safe) throw new Error('This pose is no longer available.');
  const next = rows.filter((e) => e.values.some((x, i) => x !== safe.values[i]));
  const same = next.filter((e) => e.label === safe.label);
  if (same.length >= MAX_PER_LABEL) {
    // Replace the most redundant exemplar, preserving rare lighting/pose variations.
    let victim = same[0],
      closest = Infinity;
    for (const a of same) {
      for (const b of [...same, safe]) {
        if (a === b || handExample(a) !== handExample(b)) continue;
        const d = distance(a.values, b, null);
        if (d < closest) {
          closest = d;
          victim = a;
        }
      }
    }
    next.splice(next.indexOf(victim), 1);
  }
  return [...next, safe].slice(-CAPACITY);
}

/** Local, class-balanced nearest neighbours. Duplicated poses cannot outvote a close correction. */
export interface PoseDecision {
  cue: Cue | null;
  source: 'default' | 'personal' | 'conflict' | 'missing';
}
export function classifyPose(values: number[] | null, baseline: Cue | null, rows: Example[]): PoseDecision {
  if (!values) return { cue: null, source: 'missing' };
  if (!rows.length) return { cue: baseline, source: 'default' };
  const near = new Map<Label, number[]>();
  for (const row of rows) {
    const d = distance(values, row, baseline);
    if (d > 0.095) continue;
    const best = near.get(row.label) ?? [];
    best.push(d);
    best.sort((a, b) => a - b);
    if (best.length > 3) best.pop();
    near.set(row.label, best);
  }
  const votes = Array.from(near, ([label, ds]) => ({
    label,
    score: ds.reduce((sum, d, i) => sum + Math.exp(-d / 0.027) * [1, 0.32, 0.16][i], 0),
  })).sort((a, b) => b.score - a.score);
  const [first, second] = votes;
  if (!first || first.score < 0.22) return { cue: baseline, source: 'default' };
  if (second && first.score < second.score * 1.5) return { cue: null, source: 'conflict' };
  return { cue: first.label === 'none' ? null : first.label, source: 'personal' };
}

// Compatibility for callers that explicitly want the original rules as a tie-breaker.
export function personalize(values: number[] | null, baseline: Cue | null, rows: Example[]): Cue | null {
  const decision = classifyPose(values, baseline, rows);
  return decision.source === 'conflict' || decision.source === 'missing' ? baseline : decision.cue;
}
