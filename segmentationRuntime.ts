import type { SegmentationMask } from './personSegmentation';

export const SEGMENTATION_MASK_MAX_AGE_MS = 1400;
export const SEGMENTATION_INITIAL_MASK_TIMEOUT_MS = 2200;

export function isSegmentationMaskFresh(
  mask: Pick<SegmentationMask, 'timestampMs'> | null,
  now: number,
  maxAgeMs = SEGMENTATION_MASK_MAX_AGE_MS,
): boolean {
  if (!mask || !Number.isFinite(now) || !Number.isFinite(mask.timestampMs)) return false;
  const age = now - mask.timestampMs;
  return age >= 0 && age <= maxAgeMs;
}

export function hasNewVideoFrame(currentTime: number, previousTime: number): boolean {
  return Number.isFinite(currentTime) && currentTime > previousTime;
}
