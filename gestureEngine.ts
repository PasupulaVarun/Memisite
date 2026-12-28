import type { HandTrack, Landmark } from './types';

export type GestureId = 'thumbs-up' | 'raised-hand';
export type GesturePhase = 'searching' | 'stabilizing' | 'detected' | 'cooldown' | 'tracking-lost';

export interface GestureConfig {
  enabled: boolean;
  confidenceThreshold: number;
  stableWindowMs: number;
  cooldownMs: number;
  releaseWindowMs: number;
}
export interface GestureMapping {
  gesture: GestureId;
  effectId: string;
  enabled: boolean;
}
export interface GestureStatus {
  gesture: GestureId;
  label: string;
  phase: GesturePhase;
  confidence: number;
  held: boolean;
}
export interface GestureEvent {
  gesture: GestureId;
  confidence: number;
  timestampMs: number;
}
export interface GestureUpdate {
  statuses: GestureStatus[];
  events: GestureEvent[];
  trackingLost: boolean;
}

export const defaultGestureConfig: GestureConfig = {
  enabled: true,
  confidenceThreshold: 0.68,
  stableWindowMs: 320,
  cooldownMs: 1200,
  releaseWindowMs: 450,
};

const labels: Record<GestureId, string> = { 'thumbs-up': 'Thumbs up', 'raised-hand': 'Raised hand' };
interface InternalState {
  candidateSince: number | null;
  lastSeenAt: number;
  lastFireAt: number;
  releaseSince: number | null;
  fired: boolean;
  confidence: number;
  phase: GesturePhase;
}

function distance(a: Landmark, b: Landmark): number {
  return Math.hypot(a.x - b.x, a.y - b.y);
}
function gestureScore(hand: HandTrack, id: GestureId): number {
  const p = hand.landmarks;
  if (p.length < 21) return 0;
  const wrist = p[0];
  const palm = distance(wrist, p[9]);
  // Ignore tiny background hands and folded arms. Use palm-relative distances
  // so a sideways fist can still register a vertical thumb.
  if (palm < 0.078) return 0;
  if (id === 'thumbs-up') {
    const thumbRaised = p[4].y < p[3].y - 0.11 * palm && p[4].y < p[5].y - 0.35 * palm;
    const folded = [8, 12, 16, 20].filter(
      (tip) =>
        distance(p[tip], wrist) < distance(p[tip - 2], wrist) * 0.97 || p[tip].y > p[tip - 2].y + 0.14 * palm,
    ).length;
    return (thumbRaised ? 0.55 : 0) + (folded / 4) * 0.45;
  }
  const extended = [
    [8, 6],
    [12, 10],
    [16, 14],
    [20, 18],
  ].filter(([tip, pip]) => {
    const reach = distance(wrist, p[tip]),
      base = distance(wrist, p[pip]);
    return reach > base * 1.16 && p[tip].y < wrist.y - 0.075;
  }).length;
  // Four upright fingers and a visible thumb are required; avoids calling a relaxed fist a wave.
  const thumbExtended = distance(wrist, p[4]) > distance(wrist, p[2]) * 1.15;
  return (extended / 4) * 0.85 + (thumbExtended ? 0.15 : 0);
}

export function scoreGesture(hand: HandTrack, id: GestureId): number {
  if (hand.gesture) {
    const target = id === 'thumbs-up' ? 'Thumb_Up' : 'Open_Palm';
    const p = hand.landmarks;
    if (p.length < 21 || distance(p[0], p[9]) < 0.05 || hand.gesture.name !== target) return 0;
    return Number.isFinite(hand.gesture.score) ? Math.min(1, Math.max(0, hand.gesture.score)) : 0;
  }
  const handedness = Math.max(0, Math.min(1, hand.confidence));
  if (handedness < 0.55) return 0;
  return Math.min(1, gestureScore(hand, id) * 0.82 + handedness * 0.18);
}

export class GestureEngine {
  private readonly states: Record<GestureId, InternalState> = {
    'thumbs-up': {
      candidateSince: null,
      lastSeenAt: -Infinity,
      lastFireAt: -Infinity,
      releaseSince: null,
      fired: false,
      confidence: 0,
      phase: 'searching',
    },
    'raised-hand': {
      candidateSince: null,
      lastSeenAt: -Infinity,
      lastFireAt: -Infinity,
      releaseSince: null,
      fired: false,
      confidence: 0,
      phase: 'searching',
    },
  };
  private lastUpdate = -Infinity;
  private lastAnyHandAt = -Infinity;

  reset(): void {
    for (const state of Object.values(this.states)) {
      state.candidateSince = null;
      state.lastSeenAt = -Infinity;
      state.lastFireAt = -Infinity;
      state.releaseSince = null;
      state.fired = false;
      state.confidence = 0;
      state.phase = 'searching';
    }
    this.lastAnyHandAt = this.lastUpdate = -Infinity;
  }

  update(hands: HandTrack[], timestampMs: number, config: GestureConfig): GestureUpdate {
    if (!config.enabled) {
      this.reset();
      return { statuses: this.snapshot(), events: [], trackingLost: false };
    }
    if (timestampMs <= this.lastUpdate) return { statuses: this.snapshot(), events: [], trackingLost: false };
    if (timestampMs - this.lastUpdate > 650) this.reset();
    this.lastUpdate = timestampMs;
    if (hands.length) this.lastAnyHandAt = timestampMs;
    const events: GestureEvent[] = [];
    const trackingLost = timestampMs - this.lastAnyHandAt > 900;

    (['thumbs-up', 'raised-hand'] as const).forEach((id) => {
      const state = this.states[id];
      let best = 0;
      for (const hand of hands) best = Math.max(best, scoreGesture(hand, id));
      const detected = best >= config.confidenceThreshold;
      state.confidence = best;
      if (detected) {
        state.lastSeenAt = timestampMs;
        state.releaseSince = null;
        if (state.candidateSince === null) state.candidateSince = timestampMs;
        if (state.fired) {
          state.phase = timestampMs - state.lastFireAt < config.cooldownMs ? 'cooldown' : 'detected';
        } else if (timestampMs - state.candidateSince >= config.stableWindowMs) {
          if (timestampMs - state.lastFireAt >= config.cooldownMs) {
            state.fired = true;
            state.lastFireAt = timestampMs;
            state.phase = 'detected';
            events.push({ gesture: id, confidence: best, timestampMs });
          } else state.phase = 'cooldown';
        } else state.phase = 'stabilizing';
      } else {
        state.candidateSince = null;
        if (state.releaseSince === null) state.releaseSince = timestampMs;
        if (timestampMs - state.releaseSince >= config.releaseWindowMs) {
          state.fired = false;
          state.phase = trackingLost ? 'tracking-lost' : 'searching';
        } else state.phase = state.fired ? 'cooldown' : 'stabilizing';
      }
    });
    return { statuses: this.snapshot(), events, trackingLost };
  }

  private snapshot(): GestureStatus[] {
    return (['thumbs-up', 'raised-hand'] as const).map((gesture) => ({
      gesture,
      label: labels[gesture],
      phase: this.states[gesture].phase,
      confidence: this.states[gesture].confidence,
      held: this.states[gesture].fired,
    }));
  }
}
