import { originals } from './originals';
import { type Cue } from '../reactionEngine';
const pictures = originals.filter((m) => m.poster.endsWith('.webp'));
export const challenges: Cue[] = ['smile', 'like', 'surprise', 'wave', 'peace', 'brow', 'tilt', 'fist'];
export function shuffle<T>(input: T[], random = Math.random) {
  const result = input.slice();
  for (let i = result.length - 1; i > 0; i--) {
    const j = Math.floor(random() * (i + 1));
    [result[i], result[j]] = [result[j], result[i]];
  }
  return result;
}
export function questions(players: number) {
  const stack = shuffle(pictures);
  return stack.slice(0, 5 * players).map((correct, i) => ({
    correct,
    options: shuffle([correct, ...stack.slice(10 + 2 * i, 12 + 2 * i)]),
  }));
}
// Only tracked time counts. A hidden face cannot win a straight-face game.
export class ArenaClock {
  elapsed = 0;
  private previous = -Infinity;
  private present = false;
  done = false;
  constructor(readonly duration: number) {}
  update(now: number, visible: boolean, hit: boolean) {
    if (this.done || now <= this.previous || !Number.isFinite(now)) return;
    if (visible && this.present && now - this.previous <= 350) this.elapsed += now - this.previous;
    this.previous = now;
    this.present = visible;
    if (visible && hit && this.elapsed <= this.duration) {
      this.done = true;
      return 'hit';
    }
    if (this.elapsed >= this.duration) {
      this.done = true;
      return 'timeout';
    }
  }
}
