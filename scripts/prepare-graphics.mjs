import { patternSvg } from './patterns.mjs';
import { readFile, mkdir, writeFile } from 'node:fs/promises';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');
// Extract only the selected Noto SVGs. Never ship the full icon collection to the browser.
const readJson = async (path) => JSON.parse(await readFile(resolve(root, path), 'utf8'));
const { icons, width, height } = await readJson('node_modules/@iconify-json/noto/icons.json');
const stickers = await readJson('src/stickers.json');
const stickerDir = resolve(root, 'public/stickers');
await mkdir(stickerDir, { recursive: true });
for (const key of Object.values(stickers).flatMap(Object.keys)) {
  const icon = icons[key];
  if (!icon) throw new Error('Unknown Noto sticker: ' + key);
  const w = icon.width ?? width,
    h = icon.height ?? height;
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${h}" viewBox="0 0 ${w} ${h}">${icon.body}</svg>`;
  await writeFile(resolve(stickerDir, key + '.svg'), svg);
}

// Draw searchable, self-contained posters at install time. No runtime font,
// emoji, or third-party image requests are needed for these reaction cards.
const cards = await readJson('src/punchlines.json');
const cardDir = resolve(root, 'public/media/cards');
await mkdir(cardDir, { recursive: true });
const palettes = [
  ['#f94b27', '#ffb627'], ['#4430b7', '#ab90fe'], ['#007a76', '#3df3cb'],
  ['#da2373', '#ff95b1'], ['#005bc8', '#01e2fc'], ['#39552b', '#c6ff49'],
  ['#211e31', '#826991'], ['#b84519', '#ffd960'],
];

function backdrop(kind, color) {
  switch (kind) {
    case 0:
      return Array.from({ length: 22 }, (_, i) =>
        `<path d="M240 214L223 -162H276Z" transform="rotate(${i * 360 / 22} 240 214)"/>`).join('');
    case 1:
      return '<pattern id="dots" width="19" height="19" patternUnits="userSpaceOnUse"><circle cx="9" cy="9" r="5"/></pattern><rect width="480" height="420" fill="url(#dots)"/>';
    case 2:
      return Array.from({length: 9}, (_,i) =>
        `<circle cx="240" cy="210" r="${16 + i*38}" fill="none" stroke="${color}" stroke-width="15"/>`).join('');
    case 3:
      return '<pattern id="check" width="96" height="96" patternUnits="userSpaceOnUse" patternTransform="rotate(-18)"><path d="M0 0h48v48H0zM48 48h48v48H48z"/></pattern><rect width="480" height="420" fill="url(#check)"/>';
    case 4:
      return '<pattern id="zig" width="90" height="54" patternUnits="userSpaceOnUse"><path d="M0 28L45 4 90 28V48L45 24 0 48Z"/></pattern><rect width="480" height="420" fill="url(#zig)"/>';
    default:
      return '<pattern id="stripe" width="42" height="20" patternUnits="userSpaceOnUse" patternTransform="rotate(34)"><rect width="16" height="20"/></pattern><rect width="480" height="420" fill="url(#stripe)"/>';
  }
}

function line(text, y, size, color) {
  const safe = text.replaceAll('&', '&amp;').replaceAll('<', '&lt;');
  // Some SVG renderers ignore textLength. Reserve room for wide capitals
  // in the fallback font so the longest punchlines stay inside the card.
  const length = Math.min(436, text.length * size * 0.67);
  const ems = Array.from(text).reduce((sum, c) =>
    sum + (' I.!'.includes(c) ? 0.34 : 'WMOQG'.includes(c) ? 0.88 : 0.71), 0);
  size = Math.min(size, Math.floor(434 / ems));
  return `<text x="240" y="${y}" text-anchor="middle" fill="${color}" stroke="#151025" stroke-width="10" paint-order="stroke" stroke-linejoin="round" font-family="Arial,sans-serif" font-size="${size}" font-weight="900" textLength="${length}" lengthAdjust="spacingAndGlyphs">${safe}</text>`;
}

for (const [i, [id, , , , key, top, bottom]] of cards.entries()) {
  const icon = icons[key];
  if (!icon || !/^[a-z0-9-]+$/.test(id)) throw new Error('Invalid reaction: ' + id);
  const [dark, light] = palettes[i % palettes.length];
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="480" height="420" viewBox="0 0 480 420">
    <defs><radialGradient id="wash" r="75%"><stop stop-color="${light}"/><stop offset="1" stop-color="${dark}"/></radialGradient></defs>
    <rect width="480" height="420" fill="url(#wash)"/>
    <g fill="${light}" opacity=".42">${backdrop(i%6, light)}</g>
    <ellipse cx="240" cy="314" rx="101" ry="10" fill="#140730" opacity=".33"/>
    <g id="subject" transform="translate(240 209)"><svg x="-110" y="-110" width="220" height="220" viewBox="0 0 ${icon.width ?? width} ${icon.height ?? height}">${icon.body}</svg></g>
    ${line(top, 84, 48, '#fff')}
    ${line(bottom, 378, 56, i % 2 ? '#fff17b' : '#fff')}
  </svg>`;
  await writeFile(resolve(cardDir, id + '.svg'), svg);
}

const glasses = await readJson('src/eyewear.json');
for (const [key, [, rim, a, b, path]] of Object.entries(glasses)) {
  const lens = `<path d="${path}" fill="url(#lens)" fill-opacity=".91" stroke="${rim}" stroke-width="8" stroke-linejoin="round"/>
    <path d="M32 56l11 -12m2 18 9 -10" stroke="white" stroke-width="6" opacity=".8"/>`;
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="256" height="256" viewBox="0 0 256 256">
    <defs><linearGradient id="lens" x2="0" y2="1"><stop stop-color="${a}"/><stop offset="1" stop-color="${b}"/></linearGradient></defs>
    <g transform="translate(0 70)">
      <path d="M87 62 Q128 32 169 62" stroke="${rim}" stroke-width="11" fill="none"/>
      ${lens}<g transform="translate(256 0) scale(-1 1)">${lens}</g>
    </g>
  </svg>`;
  await writeFile(resolve(stickerDir, 'shades-' + key + '.svg'), svg);
}

const patterns = await readJson('src/patterns.json');
const patternDir = resolve(root, 'public/media/patterns');
await mkdir(patternDir, { recursive: true });
for (const [id, entry] of Object.entries(patterns)) {
  await writeFile(resolve(patternDir, id + '.svg'), patternSvg(id, entry));
}
