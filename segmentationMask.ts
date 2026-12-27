import type { SegmentationMask } from './personSegmentation';

/** Convert MediaPipe's category IDs into an opaque-person alpha mask. */
export function categoryMaskToAlpha(mask: Pick<SegmentationMask, 'data'>): Uint8ClampedArray {
  const alpha = new Uint8ClampedArray(mask.data.length);
  for (let i = 0; i < mask.data.length; i++) alpha[i] = mask.data[i] === 0 ? 0 : 255;
  return alpha;
}

/** Build a soft matte at inference resolution. Only smooth uncertain edges.
 * An abrupt change is motion and must not leave the previous silhouette behind. */
export function personAlpha(
  scores: Float32Array,
  width: number,
  height: number,
  previous?: Uint8ClampedArray,
): Uint8ClampedArray {
  if (width * height !== scores.length) throw new Error('Unexpected segmentation dimensions.');
  const alpha = new Uint8ClampedArray(scores.length);
  for (let i = 0; i < scores.length; i++) {
    let p = scores[i];
    if (!Number.isFinite(p) || p <= 0.12) continue;
    if (p >= 0.91) {
      alpha[i] = 255;
      continue;
    }
    if (i >= width && i < scores.length - width && i % width > 0 && i % width < width - 1) {
      const adjacent = scores[i - 1] + scores[i + 1] + scores[i - width] + scores[i + width];
      p = p * 0.6 + adjacent * 0.1;
    }
    const t = Math.min(1, Math.max(0, (p - 0.28) / 0.5));
    const current = 255 * t * t * (3 - 2 * t);
    const old = previous?.[i] ?? current;
    const weight = 0.46 * Math.max(0, 1 - Math.abs(old - current) / 105);
    alpha[i] = current + (old - current) * weight;
  }
  return alpha;
}
