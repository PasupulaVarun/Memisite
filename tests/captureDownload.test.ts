import test from 'node:test';
import assert from 'node:assert/strict';
import { downloadCapture } from '../captureImage';

function installDownloadGlobals(options: { createObjectURL?: () => string; click?: () => void }) {
  const originals = {
    navigator: Object.getOwnPropertyDescriptor(globalThis, 'navigator'),
    document: Object.getOwnPropertyDescriptor(globalThis, 'document'),
    window: Object.getOwnPropertyDescriptor(globalThis, 'window'),
    createObjectURL: Object.getOwnPropertyDescriptor(URL, 'createObjectURL'),
  };
  let removed = false;
  Object.defineProperty(globalThis, 'navigator', { configurable: true, value: {} });
  Object.defineProperty(globalThis, 'document', {
    configurable: true,
    value: {
      body: { appendChild: () => undefined },
      createElement: () => ({
        href: '',
        download: '',
        rel: '',
        style: {},
        click: options.click ?? (() => undefined),
        remove: () => {
          removed = true;
        },
      }),
    },
  });
  Object.defineProperty(globalThis, 'window', {
    configurable: true,
    value: { setTimeout: () => 1 },
  });
  Object.defineProperty(URL, 'createObjectURL', {
    configurable: true,
    value: options.createObjectURL ?? (() => 'blob:memisite-test'),
  });
  return {
    wasRemoved: () => removed,
    restore() {
      for (const [key, descriptor] of Object.entries({
        navigator: originals.navigator,
        document: originals.document,
        window: originals.window,
      })) {
        if (descriptor) Object.defineProperty(globalThis, key, descriptor);
        else Reflect.deleteProperty(globalThis, key);
      }
      if (originals.createObjectURL) Object.defineProperty(URL, 'createObjectURL', originals.createObjectURL);
      else Reflect.deleteProperty(URL, 'createObjectURL');
    },
  };
}

test('surfaces a browser object-URL failure to the capture UI', async () => {
  const globals = installDownloadGlobals({
    createObjectURL: () => {
      throw new Error('URL allocation failed');
    },
  });
  try {
    await assert.rejects(
      downloadCapture(new Blob(['photo'], { type: 'image/png' }), 'photo.png'),
      /URL allocation failed/,
    );
  } finally {
    globals.restore();
  }
});

test('removes the temporary download link when a browser click fails', async () => {
  const globals = installDownloadGlobals({
    click: () => {
      throw new Error('download blocked');
    },
  });
  try {
    await assert.rejects(
      downloadCapture(new Blob(['photo'], { type: 'image/png' }), 'photo.png'),
      /download blocked/,
    );
    assert.equal(globals.wasRemoved(), true);
  } finally {
    globals.restore();
  }
});

test('Download bypasses native sharing even when a phone can share files', async () => {
  let clicks = 0,
    shares = 0;
  const globals = installDownloadGlobals({
    click: () => {
      clicks++;
    },
  });
  try {
    Object.assign(navigator, {
      canShare: () => true,
      share: async () => {
        shares++;
      },
    });
    await downloadCapture(new Blob(['photo'], { type: 'image/png' }), 'photo.png');
    assert.equal(clicks, 1);
    assert.equal(shares, 0);
  } finally {
    globals.restore();
  }
});

test('cancelling Share does not initiate a download', async () => {
  let clicks = 0;
  const globals = installDownloadGlobals({
    click: () => {
      clicks++;
    },
  });
  try {
    const { shareCapture } = await import('../captureImage');
    Object.assign(navigator, {
      canShare: () => true,
      share: async () => {
        throw new DOMException('dismissed', 'AbortError');
      },
    });
    assert.equal(await shareCapture(new Blob(['photo'], { type: 'image/png' }), 'photo.png'), 'cancelled');
    assert.equal(clicks, 0);
  } finally {
    globals.restore();
  }
});
