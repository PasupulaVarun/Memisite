import test from 'node:test';
import assert from 'node:assert/strict';
import { existsSync } from 'node:fs';
import { cueIds } from '../reactionEngine';
import { faceThresholds, type Cue } from '../reactionEngine';
import { actionName, channels, compatible, parseRules, RuleMatcher, type Rule } from '../src/rules';
import { ArenaClock, questions } from '../src/arena';
import { findMemes, catalog } from '../src/catalog';
import { categories, nearby } from '../src/search';
import { activeAt, hitTest, kit, layer, moveLayer, newProject, trim, width } from '../src/project';

const rule: Rule = {
  id: 'a',
  enabled: true,
  first: 'smile',
  second: 'like',
  join: 'together',
  action: 'frame/confetti',
};
const both: Cue[] = ['smile', 'like'];
const frames = (times: number[], detector: RuleMatcher, rules: Rule[], poses: Cue[]) =>
  times.flatMap((time) => detector.observe(rules, poses, time));

test('rules accept only compatible pairs, known actions and valid stored cues', () => {
  assert.equal(actionName(rule), 'Celebration');
  assert.equal(compatible('smile', 'tilt', 'together'), false);
  assert.equal(compatible('smile', 'tilt', 'then'), true);
  assert.deepEqual(
    parseRules(
      JSON.stringify([
        null,
        {},
        rule,
        rule,
        { ...rule, id: 'b', action: 'frame/__proto__' },
        { ...rule, id: 'c', first: 'none' },
      ]),
    ),
    [rule],
  );
  assert.deepEqual(parseRules('{'), []);
  assert.equal(parseRules(JSON.stringify(cueIds.map((id) => ({ ...rule, id })))).length, 12);
});
test('independent channels return a face and both validated hands', () => {
  const hands = ['Open_Palm', 'Thumb_Up'].map((name) => ({
    handedness: 'Right' as const,
    gesture: { name, score: 0.94 },
    confidence: 1,
    landmarks: Array.from({ length: 21 }, (_, i) => ({ x: 0.2, y: i === 9 ? 0.4 : 0.6, z: 0 })),
  }));
  const frame = {
    timestampMs: 1,
    frameWidth: 800,
    frameHeight: 600,
    inferenceMs: 7,
    hands,
    faces: [{ landmarks: [], confidence: null, shapes: { mouthSmileLeft: 0.78, mouthSmileRight: 0.8 } }],
  };
  assert.deepEqual(channels(frame, faceThresholds), ['smile', 'wave', 'like']);
  hands[0].gesture.score = 0.03;
  assert.deepEqual(channels(frame, faceThresholds), ['smile', 'like']);
});
test('rules ignore duplicate timestamps, gaps, single-channel and unsteady evidence', () => {
  const m = new RuleMatcher();
  assert.deepEqual(frames([0, 80, 80, 525, 600, 650], m, [rule], both), []);
  assert.deepEqual(frames([720, 840, 960], m, [rule], ['smile']), []);
  assert.deepEqual(frames([1000, 1110, 1220], m, [rule], both), [rule]);
  assert.deepEqual(frames([1280, 1500, 1600, 1800, 1950, 2200, 2450, 2550], m, [rule], both), []);
  frames([2650, 2830], m, [rule], []);
  assert.deepEqual(frames([2900, 3020, 3140], m, [rule], both), [rule]);
});
test('two open palms require two hands and disabled rules stay off', () => {
  const m = new RuleMatcher(),
    pair: Rule = { ...rule, first: 'wave', second: 'wave' },
    rules = [pair, { ...pair, id: 'b', enabled: false }];
  assert.deepEqual(frames([0, 130, 260], m, rules, ['wave']), []);
  assert.deepEqual(frames([360, 470, 580], m, rules, ['wave', 'wave']), [pair]);
});
test('sequences require order, a fresh second pose and a two-second window', () => {
  const m = new RuleMatcher(),
    r: Rule = { ...rule, join: 'then' };
  assert.deepEqual(frames([0, 110, 220], m, [r], ['like']), []);
  assert.deepEqual(frames([350, 460, 570], m, [r], ['smile']), []);
  assert.deepEqual(frames([680, 790, 900], m, [r], ['like']), [r]);
  const d = new RuleMatcher();
  assert.deepEqual(frames([0, 110, 220, 330, 440, 550], d, [r], both), []);
  assert.deepEqual(
    frames(
      Array.from({ length: 20 }, (_, i) => 650 + i * 100),
      d,
      [r],
      [],
    ),
    [],
  );
  assert.deepEqual(frames([2800, 2910, 3020], d, [r], ['like']), []);
});
test('media search combines category, cue, typo tolerance, aliases, Unicode and ranking', () => {
  assert.equal(nearby('complier', 'compiler'), true);
  assert.equal(nearby('code', 'node'), false);
  assert.equal(findMemes('Hostel wi-fi', 'All')[0].name, 'Hostel Wi-Fi');
  assert.ok(findMemes('debuging', 'Image').some((m) => m.name === 'Debugging Duck'));
  assert.ok(findMemes('తెలుగు college', 'All').length >= 4);
  assert.ok(findMemes('kitten', 'Image').some((m) => m.id === 'animals-01'));
  assert.equal(
    findMemes('coding', 'All', new Set(['card-friday']), catalog, 'Tech')[0]?.name,
    'Friday Deploy',
  );
  assert.equal(findMemes('coding', 'Image', new Set(['card-friday']), catalog, 'Tech').length, 0);
  for (const topic of categories)
    assert.ok(findMemes('', 'All', undefined, catalog, topic).length > 0, topic);
});
test('quiz selects five unique rounds per player with exactly one right option', () => {
  const deck = questions(2);
  assert.equal(deck.length, 10);
  assert.equal(new Set(deck.flatMap((step) => step.options.map((m) => m.id))).size, 30);
  for (const q of deck) {
    assert.equal(q.options.filter((m) => m === q.correct).length, 1);
    assert.ok(existsSync('public' + q.correct.poster));
  }
});
test('arena pauses while a user is absent, rejects stale events and scores a round once', () => {
  const clock = new ArenaClock(400);
  clock.update(30, true, false);
  clock.update(130, true, false);
  clock.update(130, true, true);
  clock.update(190, false, true);
  clock.update(310, false, false);
  clock.update(490, true, false);
  clock.update(1800, true, false);
  assert.equal(clock.elapsed, 100);
  assert.equal(clock.update(2100, true, false), 'timeout');
  assert.equal(clock.update(2110, true, true), undefined);
  const match = new ArenaClock(8000);
  assert.equal(match.update(10, true, true), 'hit');
  assert.equal(match.update(11, true, true), undefined);
});
test('canvas hit testing respects scale, rotation and top-to-bottom stacking', () => {
  const a = layer('text', 'Hello'),
    b = { ...layer('text', 'Bye'), rotation: 90 };
  const hits = [
    { layer: a, w: 300, h: 100 },
    { layer: b, w: 300, h: 60 },
  ];
  assert.equal(hitTest(hits, 0.5, 0.5), b);
  assert.equal(hitTest(hits, 0.5 + 100 / width, 0.5), a);
  assert.equal(hitTest(hits, 0.5, 0.5 + 100 / width), b);
  assert.deepEqual(moveLayer([a, b], a.id, 1), [b, a]);
  assert.equal(hitTest(hits, 0.05, 0.05), undefined);
  for (const id of kit) assert.ok(existsSync('public/stickers/' + id + '.svg'), id);
});
test('trimming clamps invalid handles and preserves a short source', () => {
  assert.deepEqual(trim(1.95, 2, 2, 'in'), { inPoint: 1.75, outPoint: 2 });
  assert.deepEqual(trim(0, 0, 0.1, 'out'), { inPoint: 0, outPoint: 0.1 });
  assert.deepEqual(trim(0.5, 0.1, 2, 'out'), { inPoint: 0.5, outPoint: 0.75 });
  const layerTime = { ...layer('text', 'Hello'), from: 0.22, to: 0.75 };
  assert.equal(activeAt(layerTime, 0.2), false);
  assert.equal(activeAt(layerTime, 0.27), true);
  assert.equal(newProject('card-friday').source.kind, 'video');
});
