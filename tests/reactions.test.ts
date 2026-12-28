import { test } from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, readFileSync } from 'node:fs';
import { readCue, ReactionEngine, cueIds } from '../reactionEngine';
import type { TrackingResult, HandTrack } from '../types';
import { catalog, byId, defaultPicks, findMemes, sounds } from '../src/catalog';

function sample(shapes: Record<string, number> = {}): TrackingResult {
  return {
    timestampMs: 23,
    inferenceMs: 1,
    frameWidth: 800,
    frameHeight: 600,
    hands: [],
    faces: [
      { confidence: null, shapes, landmarks: Array.from({ length: 478 }, () => ({ x: 0.5, y: 0.5, z: 0 })) },
    ],
  };
}
test('classifies five expression cues without treating a two-eye blink as a wink', () => {
  assert.equal(readCue(sample({ mouthSmileLeft: 0.66, mouthSmileRight: 0.74 })), 'smile');
  assert.equal(readCue(sample({ jawOpen: 0.55 })), 'surprise');
  assert.equal(readCue(sample({ browInnerUp: 0.8 })), 'brow');
  assert.equal(readCue(sample({ mouthPucker: 0.82 })), 'pout');
  assert.equal(readCue(sample({ eyeBlinkLeft: 0.89, eyeBlinkRight: 0.04 })), 'wink');
  assert.equal(readCue(sample({ eyeBlinkLeft: 0.86, eyeBlinkRight: 0.72 })), null);
  assert.equal(readCue({ ...sample(), faces: [] }), null);
});
test('accounts for frame aspect ratio and horizontal nose displacement', () => {
  const f = sample(),
    p = f.faces[0].landmarks;
  p[33].x = 0.4;
  p[263].x = 0.6;
  assert.equal(readCue(f), null);
  p[263].y = 0.6;
  assert.equal(readCue(f), 'tilt');
  p[263].y = 0.5;
  p[1].x = 0.59;
  assert.equal(readCue(f), 'turn');
});
test('distinguishes open palm, peace and thumbs up and ignores weak hands', () => {
  const f = sample();
  const hand: HandTrack = {
    landmarks: Array.from({ length: 21 }, () => ({ x: 0.5, y: 0.65, z: 0 })),
    confidence: 0.97,
    handedness: 'Right',
  };
  f.hands = [hand];
  const p = hand.landmarks;
  p[0].y = 0.9;
  p[3].y = 0.5;
  p[4].y = 0.34;
  for (const n of [8, 12, 16, 20]) p[n].y = 0.79;
  assert.equal(readCue(f), 'like');
  p[8].x = 0.38;
  p[8].y = p[12].y = 0.27;
  assert.equal(readCue(f), 'peace');
  p[16].y = p[20].y = 0.28;
  assert.equal(readCue(f), 'wave');
  hand.confidence = 0.35;
  assert.equal(readCue(f), null);
});
test('filters transient poses and duplicate frames, and rearms after release and cooldown', () => {
  const engine = new ReactionEngine();
  assert.equal(engine.update('smile', 0), null);
  assert.equal(engine.update('wink', 100), null);
  assert.equal(engine.update('wink', 100), null);
  assert.equal(engine.update('wink', 260), 'wink');
  assert.equal(engine.update('wink', 715), null);
  assert.equal(engine.update(null, 800), null);
  assert.equal(engine.update(null, 1100), null);
  assert.equal(engine.update('wink', 1150), null);
  assert.equal(engine.update('wink', 1320), null);
  assert.equal(engine.update('wink', 1450), 'wink');
  assert.equal(engine.update('like', 1700), null);
  assert.equal(engine.update('like', 4100), null);
});
test('the curated catalog has unique IDs, pose mappings, playable local audio, and exact CDN routes', () => {
  const config = JSON.parse(readFileSync('vercel.json', 'utf8'));
  const routes = new Map<string, string>(
    config.rewrites.map((r: { source: string; destination: string }) => [r.source, r.destination]),
  );
  assert.equal(routes.size, config.rewrites.length);
  assert.equal(catalog.length, byId.size);
  for (const cue of cueIds) assert.equal(byId.get(defaultPicks[cue])?.cue, cue);
  for (const m of catalog) {
    assert.ok(m.sound in sounds);
    assert.ok(existsSync('public/sounds/' + m.sound + '.mp3'));
    for (const url of [m.poster, m.loop].filter(Boolean) as string[]) {
      if (url.startsWith('/clips/')) {
        assert.match(
          routes.get(url) ?? '',
          /^https:\/\/i\.imgflip\.com\/(?:[24]\/)?[0-9a-z]+\.(mp4|jpg|png)$/,
        );
      } else if (url.startsWith('/media/')) assert.ok(existsSync('public' + url));
      else assert.ok(url.startsWith('https://upload.wikimedia.org/') && m.commons && m.credit);
    }
  }
});
test('catalog search combines format, favorites, word tags and pose', () => {
  assert.deepEqual(
    findMemes('SIDEWAYS shiba', 'Image').map((i) => i.name),
    ['Doge'],
  );
  assert.equal(findMemes('typing', 'GIF', new Set(['4bd1a0'])).length, 1);
  assert.equal(findMemes('typing', 'Video').length, 0);
  assert.equal(findMemes('', 'Sound').length, Object.keys(sounds).length);
});

test('gesture labels use classifier confidence independently of handedness', () => {
  const frame = sample();
  const hand: HandTrack = {
    landmarks: Array.from({ length: 21 }, () => ({ x: 0.5, y: 0.7, z: 0 })),
    confidence: 0.51,
    handedness: 'Left',
  };
  hand.landmarks[9].y = 0.46;
  frame.hands = [hand];
  for (const [name, expected] of Object.entries({
    Thumb_Up: 'like',
    Open_Palm: 'wave',
    Victory: 'peace',
    Thumb_Down: 'down',
    ILoveYou: 'love',
    Pointing_Up: 'point',
    Closed_Fist: 'fist',
    None: null,
  })) {
    hand.gesture = { name, score: 0.86 };
    assert.equal(readCue(frame), expected);
  }
  hand.gesture = { name: 'Victory', score: 0.53 };
  assert.equal(readCue(frame), null);
  assert.equal(readCue(frame, 'peace'), 'peace');
  hand.gesture.score = 0.91;
  hand.landmarks[9].y = 0.69;
  assert.equal(readCue(frame), null);
});

test('chooses the strongest hand and rejects a conflicting partial smile', () => {
  const frame = sample({ mouthSmileLeft: 0.82, mouthSmileRight: 0.77, jawOpen: 0.51 });
  assert.equal(readCue(frame), 'smile');
  frame.hands = ['Thumb_Down', 'Open_Palm'].map((name, i) => ({
    gesture: { name, score: i === 0 ? 0.73 : 0.92 },
    landmarks: Array.from({ length: 21 }, (_, j) => ({ x: 0.3, y: j === 9 ? 0.3 : 0.6, z: 0 })),
    confidence: 0.8,
    handedness: 'Right',
  }));
  assert.equal(readCue(frame), 'wave');
  assert.equal(readCue({ ...frame, hands: frame.hands.reverse() }), 'wave');
});

test('an isolated gap does not erase a pose, but two sparse frames cannot fire', () => {
  const engine = new ReactionEngine();
  assert.equal(engine.update('smile', 0), null);
  assert.equal(engine.update('smile', 90), null);
  assert.equal(engine.update(null, 175), null);
  assert.equal(engine.update('smile', 250), 'smile');
  assert.equal(engine.update('smile', 300), null);
  assert.equal(engine.update('wave', 1400), null);
  assert.equal(engine.update('wave', 1950), null);
  assert.equal(engine.update('wave', 3100), null);
});

test('frame scores near a threshold can maintain a smile, not start one', () => {
  const engine = new ReactionEngine();
  const detect = (t: number, n: number) =>
    engine.observe({ ...sample({ mouthSmileLeft: n, mouthSmileRight: n }), timestampMs: t });
  assert.equal(detect(0, 0.47), null);
  assert.equal(detect(110, 0.55), null);
  assert.equal(detect(220, 0.47), null);
  assert.equal(detect(360, 0.53), 'smile');
});

test('ignores a single wrong label but never combines sparse samples or alternating poses', () => {
  const run = (times: number[], poses: Parameters<ReactionEngine['update']>[0][]) => {
    const detector = new ReactionEngine();
    return times.map((t, i) => detector.update(poses[i], t)).filter(Boolean);
  };
  assert.deepEqual(run([0, 110, 210, 330], ['smile', 'smile', 'wave', 'smile']), ['smile']);
  assert.deepEqual(run([0, 440, 900], ['smile', 'smile', 'smile']), []);
  assert.deepEqual(run([0, 300], ['wink', 'wink']), []);
  assert.deepEqual(run([0, 100, 200, 300, 400], ['turn', 'tilt', 'turn', 'tilt', 'turn']), []);
  assert.deepEqual(run([0, 125, 250, 375, 500], ['brow', 'brow', 'wave', 'wave', 'wave']), ['wave']);
});

test('a different held pose can interrupt a reaction without bypassing its repeat cooldown', () => {
  const detector = new ReactionEngine();
  const emitted = Array.from({ length: 14 }, (_, i) =>
    detector.update(i < 3 || i >= 8 ? 'like' : 'peace', i * 125),
  );
  assert.equal(emitted[2], 'like');
  assert.equal(emitted[6], 'peace');
  assert.ok(!emitted.slice(8, 12).some(Boolean));
  assert.equal(emitted[12], 'like');
  assert.equal(emitted.filter(Boolean).length, 3);
});

test('close conflicting hand signals wait for a winner and keep a stable pose', () => {
  const frame = sample();
  frame.hands = ['Victory', 'Thumb_Up'].map((name) => ({
    landmarks: Array.from({ length: 21 }, (_, i) => ({ x: 0.5, y: i === 9 ? 0.4 : 0.7, z: 0 })),
    confidence: 0.95, handedness: 'Right', gesture: { name, score: 0.9 },
  }));
  assert.equal(readCue(frame), null);
  assert.equal(readCue(frame, 'peace'), 'peace');
  frame.hands.reverse();
  assert.equal(readCue(frame), null);
  frame.hands[0].landmarks[0].x = NaN;
  assert.equal(readCue(frame), 'peace');
  assert.equal(readCue(sample({ mouthSmileLeft: 0.99, mouthSmileRight: 0.08 })), null);
});
