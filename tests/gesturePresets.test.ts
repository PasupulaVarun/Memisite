import test from 'node:test';
import assert from 'node:assert/strict';
import { defaultGestureConfig, type GestureMapping } from '../gestureEngine';
import { parseGesturePresets, upsertGesturePreset } from '../gesturePresets';

const mappings: GestureMapping[] = [
  { gesture: 'thumbs-up', effectId: 'face-sticker', enabled: true },
  { gesture: 'raised-hand', effectId: 'meme-caption', enabled: false },
];

test('gesture presets save, replace by name and preserve configuration', () => {
  const first = { name: 'Creator setup', config: { ...defaultGestureConfig, confidenceThreshold: 0.78 }, mappings };
  const saved = upsertGesturePreset([], first);
  assert.equal(saved.length, 1);
  assert.equal(saved[0].config.confidenceThreshold, 0.78);
  const updated = upsertGesturePreset(saved, { ...first, name: ' creator setup ', config: { ...defaultGestureConfig, cooldownMs: 2400 } });
  assert.equal(updated.length, 1);
  assert.equal(updated[0].name, 'creator setup');
  assert.equal(updated[0].config.cooldownMs, 2400);
});

test('gesture preset parser rejects malformed or unsupported values', () => {
  const valid = { name: 'Saved', config: defaultGestureConfig, mappings };
  const parsed = parseGesturePresets(JSON.stringify([valid, { ...valid, config: { ...defaultGestureConfig, confidenceThreshold: 4 } }, { name: 'Bad' }]));
  assert.equal(parsed.length, 1);
  assert.deepEqual(parseGesturePresets('not-json'), []);
  assert.deepEqual(parseGesturePresets(null), []);
});

test('presets can keep gesture automation switched off', () => {
  const preset = { name: 'Manual only', config: { ...defaultGestureConfig, enabled: false }, mappings };
  const saved = upsertGesturePreset([], preset);
  assert.equal(saved.length, 1);
  assert.equal(parseGesturePresets(JSON.stringify(saved))[0].config.enabled, false);
});

test('preset list is capped at twelve and blank names are ignored', () => {
  let presets = [];
  for (let i = 0; i < 14; i++) {
    presets = upsertGesturePreset(presets, { name: `Preset ${i}`, config: defaultGestureConfig, mappings });
  }
  assert.equal(presets.length, 12);
  assert.equal(upsertGesturePreset(presets, { name: '  ', config: defaultGestureConfig, mappings }).length, 12);
});
