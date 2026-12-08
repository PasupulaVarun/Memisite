import test from 'node:test';
import assert from 'node:assert/strict';
import { VisionService } from '../visionService';
import { VisionError, type LandmarkerBackend } from '../types';

function backend(onClose: () => void = () => undefined): LandmarkerBackend {
  return {
    detectFaces: () => [],
    detectHands: () => [],
    close: onClose,
  };
}

test('reports model asset or initialization failure as model-load', async () => {
  const service = new VisionService(async () => { throw new Error('model asset unavailable'); });
  await assert.rejects(service.load(), (error: unknown) =>
    error instanceof VisionError && error.kind === 'model-load',
  );
});

test('closes a model that finishes loading after its owner has disposed it', async () => {
  let resolveBackend!: (value: LandmarkerBackend) => void;
  let closeCount = 0;
  const service = new VisionService(() => new Promise((resolve) => { resolveBackend = resolve; }));
  const loading = service.load();
  service.dispose();
  resolveBackend(backend(() => { closeCount++; }));
  await assert.rejects(loading, (error: unknown) =>
    error instanceof VisionError && error.kind === 'cancelled',
  );
  assert.equal(closeCount, 1);
  assert.equal(service.isLoaded, false);
});

test('returns an empty face list cleanly when no face is detected', async () => {
  let closeCount = 0;
  const service = new VisionService(async () => backend(() => { closeCount++; }));
  await service.load();
  const result = service.detect({ width: 640, height: 480 } as HTMLCanvasElement, 100, 640, 480);
  assert.deepEqual(result.faces, []);
  assert.deepEqual(result.hands, []);
  service.dispose();
  assert.equal(closeCount, 1);
});
