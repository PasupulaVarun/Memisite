import test from 'node:test';
import assert from 'node:assert/strict';
import { CameraError, classifyCameraError, startCamera, stopStream } from '../cameraService';

function installBrowser(getUserMedia: MediaDevices['getUserMedia']) {
  const oldWindow = Object.getOwnPropertyDescriptor(globalThis, 'window');
  const oldNavigator = Object.getOwnPropertyDescriptor(globalThis, 'navigator');
  Object.defineProperty(globalThis, 'window', { configurable: true, value: { isSecureContext: true } });
  Object.defineProperty(globalThis, 'navigator', {
    configurable: true,
    value: { mediaDevices: { getUserMedia } },
  });
  return () => {
    if (oldWindow) Object.defineProperty(globalThis, 'window', oldWindow);
    else Reflect.deleteProperty(globalThis, 'window');
    if (oldNavigator) Object.defineProperty(globalThis, 'navigator', oldNavigator);
    else Reflect.deleteProperty(globalThis, 'navigator');
  };
}

test('classifies browser permission denial without hiding the cause', () => {
  assert.equal(classifyCameraError({ name: 'NotAllowedError' }), 'permission-denied');
  assert.equal(classifyCameraError({ name: 'SecurityError' }), 'permission-denied');
});

test('permission denial is returned as a typed camera error', async () => {
  const restore = installBrowser(async () => { throw { name: 'NotAllowedError' }; });
  try {
    await assert.rejects(startCamera(), (error: unknown) =>
      error instanceof CameraError && error.kind === 'permission-denied',
    );
  } finally {
    restore();
  }
});

test('a stopped camera can be started again without retaining the previous tracks', async () => {
  let call = 0;
  const stopped: number[] = [];
  const restore = installBrowser(async () => {
    const id = ++call;
    const track = { stop: () => stopped.push(id) };
    return {
      active: true,
      getTracks: () => [track],
      getVideoTracks: () => [track],
    } as unknown as MediaStream;
  });
  try {
    const first = await startCamera();
    stopStream(first);
    const second = await startCamera();
    assert.equal(call, 2);
    assert.deepEqual(stopped, [1]);
    stopStream(second);
    assert.deepEqual(stopped, [1, 2]);
  } finally {
    restore();
  }
});
