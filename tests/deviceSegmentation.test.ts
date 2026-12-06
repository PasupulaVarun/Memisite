import test from 'node:test';
import assert from 'node:assert/strict';
import { getDeviceProfile, estimateCanvasRgbaBytes } from '../deviceProfile';
import { categoryMaskToAlpha } from '../segmentationMask';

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
