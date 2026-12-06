import test from 'node:test';
import assert from 'node:assert/strict';
import { createCaptureFilename, drawStudioComposition } from '../captureImage';

test('composites the mirrored camera frame before the active visual layer', () => {
  const calls: string[] = [];
  const context = {
    fillStyle: '',
    fillRect: () => calls.push('background'),
    save: () => calls.push('save'),
    translate: () => calls.push('translate'),
    scale: () => calls.push('mirror'),
    drawImage: (source: unknown) => calls.push(source === video ? 'video' : 'overlay'),
    restore: () => calls.push('restore'),
  } as unknown as CanvasRenderingContext2D;
  const video = { videoWidth: 1280, videoHeight: 720 } as HTMLVideoElement;
  const overlay = { width: 640, height: 480 } as HTMLCanvasElement;

  drawStudioComposition(context, 640, 480, video, overlay);

  assert.deepEqual(calls, ['background', 'save', 'translate', 'mirror', 'video', 'restore', 'overlay']);
});

test('keeps the exported filename descriptive and uses PNG', () => {
  const filename = createCaptureFilename(new Date(2026, 11, 6, 7, 8, 9));
  assert.equal(filename, 'memisite-capture-20261206-070809.png');
});
