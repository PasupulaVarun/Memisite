import assert from 'node:assert/strict';
import { test } from 'node:test';
import { existsSync } from 'node:fs';
import {
  currentProfile,
  describePose,
  LEARNING_KEY,
  MAX_PER_LABEL,
  parseExamples,
  personalize,
  readExamples,
  saveExamples,
  selectProfile,
  train,
  type Example,
} from '../poseLearning';
import { readCue, cueIds } from '../reactionEngine';
import { ReactionSample, check, emptyScore } from '../src/reactionSample';
import { makeDeck, filters } from '../src/trainingDeck';
import type { TrackingResult } from '../types';

function face(time: number, smile: number): TrackingResult {
  return {
    timestampMs: time,
    frameWidth: 640,
    frameHeight: 480,
    inferenceMs: 1,
    hands: [],
    faces: [{ confidence: null, landmarks: [], shapes: { mouthSmileLeft: smile, mouthSmileRight: smile } }],
  };
}
function hand(time: number, score: number, smile?: number) {
  const f = face(time, smile ?? 0);
  if (smile === undefined) f.faces = [];
  f.hands = [
    {
      handedness: 'Right',
      confidence: 0.94,
      gesture: { name: 'Thumb_Up', score },
      landmarks: Array.from({ length: 21 }, (_, i) => ({
        x: 0.55,
        y: i === 0 ? 0.8 : i === 9 ? 0.5 : 0.32,
        z: 0,
      })),
    },
  ];
  return f;
}

test('all feed IDs and image URLs are unique, sources fixed, filters disjoint and local media actually exists', () => {
  const all = makeDeck('All');
  assert.ok(all.length > 2500);
  assert.equal(new Set(all.map((c) => c.id)).size, all.length);
  assert.equal(new Set(all.map((c) => c.poster)).size, all.length);
  assert.deepEqual(
    makeDeck('All', false)
      .map((c) => c.id)
      .sort(),
    all.map((c) => c.id).sort(),
  );
  assert.equal(filters.slice(1, 4).flatMap((f) => makeDeck(f)).length, all.length);
  for (const card of all) {
    if (card.original) continue;
    assert.match(
      card.poster,
      /^https:\/\/(?:i\.imgflip\.com\/(?:2\/)?[a-z0-9]+\.jpg|fonts\.gstatic\.com\/s\/e\/notoemoji\/latest\/[a-f0-9_]+\/512\.gif)$/,
    );
    if (card.still) assert.equal(card.type, 'Image');
  }
  for (const card of makeDeck('Local')) {
    for (const path of [card.poster, card.loop].filter(Boolean)) {
      assert.ok(path!.startsWith('/media/'));
      assert.ok(existsSync('public' + path));
    }
  }
});

test('sample requires distinct steady frames, excludes stale data and rejects transition bursts', () => {
  const b = new ReactionSample();
  assert.equal(b.push(face(0, 0.86), []), null);
  assert.equal(b.push(face(0, 0.86), []), null);
  assert.equal(b.push(face(125, 0.85), []), null);
  const take = b.push(face(250, 0.83), [])!;
  assert.equal(take.predicted, 'smile');
  assert.equal(take.values[1], 0.85);
  assert.ok(b.latest(580));
  assert.equal(b.latest(601), null);
  assert.equal(b.push(face(375, 0.02), []), null);
  assert.equal(b.push({ ...face(400, 1), faces: [] }, []), null);
  assert.equal(b.latest(405), null);
  assert.equal(b.push(face(475, 0.75), []), null);
  assert.equal(b.push(face(890, 0.75), []), null);
  assert.equal(b.push(hand(925, 0.86), []), null);
  assert.equal(b.push(hand(1040, 0.86), []), null);
  assert.equal(b.push(hand(1150, 0.86), [])?.predicted, 'like');
});

test('a blink outlier cannot turn a steady missed smile into a wink and scoring never trains itself', () => {
  const b = new ReactionSample();
  const seed = describePose(face(0, 0.36))!;
  const rows = train([], { label: 'smile', values: seed });
  const before = JSON.stringify(rows);
  for (let i = 0; i < 4; i++) {
    const f = face(70 * i, 0.4);
    if (i === 2) f.faces[0].shapes!.eyeBlinkLeft = 0.93;
    b.push(f, rows);
  }
  const sample = b.push(face(280, 0.4), rows)!;
  assert.equal(sample.predicted, 'smile');
  assert.equal(sample.baseline, 'none');
  assert.equal(sample.values[8], 0);
  assert.deepEqual(check(emptyScore, sample, 'smile'), { total: 1, standard: 0, personal: 1 });
  assert.deepEqual(check(emptyScore, sample, 'none'), { total: 1, standard: 1, personal: 0 });
  assert.equal(JSON.stringify(rows), before);
  assert.equal(emptyScore.total, 0);
});

test('pose corrections tolerate hand confidence drift, preserve a strong new hand and reject unknowns', () => {
  const rows = train([], { label: 'peace', values: describePose(hand(0, 0.96, 0.1))! });
  const probe = hand(125, 0.65);
  assert.equal(readCue(probe), 'like');
  assert.equal(personalize(describePose(probe), 'like', rows), 'peace');
  probe.hands[0].gesture = { name: 'Victory', score: 0.87 };
  assert.equal(personalize(describePose(probe), 'peace', rows), 'peace');
  const smiles = train([], { label: 'smile', values: describePose(face(0, 0.36))! });
  assert.equal(personalize(describePose(hand(100, 0.9, 0.36)), 'like', smiles), 'like');
  assert.equal(personalize(describePose(hand(100, 0.12, 0.36)), null, smiles), 'smile');
  assert.equal(personalize(describePose(face(100, 0)), null, smiles), null);
});

test('model remembers rare examples after many close repeats and rejects corrupted storage', () => {
  const rare = describePose(face(0, 0.78))!;
  let rows = train([], { label: 'smile', values: rare });
  for (let i = 0; i < 45; i++)
    rows = train(rows, { label: 'smile', values: describePose(face(0, 0.21 + i / 100))! });
  assert.equal(rows.length, MAX_PER_LABEL);
  assert.ok(rows.some((row) => row.values[1] === 0.78));
  const invalid = rare.slice();
  invalid[0] = 0.5;
  assert.deepEqual(parseExamples(JSON.stringify([{ label: 'none', values: invalid }])), []);
  const full: Example[] = [];
  for (const label of [...cueIds, 'none'] as const)
    for (let i = 0; i < MAX_PER_LABEL; i++) {
      const values = describePose(hand(i, 0.9, 0.41))!;
      full.push({ label, values });
    }
  assert.deepEqual(parseExamples(JSON.stringify(full)), full);
});

test('profiles preserve legacy Studio examples, separate resets and support blocked storage', () => {
  const old = Object.getOwnPropertyDescriptor(globalThis, 'localStorage');
  const store = new Map<string, string>();
  const rows = train([], { label: 'smile', values: describePose(face(0, 0.32))! });
  store.set(LEARNING_KEY, JSON.stringify(rows));
  try {
    Object.defineProperty(globalThis, 'localStorage', {
      configurable: true,
      value: {
        getItem: (key: string) => store.get(key),
        setItem: (key: string, v: string) => store.set(key, v),
        removeItem: (key: string) => store.delete(key),
      },
    });
    assert.deepEqual(readExamples(), rows);
    selectProfile(1);
    assert.deepEqual(readExamples(), []);
    assert.ok(saveExamples(rows));
    assert.ok(saveExamples([]));
    selectProfile(0);
    assert.deepEqual(readExamples(), rows);
    selectProfile(9);
    assert.equal(currentProfile(), 0);
    Object.defineProperty(globalThis, 'localStorage', {
      configurable: true,
      get() {
        throw Error('blocked');
      },
    });
    selectProfile(2);
    assert.equal(saveExamples(rows), false);
    assert.deepEqual(readExamples(), rows);
    selectProfile(3);
    assert.deepEqual(readExamples(), []);
  } finally {
    selectProfile(0);
    if (old) Object.defineProperty(globalThis, 'localStorage', old);
    else Reflect.deleteProperty(globalThis, 'localStorage');
  }
});

test('an explicit face correction during a hand gesture applies only to the matching combination', () => {
  const rows = train([], { label: 'smile', values: describePose(hand(0, 0.92, 0.4))! });
  const match = hand(150, 0.88, 0.41);
  assert.equal(personalize(describePose(match), readCue(match), rows), 'smile');
  const different = hand(300, 0.9, 0.41);
  different.hands[0].gesture = { name: 'Victory', score: 0.91 };
  assert.equal(personalize(describePose(different), readCue(different), rows), 'peace');
  assert.equal(personalize(describePose(hand(450, 0.9, 0.01)), 'like', rows), 'like');
});
