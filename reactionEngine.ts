import { scoreGesture } from './gestureEngine';
import type { TrackingResult } from './types';

export const cues = {
  smile: 'Smile',
  surprise: 'Open mouth',
  brow: 'Raise eyebrows',
  wink: 'Wink',
  tilt: 'Tilt head',
  turn: 'Look sideways',
  pout: 'Pucker lips',
  like: 'Thumbs up',
  wave: 'Open palm',
  peace: 'Peace sign',
  fist: 'Closed fist',
  point: 'Point up',
  down: 'Thumbs down',
  love: 'I love you sign',
} as const;
export type Cue = keyof typeof cues;
export const cueIds = Object.keys(cues) as Cue[];

export const addedCues: Cue[] = ['fist', 'point', 'down', 'love'];
const handLabels = new Map<string, Cue>([
  ['Thumb_Up', 'like'],
  ['Open_Palm', 'wave'],
  ['Victory', 'peace'],
  ['Pointing_Up', 'point'],
  ['Closed_Fist', 'fist'],
  ['Thumb_Down', 'down'],
  ['ILoveYou', 'love'],
]);

/** Read visible movement only. No identity, mood or demographic inference. */
export function readCue(frame: TrackingResult, holding: Cue | null = null): Cue | null {
  // Favor a sustained gesture when hands cross. Handedness confidence is not pose confidence.
  let best: Cue | null = null;
  let bestScore = 0;
  for (const hand of frame.hands) {
    const gesture = hand.gesture;
    if (!gesture) continue;
    const label = handLabels.get(gesture.name);
    const p = hand.landmarks;
    if (!label || p.length < 21 || !Number.isFinite(gesture.score)) continue;
    const span = Math.hypot((p[0].x - p[9].x) * frame.frameWidth, (p[0].y - p[9].y) * frame.frameHeight);
    if (span < 0.05 * Math.min(frame.frameWidth, frame.frameHeight)) continue;
    const score = gesture.score + (holding === label ? 0.1 : 0);
    if (score >= (label === 'fist' ? 0.74 : 0.62) && score > bestScore) {
      best = label;
      bestScore = score;
    }
  }
  if (best) return best;
  // Landmark-only input is supported for older tracking backends.
  for (const hand of frame.hands) {
    if (hand.gesture) continue;
    const p = hand.landmarks;
    if (p.length < 21 || hand.confidence < 0.55) continue;
    const reach = (i: number) => Math.hypot(p[i].x - p[0].x, p[i].y - p[0].y);
    if (reach(9) < 0.078) continue;
    const [index, middle, ring, little] = [8, 12, 16, 20].map(
      (i) => reach(i) > 1.14 * reach(i - 2) && p[i].y < p[0].y - 0.05,
    );
    if (index && middle && !ring && !little && Math.abs(p[8].x - p[12].x) > reach(9) * 0.24) return 'peace';
    if (index && middle && ring && little && scoreGesture(hand, 'raised-hand') > 0.73) return 'wave';
    if (!index && !middle && !ring && p[4].y < p[5].y && scoreGesture(hand, 'thumbs-up') >= 0.7)
      return 'like';
  }
  const face = frame.faces[0];
  if (!face) return null;
  const b = face.shapes ?? {};
  const gate = (cue: Cue, threshold: number) => threshold - (holding === cue ? 0.075 : 0);
  const blink = [b.eyeBlinkLeft ?? 0, b.eyeBlinkRight ?? 0];
  const smile = ((b.mouthSmileLeft ?? 0) + (b.mouthSmileRight ?? 0)) / 2;
  if (
    Math.max(...blink) > gate('wink', 0.59) &&
    Math.min(...blink) < 0.26 &&
    Math.abs(blink[0] - blink[1]) > 0.42
  )
    return 'wink';
  if (b.jawOpen > gate('surprise', 0.45) && (smile < 0.62 || b.jawOpen > 0.7)) return 'surprise';
  if (b.mouthPucker > gate('pout', 0.64) && smile < 0.35) return 'pout';
  const p = face.landmarks;
  if (p[33] && p[263] && p[1]) {
    const dx = (p[263].x - p[33].x) * frame.frameWidth;
    const dy = (p[263].y - p[33].y) * frame.frameHeight;
    const span = Math.hypot(dx, dy);
    if (span > 0.055 * Math.min(frame.frameWidth, frame.frameHeight)) {
      if (Math.abs(dy) / span > gate('tilt', 0.32)) return 'tilt';
      // Project onto the eye line so camera roll doesn't masquerade as yaw.
      const nx = (p[1].x - (p[33].x + p[263].x) / 2) * frame.frameWidth;
      const ny = (p[1].y - (p[33].y + p[263].y) / 2) * frame.frameHeight;
      if (Math.abs(nx * dx + ny * dy) / (span * span) > gate('turn', 0.29)) return 'turn';
    }
  }
  if (smile >= gate('smile', 0.51)) return 'smile';
  if (
    Math.max(b.browInnerUp ?? 0, ((b.browOuterUpLeft ?? 0) + (b.browOuterUpRight ?? 0)) / 2) >
    gate('brow', 0.54)
  )
    return 'brow';
  return null;
}

/** Require a held pose on distinct frames. A held signal only fires once. */
export class ReactionEngine {
  private candidate: Cue | null = null;
  private last: Cue | null = null;
  private since = 0;
  private firedAt = -Infinity;
  private lastFrame = -Infinity;

  private hits = 0;
  private seenAt = -Infinity;
  private lostAt: number | null = null;

  observe(frame: TrackingResult) {
    const hold = frame.timestampMs - this.lastFrame <= 260 ? this.candidate : null;
    return this.update(readCue(frame, hold), frame.timestampMs);
  }

  update(cue: Cue | null, time: number): Cue | null {
    if (!Number.isFinite(time) || time <= this.lastFrame) return null;
    if (time - this.lastFrame > 650) this.candidate = this.last = null;
    this.lastFrame = time;
    // A single lost detection at 8–20 fps need not restart the hold.
    if (!cue) {
      this.lostAt ??= time;
      if (time - this.lostAt >= 280) this.last = null;
      if (this.candidate && time - this.seenAt <= 135) return null;
    } else {
      this.lostAt = null;
      this.seenAt = time;
    }
    if (cue !== this.candidate) {
      this.hits = 1;
      this.candidate = cue;
      this.since = time;
      return null;
    }
    if (!cue) return null;
    this.hits++;
    if (
      cue === this.last ||
      time - this.firedAt < 1150 ||
      this.hits < (cue === 'wink' ? 2 : 3) ||
      time - this.since < (cue === 'wink' ? 145 : 230)
    )
      return null;
    this.last = cue;
    this.firedAt = time;
    return cue;
  }
}
