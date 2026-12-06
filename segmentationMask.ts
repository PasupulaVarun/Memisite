import type { SegmentationMask } from './personSegmentation';

/** Convert MediaPipe's category IDs into an opaque-person alpha mask. */
export function categoryMaskToAlpha(mask: Pick<SegmentationMask, 'data'>): Uint8ClampedArray {
  const alpha = new Uint8ClampedArray(mask.data.length);
  for (let i = 0; i < mask.data.length; i++) alpha[i] = mask.data[i] === 0 ? 0 : 255;
  return alpha;
}
