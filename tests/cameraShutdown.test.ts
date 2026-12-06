import test from 'node:test';
import assert from 'node:assert/strict';
import { stopStream } from '../cameraService';

test('camera shutdown stops every media track', () => {
  const stopped: string[] = [];
  const stream = {
    getTracks: () => [
      { stop: () => stopped.push('video') },
      { stop: () => stopped.push('audio') },
    ],
  } as unknown as MediaStream;
  stopStream(stream);
  assert.deepEqual(stopped, ['video', 'audio']);
});
