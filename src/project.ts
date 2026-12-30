import { mixes } from './mixes';
import { originals } from './originals';
export interface Layer {
  id: string;
  kind: 'text' | 'sticker';
  value: string;
  x: number;
  y: number;
  size: number;
  rotation: number;
  color: string;
  from: number;
  to: number;
}
export type Source = {
  kind: 'image' | 'video';
  title: string;
  mediaId?: string;
  file?: Blob;
  duration: number;
};
export interface Project {
  id: string;
  name: string;
  layers: Layer[];
  source: Source;
  inPoint: number;
  outPoint: number;
  fit: 'cover' | 'contain';
  updated: number;
}
export const clamp = (v: number, min: number, max: number) => Math.min(max, Math.max(min, v));
export const artwork = [...originals.filter(m => m.type === 'Image'), ...mixes];
export const clips = originals.filter((m) => m.type === 'Video' && m.loop);
export const mediaById = new Map([...originals,...mixes].map((m) => [m.id, m]));
export const kit = [
  'fire',
  'face-with-tears-of-joy',
  'skull',
  'crown',
  'sunglasses',
  'exploding-head',
  'red-heart',
  'ghost',
  'party-popper',
  'hundred-points',
  'rocket',
  'eyes',
  'glowing-star',
  'face-with-monocle',
  'clown-face',
  'cat-face',
];
export function mediaSource(id?: string): Source {
  const m = mediaById.get(id ?? '') ?? mediaById.get('campus-01')!;
  return { title: m.name, mediaId: m.id, kind: m.loop ? 'video' : 'image', duration: 0 };
}
export function layer(kind: Layer['kind'], value: string, x = 0.5, y = 0.5): Layer {
  return {
    id: crypto.randomUUID(),
    kind,
    value,
    x,
    y,
    rotation: 0,
    size: kind === 'text' ? 76 : 235,
    color: '#ffffff',
    from: 0,
    to: 1,
  };
}
export function newProject(mediaId?: string): Project {
  const source = mediaSource(mediaId);
  return {
    id: crypto.randomUUID(),
    name: source.title.slice(0,48),
    layers: mediaId
      ? []
      : [
          layer('text', 'IT WORKED ON MY LAPTOP', 0.5, 0.86),
          { ...layer('sticker', 'fire', 0.84, 0.18), rotation: 14 },
        ],
    source,
    updated: 0,
    inPoint: 0,
    outPoint: 0,
    fit: 'contain',
  };
}
export function trim(a: number, b: number, duration: number, handle: 'in' | 'out') {
  const min = Math.min(0.25, duration);
  a = clamp(a, 0, duration - min);
  b = clamp(b, min, duration);
  if (handle === 'in') a = Math.min(a, b - min);
  else b = Math.max(b, a + min);
  return { inPoint: a, outPoint: b };
}
export function moveLayer(layers: Layer[], id: string, delta: number) {
  const i = layers.findIndex((l) => l.id === id);
  if (i < 0 || i + delta < 0 || i + delta >= layers.length) return layers;
  const next = layers.slice();
  const [picked] = next.splice(i, 1);
  next.splice(i + delta, 0, picked);
  return next;
}
export const width = 1080;
export type Hit = { layer: Layer; w: number; h: number };
export function hitTest(hits: Hit[], x: number, y: number) {
  return [...hits].reverse().find(({ layer: l, w, h }) => {
    const a = (l.rotation * Math.PI) / 180,
      dx = (x - l.x) * width,
      dy = (y - l.y) * width;
    return (
      Math.abs(dx * Math.cos(a) + dy * Math.sin(a)) <= w / 2 + 14 &&
      Math.abs(dy * Math.cos(a) - dx * Math.sin(a)) <= h / 2 + 14
    );
  })?.layer;
}
export function activeAt(l: Layer, t: number) {
  return l.from <= t && t <= l.to;
}
function textLines(ctx: CanvasRenderingContext2D, value: string) {
  const rows: string[] = [];
  for (const para of value.trim().split('\n')) {
    let line = '';
    for (const word of para.split(/\s+/)) {
      const test = line ? line + ' ' + word : word;
      if (line && ctx.measureText(test).width > 990) {
        rows.push(line);
        line = word;
      } else line = test;
    }
    rows.push(line);
  }
  return rows;
}
export function paint(
  ctx: CanvasRenderingContext2D,
  p: Project,
  src: HTMLImageElement | HTMLVideoElement | OffscreenCanvas | HTMLCanvasElement,
  stickers: Map<string, HTMLImageElement>,
  time: number,
) {
  const video = p.source.kind === 'video';
  const w =
    src instanceof HTMLVideoElement
      ? src.videoWidth
      : src instanceof HTMLImageElement
        ? src.naturalWidth
        : src.width;
  const h =
    src instanceof HTMLVideoElement
      ? src.videoHeight
      : src instanceof HTMLImageElement
        ? src.naturalHeight
        : src.height;
  if (!w || !h) return [];
  const fit = width / (p.fit === 'contain' ? Math.max(w, h) : Math.min(w, h));
  ctx.fillStyle = '#0b0c0e';
  ctx.fillRect(0, 0, width, width);
  ctx.drawImage(src, (width - w * fit) / 2, (width - h * fit) / 2, w * fit, h * fit);
  const hits: Hit[] = [];
  for (const l of p.layers) {
    if (video && !activeAt(l, time / p.source.duration)) continue;
    ctx.save();
    ctx.translate(l.x * width, l.y * width);
    ctx.rotate((l.rotation * Math.PI) / 180);
    if (l.kind === 'sticker') {
      const sticker = stickers.get(l.value);
      if (sticker) ctx.drawImage(sticker, -l.size / 2, -l.size / 2, l.size, l.size);
      hits.push({ layer: l, w: l.size, h: l.size });
    } else {
      ctx.lineJoin = 'round';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.strokeStyle = '#11101c';
      ctx.fillStyle = l.color;
      ctx.font = '800 ' + l.size + 'px "Bricolage Grotesque Variable", sans-serif';
      const rows = textLines(ctx, l.value);
      const leading = Math.min(l.size * 1.08, 950 / rows.length);
      if (leading < l.size)
        ctx.font = '800 ' + leading * 0.95 + 'px "Bricolage Grotesque Variable", sans-serif';
      ctx.lineWidth = Math.min(l.size, leading) * 0.135;
      let longest = 0;
      rows.forEach((row, i) => {
        const offset = (i - (rows.length - 1) / 2) * leading;
        ctx.strokeText(row, 0, offset, 990);
        ctx.fillText(row, 0, offset, 990);
        longest = Math.max(longest, ctx.measureText(row).width);
      });
      hits.push({ layer: l, w: clamp(longest, 110, 990), h: leading * rows.length });
    }
    ctx.restore();
  }
  return hits;
}
