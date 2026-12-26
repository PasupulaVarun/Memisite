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
} as const;
export type Cue = keyof typeof cues;
export const cueIds = Object.keys(cues) as Cue[];

/** Read visible movement only. No identity, mood or demographic inference. */
export function readCue(frame: TrackingResult): Cue | null {
  for (const hand of frame.hands) {
    const p = hand.landmarks;
    if (p.length < 21 || hand.confidence < 0.55) continue;
    const reach = (i: number) => Math.hypot(p[i].x - p[0].x, p[i].y - p[0].y);
    if (reach(9) < 0.078) continue;
    const [index, middle, ring, little] = [8, 12, 16, 20].map(
      (i) => reach(i) > 1.14 * reach(i - 2) && p[i].y < p[0].y - 0.05,
    );
    if (index && middle && !ring && !little && Math.abs(p[8].x - p[12].x) > reach(9) * 0.24) return 'peace';
    if (index && middle && ring && little && scoreGesture(hand, 'raised-hand') > 0.73) return 'wave';
    if (!index && !middle && !ring && p[4].y < p[5].y && scoreGesture(hand, 'thumbs-up') >= 0.7) return 'like';
  }
  const face = frame.faces[0];
  if (!face) return null;
  const b = face.shapes ?? {};
  const blink = [b.eyeBlinkLeft ?? 0, b.eyeBlinkRight ?? 0];
  if (Math.max(...blink) > 0.55 && Math.min(...blink) < 0.27) return 'wink';
  if (b.jawOpen > 0.43) return 'surprise';
  if (b.mouthPucker > 0.62) return 'pout';
  const p = face.landmarks;
  if (p[33] && p[263] && p[1]) {
    const dx = Math.abs(p[263].x - p[33].x);
    const dy = Math.abs(p[263].y - p[33].y);
    if (dx > 0.03 && dy * frame.frameHeight > dx * frame.frameWidth * 0.34) return 'tilt';
    if (dx > 0.03 && Math.abs(p[1].x - (p[33].x + p[263].x) / 2) > 0.3 * dx) return 'turn';
  }
  if ((b.mouthSmileLeft + b.mouthSmileRight) / 2 >= 0.52) return 'smile';
  if (b.browInnerUp > 0.52 || (b.browOuterUpLeft + b.browOuterUpRight) / 2 > 0.53) return 'brow';
  return null;
}

/** Require a held pose on distinct frames. A held signal only fires once. */
export class ReactionEngine {
  private candidate: Cue | null = null;
  private last: Cue | null = null;
  private since = 0;
  private firedAt = -Infinity;
  private lastFrame = -Infinity;

  update(cue: Cue | null, time: number): Cue | null {
    if (time <= this.lastFrame) return null;
    if (time - this.lastFrame > 650) this.candidate = this.last = null;
    this.lastFrame = time;
    if (cue !== this.candidate) {
      this.candidate = cue;
      this.since = time;
      return null;
    }
    if (!cue) {
      if (time - this.since >= 280) this.last = null;
      return null;
    }
    if (cue === this.last || time - this.firedAt < 1150 || time - this.since < (cue === 'wink' ? 150 : 260))
      return null;
    this.last = cue;
    this.firedAt = time;
    return cue;
  }
}
