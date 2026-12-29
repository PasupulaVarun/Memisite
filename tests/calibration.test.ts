import { test } from 'node:test';
import assert from 'node:assert/strict';
import { describePose, HAND, train, type Example } from '../poseLearning';
import { faceThresholds, readCue } from '../reactionEngine';
import type { TrackingResult } from '../types';
import { calibrate, decide, fitThresholds, setupHint } from '../src/calibration';
import { clearProfile, revise } from '../src/adaptiveProfile';
import { LiveReactions, ReactionSample } from '../src/reactionSample';
import { emptyTrials, scoreTrial, testReport } from '../src/testMetrics';
import { demoCaption, firstArt, readDraft } from '../src/demoCanvas';
import { initialChoices } from '../src/Reactions';
import { defaultPicks } from '../src/catalog';

const frame = (smile: number, time = 0, jawOpen = 0): TrackingResult => ({
  frameWidth: 640,
  frameHeight: 480,
  timestampMs: time,
  inferenceMs: 5,
  hands: [],
  faces: [
    { confidence: null, landmarks: [], shapes: { mouthSmileLeft: smile, mouthSmileRight: smile, jawOpen } },
  ],
});
const vector = (value: number) => describePose(frame(value))!;
const rest = vector(0.08),
  smile = vector(0.43);
const thumb = vector(0.1);
thumb[HAND] = 1;
thumb[HAND + 1] = 0.85;

test('quick setup keeps confirmed poses in one reversible update, including partial sessions', () => {
  const current = { ...clearProfile(), speed: 'Steady' as const, adjustments: { like: 75 } };
  const next = calibrate(current, { smile, none: rest, like: thumb });
  assert.deepEqual(
    next.examples.map((r) => r.label),
    ['none', 'smile', 'like'],
  );
  assert.equal(next.speed, current.speed);
  assert.deepEqual(next.adjustments, current.adjustments);
  assert.equal(current.examples.length, 0);
  const before = revise(next, next.previous!);
  assert.equal(before.examples.length, 0);
  assert.deepEqual(before.adjustments, current.adjustments);
  assert.equal(calibrate(current, { like: thumb }).examples.length, 1);
  assert.throws(() => calibrate(current, {}), /one pose/);
});

test('rejects a duplicate resting pose, wrong hand sign, closed eyes, invisible channels and invalid scores', () => {
  assert.ok(setupHint('like', smile, {}));
  assert.ok(setupHint('none', thumb, {}));
  const hand = [...thumb];
  hand[HAND + 1] = 0.1;
  hand[HAND + 2] = 0.92;
  assert.ok(setupHint('like', hand, {}));
  const blink = [...smile];
  blink[8] = 0.95;
  assert.ok(setupHint('smile', blink, {}));
  const current = clearProfile();
  assert.throws(() => calibrate(current, { none: vector(0.38), smile }), /clearer smile/);
  assert.deepEqual(current, clearProfile());
  assert.equal(describePose(frame(Number.NaN)), null);
  assert.equal(describePose({ ...frame(0.1), frameWidth: Infinity }), null);
});

test('thresholds change only with separated positive and neutral evidence for that profile', () => {
  assert.deepEqual(fitThresholds([{ label: 'smile', values: smile }]), faceThresholds);
  const pair = calibrate(clearProfile(), { none: rest, smile });
  assert.equal(fitThresholds(pair.examples).smile, 0.45);
  assert.equal(fitThresholds(pair.examples).brow, faceThresholds.brow);
  const more = calibrate(pair, { none: vector(0.1), smile: vector(0.42) });
  assert.equal(fitThresholds(more.examples).smile, 0.39);
  const overlap = train(more.examples, { label: 'none', values: vector(0.35) });
  assert.deepEqual(fitThresholds(overlap), faceThresholds);
  assert.deepEqual(fitThresholds([]), faceThresholds);
  assert.equal(fitThresholds(pair.examples).smile, 0.45);
  const strong = calibrate(clearProfile(), { none: vector(0.5), smile: vector(0.95) });
  assert.ok(Math.abs(fitThresholds(strong.examples).smile - 0.57) < 0.0001);
  const faceAndHand: Example[] = [
    { label: 'none', values: thumb },
    { label: 'smile', values: smile },
  ];
  assert.deepEqual(fitThresholds(faceAndHand), faceThresholds);
});

test('a tuned decision stays independent of the default comparison and yields to a negative correction', () => {
  const model = calibrate(clearProfile(), { none: rest, smile });
  const burst = new ReactionSample(),
    detector = new LiveReactions();
  const f = frame(0.47, 0, 0.23);
  const x = describePose(f)!;
  assert.equal(readCue(f), null);
  assert.deepEqual(decide(f, x, null, model.examples), { cue: 'smile', source: 'personal' });
  const corrected = train(model.examples, { label: 'none', values: x });
  assert.deepEqual(decide(f, x, null, corrected), { cue: null, source: 'personal' });
  let fired = 0;
  for (let t = 0; t <= 500; t += 50) {
    const image = { ...f, timestampMs: t };
    burst.push(image, model.examples);
    const { match } = detector.observe(image, model);
    if (match) {
      assert.equal(match.cue, 'smile');
      fired++;
    }
  }
  assert.equal(fired, 1);
  assert.equal(burst.latest(500)?.predicted, 'smile');
  assert.equal(burst.latest(500)?.baseline, 'none');
  assert.equal(model.examples.length, 2);
});

test('an abstention is distinct from a correct neutral prediction and scores never include samples', () => {
  const trial = {
    time: 899,
    values: rest,
    predicted: 'none' as const,
    baseline: 'none' as const,
    uncertain: true,
  };
  const neutral = scoreTrial(emptyTrials, trial, 'none');
  assert.equal(neutral.score.personal, 0);
  assert.equal(neutral.score.standard, 1);
  assert.equal(neutral.personal.unintended, 0);
  const all = scoreTrial(neutral, { ...trial, defaultUnknown: true }, 'smile');
  assert.equal(all.personal.unknown, 2);
  assert.equal(all.personal.missed, 1);
  assert.equal(all.standard.unknown, 1);
  assert.equal(all.standard.falseNegative, 1);
  assert.deepEqual(all.byPose.none, { total: 1, personal: 0, standard: 1 });
  assert.deepEqual(all.byPose.smile, { total: 1, personal: 0, standard: 0 });
  assert.deepEqual(emptyTrials.byPose, {});
  assert.doesNotMatch(JSON.stringify(testReport(all)), /values|899|landmark|profile|time|image|camera|photo/);
});

test('a custom demo trigger only changes the selected Studio slot and is validated when restoring a draft', () => {
  const raw = { id: firstArt.id, ...demoCaption, trigger: 'wave' };
  const draft = readDraft(JSON.stringify(raw))!;
  assert.equal(draft.trigger, 'wave');
  assert.deepEqual(initialChoices(draft.item, draft.trigger), { ...defaultPicks, wave: firstArt.id });
  assert.equal(readDraft(JSON.stringify({ ...raw, trigger: 'constructor' }))?.trigger, undefined);
  assert.notEqual(defaultPicks.wave, firstArt.id);
});
