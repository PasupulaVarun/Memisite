import { cueIds, cues, readCue, type Cue, type FaceThresholds } from '../reactionEngine';
import type { TrackingResult } from '../types';
import { frames } from './effects/frames';
import { scenes } from './backgrounds';
import { originals } from './originals';

export type Join = 'single' | 'together' | 'then';
export interface Rule {
  id: string;
  first: Cue;
  second: Cue;
  join: Join;
  action: string;
  enabled: boolean;
}
export const ruleActions = [
  {
    name: 'Frame',
    options: [
      ...Object.entries(frames).map(([id, [name]]) => ({ id: 'frame/' + id, name })),
      { id: 'frame/off', name: 'Clear frame' },
    ],
  },
  {
    name: 'Background',
    options: [
      ...scenes.filter((s) => s.local || s.id === 'blur').map((s) => ({ id: 'scene/' + s.id, name: s.name })),
      { id: 'scene/off', name: 'Original room' },
    ],
  },
  { name: 'Meme', options: originals.map((m) => ({ id: 'meme/' + m.id, name: m.name })) },
];
const names = new Map(ruleActions.flatMap((g) => g.options.map((o) => [o.id, o.name] as const)));
const hands = new Set<Cue>(['wave', 'like', 'peace', 'fist', 'point', 'down', 'love']);
export const compatible = (a: Cue, b: Cue, join: Join) => join !== 'together' || hands.has(a) || hands.has(b);
export const titleFor = (r: Rule) =>
  cues[r.first] + (r.join === 'single' ? '' : (r.join === 'then' ? ' → ' : ' + ') + cues[r.second]);
export const actionName = (r: Rule) => names.get(r.action);
export function parseRules(raw: string | null): Rule[] {
  try {
    const arr = JSON.parse(raw ?? '[]');
    if (!Array.isArray(arr)) return [];
    const seen = new Set<string>();
    return arr
      .filter((r: Rule) => {
        if (
          !r ||
          typeof r.id !== 'string' ||
          !r.id ||
          seen.has(r.id) ||
          !cueIds.includes(r.first) ||
          !cueIds.includes(r.second) ||
          !['single', 'together', 'then'].includes(r.join) ||
          !compatible(r.first, r.second, r.join) ||
          typeof r.enabled !== 'boolean' ||
          !names.has(r.action)
        )
          return false;
        seen.add(r.id);
        return true;
      })
      .slice(0, 12);
  } catch {
    return [];
  }
}
export const rulesKey = (profile: number) => 'memisite:rules:v1:' + profile;
export function loadRules(profile: number) {
  try {
    return parseRules(localStorage.getItem(rulesKey(profile)));
  } catch {
    return [];
  }
}
export function channels(frame: TrackingResult, thresholds: FaceThresholds) {
  const list: Cue[] = [];
  const face = readCue({ ...frame, hands: [] }, null, thresholds);
  if (face) list.push(face);
  for (const hand of frame.hands.slice(0, 2)) {
    const pose = readCue({ ...frame, hands: [hand], faces: [] });
    if (pose) list.push(pose);
  }
  return list;
}
interface Evidence {
  since: number;
  count: number;
  latched: boolean;
  lost: number;
  armed: number;
  lastFire: number;
}
const empty = (): Evidence => ({
  since: 0,
  count: 0,
  latched: false,
  lost: 0,
  armed: 0,
  lastFire: -Infinity,
});
export class RuleMatcher {
  private signals = new Map<string, Evidence>();
  private last = -Infinity;
  observe(rules: Rule[], poses: Cue[], now: number) {
    if (!Number.isFinite(now) || now <= this.last) return [];
    const stale = now - this.last > 300;
    this.last = now;
    const hits: Rule[] = [];
    for (const r of rules) {
      if (!r.enabled) continue;
      let s = this.signals.get(r.id) ?? empty();
      if (stale) s = { ...empty(), lastFire: s.lastFire };
      this.signals.set(r.id, s);
      const first = poses.includes(r.first),
        second = poses.includes(r.second);
      if (s.armed && now > s.armed) {
        s.armed = 0;
        s.count = 0;
        s.latched = first;
      }
      const both =
        first && second && (r.first !== r.second || poses.filter((p) => p === r.first).length >= 2);
      const active = r.join === 'together' ? both : s.armed ? second : first;
      if (s.latched) {
        if (active) s.lost = 0;
        else if (!s.lost) s.lost = now;
        else if (now - s.lost >= 160) {
          s.latched = false;
          s.lost = 0;
        }
        continue;
      }
      if (!active) {
        s.count = 0;
        continue;
      }
      if (!s.count) s.since = now;
      s.count++;
      if (s.count < 3 || now - s.since < 210) continue;
      s.latched = true;
      s.lost = 0;
      s.count = 0;
      if (r.join === 'then' && !s.armed) {
        s.armed = now + 2000;
        // A second pose already visible together with the first must be released first.
        s.latched = second;
        continue;
      }
      s.armed = 0;
      if (now - s.lastFire < 1100) continue;
      s.lastFire = now;
      hits.push(r);
    }
    // A specific combination wins over a simultaneous single mapping for the same effect.
    return hits.sort((a, b) => Number(b.join === 'single') - Number(a.join === 'single'));
  }
}
