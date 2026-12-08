import test from 'node:test';
import assert from 'node:assert/strict';
import { getDeviceProfile, getInferenceBudget, estimateCanvasRgbaBytes } from '../deviceProfile';
import { categoryMaskToAlpha } from '../segmentationMask';
import { hasNewVideoFrame, isSegmentationMaskFresh } from '../segmentationRuntime';

test('uses a conservative inference profile for constrained phones', () => {
  assert.deepEqual(getDeviceProfile({ deviceMemory: 2, hardwareConcurrency: 2, width: 390 }), {
    maxFps: 8,
    maxInferenceDimension: 384,
    canvasPixelRatio: 1,
    segmentationFps: 4,
  });
});

test('uses a balanced profile for larger screens and capable hardware', () => {
  assert.deepEqual(getDeviceProfile({ deviceMemory: 8, hardwareConcurrency: 8, width: 1440 }), {
    maxFps: 18,
    maxInferenceDimension: 720,
    canvasPixelRatio: 1.5,
    segmentationFps: 8,
  });
});

test('converts segmentation class 0 to transparent and person class to opaque', () => {
  assert.deepEqual([...categoryMaskToAlpha({ data: new Uint8Array([0, 1, 0, 1]) })], [0, 255, 0, 255]);
});

test('constrained-device canvas scale keeps RGBA backing memory below high-DPI scale', () => {
  const phone = getDeviceProfile({ deviceMemory: 3, hardwareConcurrency: 4, width: 390 });
  const capped = estimateCanvasRgbaBytes(390, 844, phone.canvasPixelRatio, 3);
  const uncapped = estimateCanvasRgbaBytes(390, 844, 3, 3);
  assert.ok(capped < uncapped);
  assert.equal(capped, 390 * 844 * 4 * 3);
});

test('falls back when a segmentation mask is stale, missing, or from the future', () => {
  const mask = { timestampMs: 1000 };
  assert.equal(isSegmentationMaskFresh(mask, 1800), true);
  assert.equal(isSegmentationMaskFresh(mask, 2500), false);
  assert.equal(isSegmentationMaskFresh(mask, 900), false);
  assert.equal(isSegmentationMaskFresh(null, 1100), false);
});

test('only schedules segmentation for a new decoded camera frame', () => {
  assert.equal(hasNewVideoFrame(1.04, 1.02), true);
  assert.equal(hasNewVideoFrame(1.02, 1.02), false);
  assert.equal(hasNewVideoFrame(Number.NaN, 1.02), false);
});

test('re-evaluates inference profile after rotating from portrait to landscape', () => {
  const portrait = getDeviceProfile({ deviceMemory: 8, hardwareConcurrency: 8, width: 390 });
  const landscape = getDeviceProfile({ deviceMemory: 8, hardwareConcurrency: 8, width: 844 });
  assert.ok(portrait.maxFps < landscape.maxFps);
  assert.ok(portrait.maxInferenceDimension < landscape.maxInferenceDimension);
});

test('caps inference rate and frame dimensions to the current device budget', () => {
  const constrained = getInferenceBudget(getDeviceProfile({ deviceMemory: 2, hardwareConcurrency: 2, width: 390 }));
  const capable = getInferenceBudget(getDeviceProfile({ deviceMemory: 8, hardwareConcurrency: 8, width: 1440 }));
  assert.deepEqual(constrained, { maxFps: 8, maxDimension: 384 });
  assert.deepEqual(capable, { maxFps: 18, maxDimension: 720 });
});
