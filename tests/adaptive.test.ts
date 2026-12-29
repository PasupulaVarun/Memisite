import test from 'node:test';
import assert from 'node:assert/strict';
import { currentProfile, describePose, LEARNING_KEY, selectProfile, train } from '../poseLearning';
import {
  applyFeedback,
  blankModel,
  clearProfile,
  holdFor,
  readProfile,
  revise,
  writeProfile,
  type Model,
} from '../src/adaptiveProfile';
import { LiveReactions, ReactionSample } from '../src/reactionSample';
import { countTrial, emptyMetrics, emptyTrials, scoreTrial, summarize } from '../src/testMetrics';
import { demoArt, demoCaption, firstArt, readDraft, wrapCaption } from '../src/demoCanvas';
import type { TrackingResult } from '../types';

function face(timestampMs: number, value = 0.74): TrackingResult {
  return {
    timestampMs,
    frameWidth: 480,
    frameHeight: 640,
    inferenceMs: 8,
    hands: [],
    faces: [{ landmarks: [], confidence: null, shapes: { mouthSmileLeft: value, mouthSmileRight: value } }],
  };
}
const values = (n: number) => describePose(face(0, n))!;
function matches(model: Model, n: number, interval = 50, length = 34) {
  const detector = new LiveReactions();
  return Array.from({ length }, (_, i) => {
    const at = i * interval;
    const { match } = detector.observe(face(at, n), model);
    return match && [at, match.cue, match.source];
  }).filter(Boolean);
}

test('Studio uses sustained evidence, rejects duplicate frames and keeps the trigger median after movement', () => {
  const detector = new LiveReactions(),
    model = blankModel();
  for (const t of [0, 120, 120, 55]) assert.deepEqual(detector.observe(face(t), model), {});
  const { match } = detector.observe(face(240, 0.81), model);
  assert.equal(match?.cue, 'smile');
  assert.equal(match?.values[1], 0.74);
  assert.equal(detector.latest(240)?.values[1], 0.74);
  assert.equal(detector.latest(600), null);
  detector.observe(face(360, 0.01), model);
  assert.equal(detector.latest(360), null);
  assert.deepEqual(detector.observe({ ...face(480), faces: [] }, model), {});
  assert.equal(match?.values[1], 0.74);
  for (const interval of [34, 50, 83, 125]) assert.equal(matches(model, 0.78, interval).length, 1);
  assert.deepEqual(matches(model, 0.78, 300), []);
});

test('timing adapts per gesture and cannot create training data by itself', () => {
  let model = blankModel();
  assert.deepEqual(matches(model, 0.84), [[250, 'smile', 'default']]);
  assert.deepEqual(matches({ ...model, speed: 'Quick' }, 0.84), [[150, 'smile', 'default']]);
  assert.deepEqual(matches({ ...model, speed: 'Steady' }, 0.84), [[350, 'smile', 'default']]);
  for (let i = 0; i < 10; i++) model = applyFeedback(model, 'slow', 'smile', values(0.8));
  assert.equal(holdFor(model, 'smile'), 130);
  assert.equal(holdFor(model, 'wave'), 230);
  assert.deepEqual(model.examples, []);
  for (let i = 0; i < 10; i++) model = applyFeedback(model, 'false', 'smile', values(0.72));
  assert.equal(holdFor(model, 'smile'), 380);
  assert.equal(model.examples.length, 1);
  assert.equal(model.examples[0].label, 'none');
  assert.deepEqual(matches(model, 0.75), []);
  assert.deepEqual(matches(model, 0.98), [[400, 'smile', 'default']]);
});

test('manual corrections change future matches without treating unseen poses as training data', () => {
  const taught = applyFeedback(blankModel(), 'teach', null, values(0.35), 'smile');
  assert.deepEqual(matches(taught, 0.36), [[250, 'smile', 'personal']]);
  const changed = applyFeedback(taught, 'wrong', 'smile', values(0.35), 'brow');
  assert.deepEqual(matches(changed, 0.36), [[250, 'brow', 'personal']]);
  assert.deepEqual(matches(changed, 0.02), []);
  assert.equal(changed.examples.length, 1);
  const rechecked = applyFeedback(changed, 'correct', 'brow', values(0.36));
  assert.equal(rechecked.examples.length, 2);
});

test('a personal tie abstains, offers an optional label only for a steady pose and rate-limits prompts', () => {
  const rows = train(train([], { label: 'none', values: values(0.6) }), {
    label: 'brow',
    values: values(0.7),
  });
  const detector = new LiveReactions(),
    model = { ...blankModel(), examples: rows };
  const samples = new ReactionSample();
  let questions = 0;
  for (let i = 0; i < 130; i++) {
    const f = face(i * 100, 0.65);
    const { match, question } = detector.observe(f, model);
    assert.equal(match, undefined);
    if (question) {
      assert.ok(i >= 3);
      assert.equal(question.uncertain, true);
      questions++;
    }
    samples.push(f, rows);
  }
  assert.equal(questions, 2);
  assert.equal(samples.latest(12900)?.baseline, 'smile');
  assert.equal(samples.latest(12900)?.predicted, 'none');
  assert.equal(rows.length, 2);
});

test('previous version crosses views, stays profile-specific and is removed on forget', () => {
  const descriptor = Object.getOwnPropertyDescriptor(globalThis, 'localStorage');
  const store = new Map<string, string>();
  const id = currentProfile();
  try {
    Object.defineProperty(globalThis, 'localStorage', {
      configurable: true,
      value: {
        getItem: (k: string) => store.get(k),
        setItem: (k: string, v: string) => store.set(k, v),
        removeItem: (k: string) => store.delete(k),
      },
    });
    selectProfile(0);
    store.set(LEARNING_KEY, JSON.stringify([{ label: 'smile', values: values(0.33) }]));
    const legacy = readProfile();
    const edited = revise(legacy, applyFeedback(legacy, 'false', 'smile', values(0.74)));
    assert.equal(writeProfile(edited), true);
    assert.deepEqual(readProfile(), edited);
    selectProfile(1);
    assert.deepEqual(readProfile(), clearProfile());
    selectProfile(0);
    const again = readProfile();
    assert.ok(writeProfile(revise(again, again.previous!)));
    assert.deepEqual(readProfile().examples, legacy.examples);
    assert.equal(holdFor(readProfile(), 'smile'), 230);
    assert.ok(writeProfile(clearProfile()));
    assert.equal(store.size, 0);
    store.set(
      'memisite:adaptive:v2:0',
      JSON.stringify({ speed: 99, adjustments: { smile: -999 }, previous: {} }),
    );
    assert.deepEqual(readProfile(), clearProfile());
  } finally {
    selectProfile(id);
    if (descriptor) Object.defineProperty(globalThis, 'localStorage', descriptor);
    else Reflect.deleteProperty(globalThis, 'localStorage');
  }
});

test('blind metrics penalize swapped labels, misses and false triggers without retaining any pose features', () => {
  assert.deepEqual(summarize(emptyMetrics), { precision: null, recall: null, f1: null });
  const neutral = countTrial(emptyMetrics, 'none', 'none');
  assert.equal(summarize(neutral).f1, null);
  let totals = scoreTrial(
    emptyTrials,
    { time: 0, predicted: 'smile', baseline: 'none', values: values(0.45) },
    'smile',
  );
  assert.equal(summarize(totals.personal).f1, 1);
  assert.equal(summarize(totals.standard).f1, 0);
  for (const [prediction, truth] of [
    ['smile', 'none'],
    ['brow', 'wink'],
    ['none', 'wave'],
  ] as const) {
    totals = scoreTrial(totals, { time: 120, predicted: prediction, baseline: truth, values: [] }, truth);
  }
  assert.equal(totals.personal.swaps, 1);
  assert.equal(totals.personal.missed, 1);
  assert.equal(totals.personal.unintended, 1);
  assert.equal(summarize(totals.personal).f1, 1 / 3);
  assert.equal(JSON.stringify(totals).includes('values'), false);
  assert.deepEqual(emptyMetrics.truePositive, 0);
});

test('demo restores only local artwork and bounded captions, wraps long words without splitting emoji', () => {
  assert.equal(demoArt.length, 75);
  assert.ok(demoArt.every((m) => m.poster.startsWith('/media/') && m.credit === 'Memisite'));
  const draft = { id: firstArt.id, ...demoCaption };
  assert.deepEqual(readDraft(JSON.stringify(draft)), { item: firstArt, caption: demoCaption });
  for (const bad of [
    { id: 'https://example.org' },
    { text: 'x'.repeat(81) },
    { color: 'red' },
    { placement: 'side' },
  ]) {
    assert.equal(readDraft(JSON.stringify({ ...draft, ...bad })), null);
  }
  assert.equal(readDraft('corrupt'), null);
  assert.deepEqual(
    wrapCaption('OK  ABCDE🙂', (line) => Array.from(line).length <= 3),
    ['OK', 'ABC', 'DE🙂'],
  );
});

test('short holds work after neutral frames and confirming a held pose does not trigger it twice', () => {
  const detector = new LiveReactions();
  let model: Model = { ...blankModel(), speed: 'Quick' };
  for (let t = 0; t < 1000; t += 50) detector.observe(face(t, 0.02), model);
  for (let t = 1000; t < 1150; t += 50) assert.deepEqual(detector.observe(face(t, 0.7), model), {});
  const match = detector.observe(face(1150, 0.7), model).match!;
  assert.equal(match.cue, 'smile');
  model = applyFeedback(model, 'correct', match.cue, match.values);
  detector.clearEvidence();
  assert.equal(detector.latest(1150), null);
  for (let t = 1200; t <= 3000; t += 50) assert.deepEqual(detector.observe(face(t, 0.7), model), {});
  for (let t = 3050; t <= 3500; t += 50) detector.observe(face(t, 0), model);
  for (let t = 3550; t < 3700; t += 50) detector.observe(face(t, 0.7), model);
  assert.equal(detector.observe(face(3700, 0.7), model).match?.source, 'personal');
});

test('blocked storage preserves active and previous versions in memory, without crossing profile boundaries', () => {
  const descriptor = Object.getOwnPropertyDescriptor(globalThis, 'localStorage');
  const id = currentProfile();
  try {
    Object.defineProperty(globalThis, 'localStorage', {
      configurable: true,
      get() {
        throw Error('blocked');
      },
    });
    selectProfile(2);
    const old = clearProfile();
    const next = revise(old, applyFeedback(old, 'correct', 'smile', values(0.72)));
    assert.equal(writeProfile(next), false);
    assert.deepEqual(readProfile(), next);
    selectProfile(3);
    assert.deepEqual(readProfile(), clearProfile());
    selectProfile(2);
    writeProfile(clearProfile());
    assert.deepEqual(readProfile(), clearProfile());
  } finally {
    selectProfile(id);
    if (descriptor) Object.defineProperty(globalThis, 'localStorage', descriptor);
    else Reflect.deleteProperty(globalThis, 'localStorage');
  }
});
