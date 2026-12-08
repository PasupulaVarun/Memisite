import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { effectRegistry } from '../effectRegistry';

const renderer = readFileSync(new URL('../src/effects/CanvasEffectsLayer.tsx', import.meta.url), 'utf8');

test('effect IDs are unique and every registered effect has a renderer branch', () => {
  const ids = effectRegistry.map((effect) => effect.id);
  assert.equal(new Set(ids).size, ids.length);
  for (const id of ids) assert.ok(renderer.includes(`effectId===''${id}''`.replaceAll("''", "'")), `Missing renderer for ${id}`);
});

test('effect definitions are ready and use supported categories', () => {
  assert.ok(effectRegistry.length > 0);
  for (const effect of effectRegistry) {
    assert.equal(effect.status, 'ready');
    assert.ok(['meme', 'face', 'caption'].includes(effect.category));
    assert.ok(effect.name.length > 0);
  }
});
