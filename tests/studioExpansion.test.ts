import assert from 'node:assert/strict';
import { test } from 'node:test';
import { readFileSync } from 'node:fs';
import { originals } from '../src/originals';
import { byId, catalog, defaultPicks, findMemes, sounds } from '../src/catalog';
import { cues } from '../reactionEngine';
import { scenes } from '../src/backgrounds';
import { effectRegistry } from '../effectRegistry';
import { frameIds, drawFrame } from '../src/effects/frames';
import { followFace, mapped, stickerSide, targetFor, type Point } from '../src/effects/faceGeometry';
import { containRect } from '../overlayGeometry';
import { parseStudioCreationExport } from '../studioCreations';
import { defaultCaptionSettings } from '../captionConfig';
import { defaultGestureConfig } from '../gestureEngine';

test('new local reactions have distinct art, valid assignments, searchable text, and playable files', () => {
  assert.ok(catalog.length >= 300);
  assert.equal(byId.size, catalog.length);
  assert.equal(new Set(originals.map(m => m.poster)).size, originals.length);
  assert.equal(new Set(originals.map(m => m.name)).size, originals.length);
  for (const item of originals) {
    assert.ok(item.cue in cues && item.sound in sounds);
    assert.match(item.poster, /^\/media\/(animals|campus|clay|cards)\/[a-z0-9-]+\.(webp|svg)$/);
    const poster = readFileSync('public' + item.poster);
    if (item.poster.endsWith('.webp')) assert.equal(poster.toString('ascii', 8, 12), 'WEBP');
    else assert.match(poster.toString(), /<text .*<\/text>/);
    if (item.type === 'Video') {
      assert.ok(item.loop?.startsWith('/media/loops/'));
      assert.equal(readFileSync('public' + item.loop).toString('ascii', 4, 8), 'ftyp');
    }
    assert.ok(findMemes(item.name, item.type, new Set([item.id])).includes(item));
  }
  assert.ok(findMemes('telugu college', 'All').length >= 4);
  assert.equal(findMemes('zero errors', 'Video')[0]?.name, 'It Compiled');
  assert.ok(originals.filter(item => item.loop).length >= 15);
  for (const cue of Object.keys(cues)) assert.ok(originals.some(item => item.cue === cue));
});

test('originals, stickers, backgrounds, and frames all round-trip in existing version 1 exports', () => {
  const stickers = effectRegistry.filter(e => e.category !== 'caption');
  assert.ok(stickers.length >= 200);
  const count = Math.max(stickers.length, originals.length, scenes.length, frameIds.length);
  for (let i = 0; i < count; i++) {
    const item = originals[i % originals.length];
    const snapshot = {
      selectedEffectId: stickers[i % stickers.length].id,
      virtualBackgroundEnabled: true,
      virtualBackgroundStyle: scenes[i % scenes.length].id,
      frameId: frameIds[i % frameIds.length],
      captionEnabled: true,
      captionSettings: defaultCaptionSettings,
      gestureEnabled: false,
      gestureConfig: defaultGestureConfig,
      gestureMappings: [{ gesture: 'thumbs-up', effectId: stickers[i % stickers.length].id, enabled: true }],
      reactions: { auto: false, choices: { ...defaultPicks, [item.cue]: item.id }, activeId: item.id },
    };
    const creation = { name: 'Test', id: 'test', createdAt: 1, updatedAt: 1, snapshot };
    const raw = JSON.stringify({ format: 'memisite-creation', version: 1, creation });
    assert.deepEqual(parseStudioCreationExport(raw), creation);
  }
});

test('all frame painters balance transforms and produce distinct visible output at phone and laptop sizes', () => {
  assert.ok(frameIds.length >= 36);
  for (const [width, height] of [[360, 640], [960, 540], [180, 120]]) {
    const drawings = new Set<string>();
    for (const frame of frameIds) {
      let depth = 0;
      const calls: unknown[] = [];
      const ctx: any = new Proxy({}, {
        get(_, key) {
          return (...args: unknown[]) => {
            for (const value of args) if (typeof value === 'number') assert.ok(Number.isFinite(value));
            if (key === 'save') depth++;
            if (key === 'restore') assert.ok(--depth >= 0);
            calls.push([key, ...args]);
            if (key === 'createLinearGradient' || key === 'createRadialGradient') {
              return { addColorStop: (pos: number, color: string) => calls.push([pos, color]) };
            }
          };
        },
        set(_, key, value) { calls.push([key, value]); return true; },
      });
      drawFrame(ctx, frame, width, height);
      assert.equal(depth, 0, frame);
      const output = JSON.stringify(calls);
      assert.match(output, /"(fill|stroke)(Rect)?"/);
      assert.ok(!drawings.has(output), frame);
      drawings.add(output);
    }
  }
});

function faceAt(x: number): Point[] {
  const p: Point[] = [];
  p[234] = { x: x - 0.15, y: 0.5 };
  p[454] = { x: x + 0.15, y: 0.5 };
  p[10] = { x, y: 0.2 };
  p[152] = { x, y: 0.8 };
  p[33] = { x: x - 0.1, y: 0.44 };
  p[263] = { x: x + 0.1, y: 0.5 };
  return p;
}

test('face geometry respects letterboxing, mirroring, roll, edge jitter, and sudden movement', () => {
  const frame = containRect(400, 800, 1280, 720);
  const p = faceAt(0.25);
  assert.deepEqual(mapped(p, 10, frame), { x: 300, y: 332.5 });
  const filtered: Point[] = [];
  const t = followFace(filtered, p, frame, 16)!;
  assert.ok(t.angle < 0);
  assert.equal(t.x, 300);
  const drift = followFace(filtered, faceAt(0.26), frame, 16)!;
  assert.ok(drift.x > 296 && drift.x < 300);
  assert.equal(followFace(filtered, faceAt(0.74), frame, 16)!.x, 104);
  p[10].x = NaN;
  assert.equal(targetFor(p, frame), null);
  assert.equal(targetFor([], frame), null);
  assert.equal(stickerSide(196, 400, -1), -1);
  assert.equal(stickerSide(204, 400, 1), 1);
  assert.equal(stickerSide(140, 400, -1), 1);
  assert.equal(stickerSide(270, 400, 1), -1);
});
