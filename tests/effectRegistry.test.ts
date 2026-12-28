import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { effectRegistry } from '../effectRegistry';

const renderer = readFileSync(new URL('../src/effects/CanvasEffectsLayer.tsx', import.meta.url), 'utf8');

test('effect IDs are unique and every registered effect has a renderer branch', () => {
  const ids = effectRegistry.map((effect) => effect.id);
  assert.equal(new Set(ids).size, ids.length);
  for (const effect of effectRegistry) {
    if (effect.anchor) {
      assert.ok(['head', 'side', 'cheeks', 'eyes'].includes(effect.anchor));
      assert.match(renderer, /placeSticker\(/);
      assert.match(readFileSync('public' + effect.preview, 'utf8'), /^<svg /);
    } else if (effect.category === 'caption') {
      assert.match(renderer, /drawCaption\(ctx,/);
    } else {
      assert.ok(renderer.includes("'" + effect.id + "'"), 'Missing renderer for ' + effect.id);
    }
  }
});

test('effect definitions are ready and use supported categories', () => {
  assert.ok(effectRegistry.length > 0);
  for (const effect of effectRegistry) {
    assert.equal(effect.status, 'ready');
    assert.ok(['meme', 'face', 'caption'].includes(effect.category));
    assert.ok(effect.name.length > 0);
  }
});

test('all scenes use unique IDs, allowlisted photo routes, packaged art, or local colors', async () => {
  const { scenes, sceneById } = await import('../src/backgrounds');
  assert.equal(scenes.length, sceneById.size);
  const config = JSON.parse(readFileSync('vercel.json', 'utf8'));
  for (const scene of scenes) {
    if (scene.photo) {
      const route = config.rewrites.find((r: { source: string }) => r.source === scene.photo);
      assert.ok(route);
      assert.equal(new URL(route.destination).hostname, 'images.unsplash.com');
    } else if (scene.local) {
      assert.match(scene.local, /^\/media\/(art|scenes|patterns)\/[a-z0-9-]+\.(webp|svg)$/);
      const bytes = readFileSync('public' + scene.local);
      if (scene.local.endsWith('.webp')) assert.equal(bytes.toString('ascii', 8, 12), 'WEBP');
      else assert.match(bytes.toString(), /^<svg /);
    } else if (scene.id !== 'blur') assert.ok(scene.colors && scene.colors.length >= 2);
  }
  assert.ok(scenes.filter((s) => s.photo).length >= 18);
  assert.ok(scenes.length >= 72);
  assert.ok(effectRegistry.filter((e) => e.anchor).length >= 198);
});
