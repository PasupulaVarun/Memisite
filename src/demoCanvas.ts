import { captionColors, defaultCaptionSettings, type CaptionSettings } from '../captionConfig';
import { cueIds, type Cue } from '../reactionEngine';
import { originals } from './originals';

export const demoArt = originals.filter((m) => m.poster.endsWith('.webp'));
export const firstArt = demoArt.find((item) => item.id === 'animals-01')!;
export const demoCaption: CaptionSettings = {
  ...defaultCaptionSettings,
  text: 'WHEN THE EXAM HAS A SECOND PAGE',
  placement: 'bottom',
};
export const demoKey = 'memisite:demo:v1';

export function readDraft(raw: string | null) {
  if (!raw || raw.length > 1024) return null;
  try {
    const { id, text, placement, color, trigger } = JSON.parse(raw);
    const item = demoArt.find((m) => m.id === id);
    if (
      !item ||
      typeof text !== 'string' ||
      text.length > 80 ||
      !captionColors.some((c) => c.value === color) ||
      !['top', 'bottom'].includes(placement)
    )
      return null;
    return {
      item,
      caption: { ...demoCaption, text, placement, color },
      ...(cueIds.includes(trigger) ? { trigger: trigger as Cue } : {}),
    };
  } catch {
    return null;
  }
}

// Use one canvas for the live preview and the downloaded PNG.
export function wrapCaption(text: string, fits: (line: string) => boolean) {
  const lines: string[] = [];
  let line = '';
  for (const word of text.trim().split(/\s+/)) {
    if (line && !fits(line + ' ' + word)) {
      lines.push(line);
      line = '';
    }
    if (line) line += ' ';
    for (const ch of word) {
      if (line && !fits(line + ch)) {
        lines.push(line);
        line = '';
      }
      line += ch;
    }
  }
  if (line) lines.push(line);
  return lines;
}

export function drawDemo(ctx: CanvasRenderingContext2D, image: HTMLImageElement, caption: CaptionSettings) {
  const side = ctx.canvas.width;
  const width = image.naturalWidth,
    height = image.naturalHeight;
  const crop = Math.min(width, height);
  ctx.drawImage(image, (width - crop) / 2, (height - crop) / 2, crop, crop, 0, 0, side, side);
  if (!caption.text.trim()) return;
  const top = caption.placement === 'top';
  let size = 96,
    lines: string[];
  do {
    ctx.font = '800 ' + size + 'px "Bricolage Grotesque Variable", sans-serif';
    lines = wrapCaption(caption.text, (line) => ctx.measureText(line).width <= side - 96);
    if (lines.length * size <= side * 0.29 || size <= 38) break;
    size -= 2;
  } while (true);
  const step = size * 1.05;
  const start = top ? 46 + size / 2 : side - 46 - size / 2 - (lines.length - 1) * step;
  const fade = (lines.length + 1.6) * step;
  const shade = ctx.createLinearGradient(0, top ? 0 : side, 0, top ? fade : side - fade);
  shade.addColorStop(0, '#060606d0');
  shade.addColorStop(1, '#06060600');
  ctx.fillStyle = shade;
  ctx.fillRect(0, 0, side, side);
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.lineJoin = 'round';
  ctx.lineWidth = size * 0.105;
  ctx.strokeStyle = '#080808';
  ctx.fillStyle = caption.color;
  lines.forEach((line, i) => {
    ctx.strokeText(line, side / 2, start + i * step, side - 80);
    ctx.fillText(line, side / 2, start + i * step, side - 80);
  });
}
