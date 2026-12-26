import test from 'node:test';
import assert from 'node:assert/strict';
import { createCaptureFilename, drawStudioComposition, chooseCaptureExportMode } from '../captureImage';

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

for (const layerName of ['sticker', 'caption', 'filter']) {
  test(`includes the active ${layerName} canvas layer in the exported composition`, () => {
    const drawn: unknown[] = [];
    const context = {
      fillStyle: '',
      fillRect: () => undefined,
      save: () => undefined,
      translate: () => undefined,
      scale: () => undefined,
      drawImage: (source: unknown) => drawn.push(source),
      restore: () => undefined,
    } as unknown as CanvasRenderingContext2D;
    const video = { videoWidth: 1280, videoHeight: 720 } as HTMLVideoElement;
    const activeLayer = { width: 900, height: 600, layerName } as HTMLCanvasElement;

    drawStudioComposition(context, 900, 600, video, activeLayer);

    assert.equal(drawn.length, 2);
    assert.equal(drawn[0], video);
    assert.equal(drawn[1], activeLayer);
  });
}

test('uses native file sharing on mobile-capable browsers and download links elsewhere', () => {
  assert.equal(chooseCaptureExportMode(true), 'share-sheet');
  assert.equal(chooseCaptureExportMode(false), 'download-link');
});

test('composites the virtual background before the active effects overlay', () => {
  const calls: unknown[] = [];
  const context = {
    fillStyle: '',
    fillRect: () => undefined,
    save: () => undefined,
    translate: () => undefined,
    scale: () => undefined,
    drawImage: (source: unknown) => calls.push(source),
    restore: () => undefined,
  } as unknown as CanvasRenderingContext2D;
  const video = { videoWidth: 1280, videoHeight: 720 } as HTMLVideoElement;
  const overlay = { width: 640, height: 480 } as HTMLCanvasElement;
  const background = { width: 640, height: 480 } as HTMLCanvasElement;

  drawStudioComposition(context, 640, 480, video, overlay, background);

  assert.deepEqual(calls, [background, overlay]);
});

test('mobile export retains original camera detail within the still canvas budget', async () => {
  const { captureScale } = await import('../captureImage');
  assert.equal(captureScale(320, 240, 640, 480), 2);
  const ratio = captureScale(1024, 1024, 4096, 4096);
  assert.ok(ratio * 1024 <= 1920);
  assert.ok(ratio ** 2 * 1024 ** 2 <= 2_000_001);
});
