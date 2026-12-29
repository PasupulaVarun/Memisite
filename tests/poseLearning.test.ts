import test from 'node:test';
import assert from 'node:assert/strict';
import { describePose, parseExamples, personalize, train, validLabel, MAX_PER_LABEL, type Example } from '../poseLearning';
import { ReactionEngine, readCue } from '../reactionEngine';
import type { TrackingResult } from '../types';

function face(smile: number, jawOpen = 0): TrackingResult {
  return {
    frameWidth: 640,
    frameHeight: 480,
    timestampMs: 0,
    inferenceMs: 0,
    hands: [],
    faces: [
      { landmarks: [], confidence: null, shapes: { mouthSmileLeft: smile, mouthSmileRight: smile, jawOpen } },
    ],
  };
}
function gesture(name: string, score: number, withFace = false) {
  const frame = face(0.8);
  if (!withFace) frame.faces = [];
  frame.hands.push({
    handedness: 'Right',
    confidence: 0.95,
    gesture: { name, score },
    landmarks: Array.from({ length: 21 }, (_, i) => ({
      x: 0.42,
      y: i === 0 ? 0.85 : i === 9 ? 0.6 : 0.45,
      z: 0,
    })),
  });
  return frame;
}

test('learns a missed movement from feedback while keeping the live stability window', () => {
  const example = face(0.38);
  assert.equal(readCue(example), null);
  const rows = train([], { values: describePose(example)!, label: 'smile' });
  const engine = new ReactionEngine();
  const sequence = [0.4, 0.34, 0.39, 0.41].map((score, i) => {
    const f = face(score);
    f.timestampMs = i * 125;
    return engine.observe(f, (base) => personalize(describePose(f), base, rows));
  });
  assert.deepEqual(sequence, [null, null, 'smile', null]);
  for (const f of [face(0), face(0.04, 0.92), gesture('Victory', 0.94)]) {
    assert.equal(personalize(describePose(f), readCue(f), rows), readCue(f));
  }
  assert.equal(describePose({ ...example, faces: [] }), null);
  assert.equal(personalize(null, null, rows), null);
});

test('relabeling an identical trigger replaces it, rejects ties and leaves unseen poses alone', () => {
  const a = describePose(face(0.6))!;
  const b = describePose(face(0.7))!;
  const rows = train(train([], { label: 'surprise', values: a }), { label: 'none', values: a });
  assert.equal(rows.length, 1);
  assert.equal(personalize(a, 'smile', rows), null);
  const split = train(rows, { label: 'surprise', values: b });
  assert.equal(personalize(describePose(face(0.65)), 'smile', split), 'smile');
  assert.equal(personalize(b, 'smile', split), 'surprise');
  assert.equal(personalize(describePose(face(0.95)), 'smile', split), 'smile');
});

test('hand corrections follow a gesture across face appearance and absence, not detector order', () => {
  const seed = describePose(gesture('Closed_Fist', 0.91, true))!;
  const changed = describePose(gesture('Closed_Fist', 0.81, false))!;
  assert.equal(personalize(changed, 'fist', train([], { label: 'none', values: seed })), null);
  const rows = train([], { label: 'like', values: seed });
  assert.equal(personalize(changed, 'fist', rows), 'like');
  assert.equal(personalize(describePose(gesture('Open_Palm', 0.84)), 'wave', rows), 'wave');
  const two = gesture('Victory', 0.9);
  two.hands.push(gesture('Thumb_Up', 0.9).hands[0]);
  assert.equal(describePose(two), null);
  two.hands.reverse();
  assert.equal(describePose(two), null);
  assert.equal(validLabel('smile', changed), false);
  assert.throws(() => train(rows, { label: 'like', values: describePose(face(0.8))! }));
});

test('saved learning state is bounded, round-trips and rejects unusable or extra data', () => {
  let rows: Example[] = [];
  for (let i = 0; i < MAX_PER_LABEL + 12; i++)
    rows = train(rows, { label: 'smile', values: describePose(face(0.4 + i * 0.01))! });
  assert.equal(rows.length, MAX_PER_LABEL);
  assert.deepEqual(parseExamples(JSON.stringify(rows)), rows);
  assert.deepEqual(
    parseExamples(JSON.stringify([{ ...rows[0], landmarks: [{ x: 0, y: 0 }], photo: 'unused' }])),
    [rows[0]],
  );
  assert.deepEqual(parseExamples('bad'), []);
  assert.deepEqual(
    parseExamples(
      JSON.stringify([
        { label: 'unknown', values: rows[0].values },
        null,
        { label: 'none', values: [9] },
        { label: 'like', values: rows[0].values },
        { label: 'none', values: rows[0].values.map(() => 0) },
      ]),
    ),
    [],
  );
});

test('one correction generalizes across mild score drift without prelabeling new frames', () => {
  const rows = train([], { values: describePose(face(0.41, 0.15))!, label: 'smile' });
  for (let delta = -7; delta <= 7; delta++) {
    const missed = face(0.41 + delta / 100, 0.17);
    assert.equal(readCue(missed), null);
    assert.equal(personalize(describePose(missed), null, rows), 'smile');
    const other = face(0.2, 0.61 + delta / 100);
    assert.equal(personalize(describePose(other), readCue(other), rows), 'surprise');
  }
  assert.equal(rows.length, 1);
});
