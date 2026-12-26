import { useEffect, useRef, type MutableRefObject, type RefObject } from 'react';
import { containRect } from '../../overlayGeometry';
import type { LatestTracking } from '../../useVisionTracking';
import { captureScale } from '../../captureImage';
import { effectById, type Anchor } from '../../effectRegistry';
import { drawFrame, type FrameId } from './frames';
import { defaultCaptionSettings, type CaptionSettings } from '../../captionConfig';

interface Props {
  videoRef: RefObject<HTMLVideoElement | null>;
  latest: MutableRefObject<LatestTracking | null>;
  effectId: string | null;
  captionSettings?: CaptionSettings;
  frameId: FrameId | null;
  captionEnabled: boolean;
}
interface P {
  x: number;
  y: number;
}
interface Target extends P {
  scale: number;
  angle: number;
}
const STALE_MS = 450;

function mapped(
  points: { x: number; y: number }[],
  index: number,
  frame: ReturnType<typeof containRect>,
): P | null {
  const p = points[index];
  return p ? { x: frame.x + (1 - p.x) * frame.width, y: frame.y + p.y * frame.height } : null;
}
function targetFor(points: { x: number; y: number }[], frame: ReturnType<typeof containRect>): Target | null {
  const left = mapped(points, 234, frame),
    right = mapped(points, 454, frame);
  const top = mapped(points, 10, frame),
    bottom = mapped(points, 152, frame);
  if (!left || !right || !top || !bottom) return null;
  const dx = right.x - left.x,
    dy = right.y - left.y;
  return {
    x: (left.x + right.x) / 2,
    y: (top.y + bottom.y) / 2,
    scale: Math.max(24, Math.hypot(dx, dy)),
    angle: Math.atan2(dx < 0 ? -dy : dy, Math.abs(dx)),
  };
}
function drawSticker(ctx: CanvasRenderingContext2D, t: Target) {
  const size = t.scale * 0.34;
  ctx.save();
  ctx.translate(t.x, t.y - t.scale * 0.72);
  ctx.rotate(t.angle * 0.2);
  ctx.font = `900 ${size}px system-ui`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.lineWidth = Math.max(2, size * 0.09);
  ctx.strokeStyle = '#271447';
  ctx.shadowColor = '#0008';
  ctx.shadowBlur = size * 0.2;
  ctx.strokeText('★', 0, 0);
  ctx.fillStyle = '#ffd166';
  ctx.fillText('★', 0, 0);
  ctx.font = `800 ${size * 0.28}px system-ui`;
  ctx.fillStyle = '#fff';
  ctx.fillText('MAIN', 0, size * 0.48);
  ctx.restore();
}
function drawGlasses(
  ctx: CanvasRenderingContext2D,
  points: { x: number; y: number }[],
  frame: ReturnType<typeof containRect>,
) {
  const a = mapped(points, 33, frame),
    b = mapped(points, 133, frame),
    c = mapped(points, 362, frame),
    d = mapped(points, 263, frame);
  if (!a || !b || !c || !d) return;
  const eyeW = Math.hypot(b.x - a.x, b.y - a.y),
    radius = Math.max(8, eyeW * 0.72);
  ctx.save();
  ctx.lineWidth = Math.max(3, eyeW * 0.18);
  ctx.strokeStyle = '#171323';
  ctx.fillStyle = 'rgba(75,48,115,.82)';
  ctx.beginPath();
  ctx.ellipse(
    (a.x + b.x) / 2,
    (a.y + b.y) / 2,
    radius,
    radius * 0.72,
    Math.atan2(b.y - a.y, b.x - a.x),
    0,
    Math.PI * 2,
  );
  ctx.fill();
  ctx.stroke();
  ctx.beginPath();
  ctx.ellipse(
    (c.x + d.x) / 2,
    (c.y + d.y) / 2,
    radius,
    radius * 0.72,
    Math.atan2(c.y - d.y, c.x - d.x),
    0,
    Math.PI * 2,
  );
  ctx.fill();
  ctx.stroke();
  ctx.beginPath();
  ctx.moveTo(b.x, b.y);
  ctx.lineTo(c.x, c.y);
  ctx.stroke();
  ctx.restore();
}
function drawCaption(
  ctx: CanvasRenderingContext2D,
  target: Target,
  width: number,
  height: number,
  settings: CaptionSettings,
) {
  const text = settings.text.trim();
  if (!text) return;
  const boxWidth = Math.min(width - 24, Math.max(220, target.scale * 1.9));
  const boxHeight = Math.max(38, Math.min(58, target.scale * 0.34));
  const fontSize = Math.max(15, Math.min(30, target.scale * 0.15));
  let y = height / 2;
  if (settings.placement === 'above-face') y = target.y - target.scale * 0.82;
  if (settings.placement === 'below-face') y = target.y + target.scale * 0.82;
  if (settings.placement === 'top') y = Math.max(boxHeight / 2 + 10, 44);
  if (settings.placement === 'bottom') y = height - Math.max(boxHeight / 2 + 10, 44);
  y = Math.max(boxHeight / 2 + 8, Math.min(height - boxHeight / 2 - 8, y));
  const desiredX =
    settings.placement === 'above-face' || settings.placement === 'below-face' ? target.x : width / 2;
  const x = Math.max(boxWidth / 2 + 8, Math.min(width - boxWidth / 2 - 8, desiredX));
  ctx.save();
  ctx.translate(x, y);
  if (settings.placement === 'above-face' || settings.placement === 'below-face')
    ctx.rotate(target.angle * 0.08);
  ctx.fillStyle = 'rgba(13,11,18,.88)';
  ctx.strokeStyle = 'rgba(255,255,255,.8)';
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.roundRect(-boxWidth / 2, -boxHeight / 2, boxWidth, boxHeight, 10);
  ctx.fill();
  ctx.stroke();
  ctx.font = `900 ${fontSize}px "${settings.font}", sans-serif`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.lineJoin = 'round';
  ctx.lineWidth = Math.max(2, fontSize * 0.12);
  ctx.strokeStyle = '#17131f';
  ctx.strokeText(text, 0, 0, boxWidth - 18);
  ctx.fillStyle = settings.color;
  ctx.fillText(text, 0, 0, boxWidth - 18);
  ctx.restore();
}

function placeSticker(
  ctx: CanvasRenderingContext2D,
  icon: HTMLImageElement,
  anchor: Anchor,
  t: Target,
  points: P[],
  frame: ReturnType<typeof containRect>,
  w: number,
  h: number,
) {
  function draw(x: number, y: number, size: number, angle = t.angle) {
    const half = size / 2;
    ctx.save();
    ctx.translate(Math.max(half, Math.min(w - half, x)), Math.max(half, Math.min(h - half, y)));
    ctx.rotate(angle);
    ctx.drawImage(icon, -half, -half, size, size);
    ctx.restore();
  }
  const pin = (index: number) => mapped(points, index, frame) ?? t;
  if (anchor === 'eyes') {
    const a = pin(33),
      b = pin(263);
    draw((a.x + b.x) / 2, (a.y + b.y) / 2, Math.hypot(a.x - b.x, a.y - b.y) * 1.48);
  } else if (anchor === 'cheeks') {
    for (const i of [50, 280]) {
      const p = pin(i);
      draw(p.x, p.y, t.scale * 0.21);
    }
  } else if (anchor === 'head') {
    const top = pin(10);
    draw(
      top.x + Math.sin(t.angle) * t.scale * 0.14,
      top.y - Math.cos(t.angle) * t.scale * 0.14,
      t.scale * 0.64,
    );
  } else {
    const side = t.x > w * 0.5 ? -1 : 1;
    draw(t.x + side * t.scale * 0.66, t.y - t.scale * 0.31, t.scale * 0.45, side * 0.17);
  }
}

/** Rendering-only canvas. It consumes completed landmarks; inference remains in VisionService. */
export function CanvasEffectsLayer({
  videoRef,
  latest,
  effectId,
  frameId,
  captionEnabled,
  captionSettings = defaultCaptionSettings,
}: Props) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    const canvas = canvasRef.current,
      video = videoRef.current;
    if (!canvas || !video) return;
    const effect = effectId ? effectById.get(effectId) : undefined;
    const icon = effect?.anchor ? new Image() : null;
    if (icon && effect) icon.src = effect.preview;
    const fixed = captionSettings.placement === 'top' || captionSettings.placement === 'bottom';
    const needsFace = !!effectId || (captionEnabled && !fixed);
    canvas.dataset.ready = 'false';
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    let raf = 0,
      width = 0,
      height = 0,
      last = performance.now(),
      smooth: Target | null = null,
      smoothPoints: { x: number; y: number; z?: number }[] | null = null;
    const resize = () => {
      canvas.dataset.ready = 'false';
      const r = canvas.getBoundingClientRect(),
        dpr = Math.min(2, captureScale(r.width, r.height, video.videoWidth, video.videoHeight));
      width = r.width;
      height = r.height;
      canvas.width = Math.round(width * dpr);
      canvas.height = Math.round(height * dpr);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    };
    const observer = new ResizeObserver(resize);
    observer.observe(canvas);
    resize();
    const render = (now: number) => {
      if (!needsFace && canvas.dataset.ready === 'true') {
        raf = requestAnimationFrame(render);
        return;
      }
      const dt = Math.min(64, Math.max(0, now - last));
      last = now;
      ctx.clearRect(0, 0, width, height);
      if (frameId) drawFrame(ctx, frameId, width, height);
      let ready = !needsFace;
      const current = latest.current;
      if (
        needsFace &&
        current &&
        now - current.receivedAt < STALE_MS &&
        video.videoWidth &&
        video.videoHeight
      ) {
        const face = current.result.faces[0];
        if (face?.landmarks.length) {
          const frame = containRect(width, height, video.videoWidth, video.videoHeight),
            next = targetFor(face.landmarks, frame);
          if (next) {
            const alpha = 1 - Math.exp(-dt / 42);
            if (!smooth) smooth = next;
            else
              smooth = {
                x: smooth.x + (next.x - smooth.x) * alpha,
                y: smooth.y + (next.y - smooth.y) * alpha,
                scale: smooth.scale + (next.scale - smooth.scale) * alpha,
                angle:
                  smooth.angle +
                  Math.atan2(Math.sin(next.angle - smooth.angle), Math.cos(next.angle - smooth.angle)) *
                    alpha,
              };
            if (!smoothPoints) smoothPoints = face.landmarks.map((p) => ({ x: p.x, y: p.y, z: p.z }));
            else
              smoothPoints = face.landmarks.map((p, i) => {
                const old = smoothPoints?.[i] ?? p;
                return { x: old.x + (p.x - old.x) * alpha, y: old.y + (p.y - old.y) * alpha, z: p.z };
              });
            if (effectId === 'face-sticker') drawSticker(ctx, smooth);
            if (effectId === 'comic-glasses') drawGlasses(ctx, smoothPoints, frame);
            ready = true;
            if (icon && effect?.anchor) {
              if (icon.complete && icon.naturalWidth)
                placeSticker(ctx, icon, effect.anchor, smooth, smoothPoints, frame, width, height);
              else ready = false;
            }
            if (captionEnabled && !fixed) drawCaption(ctx, smooth, width, height, captionSettings);
          }
        } else {
          smooth = null;
          smoothPoints = null;
        }
      } else {
        smooth = null;
        smoothPoints = null;
      }
      if (captionEnabled && fixed)
        drawCaption(
          ctx,
          { x: width / 2, y: height / 2, scale: Math.min(width, height) * 0.5, angle: 0 },
          width,
          height,
          captionSettings,
        );
      const flag = String(ready && width > 0 && height > 0);
      if (canvas.dataset.ready !== flag) canvas.dataset.ready = flag;
      raf = requestAnimationFrame(render);
    };
    raf = requestAnimationFrame(render);
    return () => {
      cancelAnimationFrame(raf);
      observer.disconnect();
      ctx.clearRect(0, 0, width, height);
    };
  }, [effectId, frameId, captionEnabled, latest, videoRef, captionSettings]);
  return <canvas ref={canvasRef} className="effects__canvas" aria-hidden="true" />;
}
