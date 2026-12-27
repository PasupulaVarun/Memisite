import type { Rect } from '../../overlayGeometry';

export interface Point { x: number; y: number }
export interface Target extends Point { scale: number; angle: number }

// Only these anchors are used for head, cheeks, frames, and captions.
// Smoothing every point in the face mesh created hundreds of objects per paint.
const anchors = [1, 10, 33, 50, 133, 152, 234, 263, 280, 362, 454];

export function mapped(points: Point[], index: number, frame: Rect): Point | null {
  const p = points[index];
  if (!p || !Number.isFinite(p.x) || !Number.isFinite(p.y)) return null;
  return { x: frame.x + (1 - p.x) * frame.width, y: frame.y + p.y * frame.height };
}

export function targetFor(points: Point[], frame: Rect): Target | null {
  const left = mapped(points, 234, frame), right = mapped(points, 454, frame);
  const top = mapped(points, 10, frame), bottom = mapped(points, 152, frame);
  if (!left || !right || !top || !bottom) return null;
  const span = Math.hypot(right.x - left.x, right.y - left.y);
  if (span < 6 || Math.hypot(bottom.x - top.x, bottom.y - top.y) < 6) return null;
  const a = mapped(points, 33, frame) ?? left, b = mapped(points, 263, frame) ?? right;
  const dx = b.x - a.x, dy = b.y - a.y;
  return {
    x: (left.x + right.x) / 2,
    y: (top.y + bottom.y) / 2,
    scale: Math.max(24, span),
    angle: Math.atan2(dx < 0 ? -dy : dy, Math.abs(dx)),
  };
}

// Dampen jitter while stationary, but catch up quickly during deliberate motion.
export function followFace(filtered: Point[], raw: Point[], frame: Rect, dt: number): Target | null {
  const target = targetFor(raw, frame);
  if (!target) return null;
  const old = targetFor(filtered, frame);
  const distance = old ? Math.hypot(old.x - target.x, old.y - target.y) / target.scale : 1;
  const alpha = distance > 0.35 ? 1 : 1 - Math.exp(-dt / (48 - 35 * Math.min(1, distance * 5)));
  for (const index of anchors) {
    const p = raw[index];
    if (!p || !Number.isFinite(p.x) || !Number.isFinite(p.y)) {
      delete filtered[index];
      continue;
    }
    const point = filtered[index] ??= { x: p.x, y: p.y };
    point.x += (p.x - point.x) * alpha;
    point.y += (p.y - point.y) * alpha;
  }
  return targetFor(filtered, frame);
}

// Don't flip the sticker from one cheek to the other at every center crossing.
export function stickerSide(center: number, width: number, previous: -1 | 1): -1 | 1 {
  if (center < width * 0.4) return 1;
  if (center > width * 0.6) return -1;
  return previous;
}
