import test from 'node:test';
import assert from 'node:assert/strict';
import {
  parseStudioCreations,
  parseStudioCreationExport,
  removeStudioCreation,
  renameStudioCreation,
  upsertStudioCreation,
  type StudioCreation,
} from '../studioCreations';
import { defaultCaptionSettings } from '../captionConfig';
import { defaultGestureConfig } from '../gestureEngine';

const sample: StudioCreation = {
  id: 'one',
  name: 'First setup',
  createdAt: 100,
  updatedAt: 100,
  snapshot: {
    selectedEffectId: 'face-sticker',
    captionSettings: { ...defaultCaptionSettings },
    gestureEnabled: false,
    gestureConfig: { ...defaultGestureConfig },
    gestureMappings: [
      { gesture: 'thumbs-up', effectId: 'face-sticker', enabled: true },
      { gesture: 'raised-hand', effectId: 'meme-caption', enabled: true },
    ],
    virtualBackgroundEnabled: false,
    virtualBackgroundStyle: 'blur',
  },
};

test('creation storage parses valid data and ignores malformed records', () => {
  assert.deepEqual(parseStudioCreations(JSON.stringify([sample, { id: 'bad' }])), [sample]);
  assert.deepEqual(parseStudioCreations('not json'), []);
  assert.deepEqual(parseStudioCreations(null), []);
});

test('upsert replaces by id and enforces a 30-creation limit', () => {
  const updated = { ...sample, name: 'Renamed' };
  assert.equal(upsertStudioCreation([sample], updated).length, 1);
  const many = Array.from({ length: 32 }, (_, index) => ({ ...sample, id: String(index) }));
  assert.equal(upsertStudioCreation(many, sample).length, 30);
});

test('rename and delete affect only the selected id', () => {
  const renamed = renameStudioCreation([sample], 'one', '  New name  ');
  assert.equal(renamed[0].name, 'New name');
  assert.deepEqual(removeStudioCreation(renamed, 'one'), []);
});

test('import parser accepts only versioned Memisite exports', () => {
  assert.deepEqual(
    parseStudioCreationExport(JSON.stringify({ format: 'memisite-creation', version: 1, creation: sample })),
    sample,
  );
  assert.equal(
    parseStudioCreationExport(JSON.stringify({ format: 'other', version: 1, creation: sample })),
    null,
  );
});

test('invalid effect ids and unsupported gesture mappings are rejected', () => {
  const invalid = { ...sample, snapshot: { ...sample.snapshot, selectedEffectId: 'script-injection' } };
  assert.deepEqual(parseStudioCreations(JSON.stringify([invalid])), []);
  const invalidMapping = {
    ...sample,
    snapshot: {
      ...sample.snapshot,
      gestureMappings: [{ gesture: 'unknown', effectId: 'face-sticker', enabled: true }],
    },
  };
  assert.deepEqual(parseStudioCreations(JSON.stringify([invalidMapping])), []);
});

test('older reaction assignments survive the four new cues and new layered setups round trip', async () => {
  const { defaultPicks } = await import('../src/catalog');
  const { point, fist, down, love, ...legacy } = defaultPicks;
  const snapshot = { ...sample.snapshot, reactions: { auto: false, choices: { ...legacy, smile: '1bip' } } };
  const [upgraded] = parseStudioCreations(JSON.stringify([{ ...sample, snapshot }]));
  assert.deepEqual(upgraded.snapshot.reactions?.choices, { ...defaultPicks, smile: '1bip' });
  const layers = {
    ...upgraded.snapshot,
    frameId: 'scan',
    captionEnabled: true,
    selectedEffectId: 'noto-crown',
    virtualBackgroundStyle: 'neon-alley',
  };
  const parse = (data: unknown) => parseStudioCreations(JSON.stringify([{ ...sample, snapshot: data }]));
  assert.deepEqual(parse(layers)[0].snapshot, layers);
  assert.deepEqual(parse({ ...layers, frameId: 'not-a-frame' }), []);
  assert.deepEqual(parse({ ...layers, virtualBackgroundStyle: 'https://example.org' }), []);
});

test('shared reaction IDs survive initial setup loading before the community request resolves',async()=>{
  const {defaultPicks}=await import('../src/catalog');
  const id='shared-'+'b'.repeat(32);
  const reactions={auto:true,activeId:id,choices:{...defaultPicks,peace:id}};
  const saved={...sample,snapshot:{...sample.snapshot,reactions}};
  assert.deepEqual(parseStudioCreations(JSON.stringify([saved])),[saved]);
  for(const unsafe of ['shared-abc','shared-../../other','https://example.invalid']){
    reactions.activeId=unsafe;
    assert.deepEqual(parseStudioCreations(JSON.stringify([saved])),[]);
  }
});
