import { mkdir, readFile, writeFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';

const base = new URL('../public/media/', import.meta.url);
const out = new URL('mix/', base);
const packs = JSON.parse(await readFile(new URL('../src/mixes.json', import.meta.url), 'utf8'));
const cache = new Map();
const colors = ['#ceff54','#ffaccc','#ffc63d','#81ece1','#b6acff','#ff8052','#8fdfff'];
const escape = value => value.replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;');
const weight = value => [...value].reduce((n,c) => n + (/[WM]/.test(c) ? 1.02 : /[ ,.!I'"]/.test(c) ? .34 : .74),0);

function lettering(copy, y, ink) {
  const title = copy.toUpperCase();
  const words = title.split(' ');
  let lines = [title];
  if (weight(title)>12) {
    let best = Infinity;
    for (let i=1; i<words.length; i++) {
      const parts = [words.slice(0,i).join(' '), words.slice(i).join(' ')];
      const width = Math.max(...parts.map(weight));
      if (width < best) { best = width; lines = parts; }
    }
  }
  const size = Math.min(lines.length===1 ? 64 : 49, Math.floor(645 / Math.max(...lines.map(weight))));
  return lines.map((line,i) => {
    const baseline = y + (i - (lines.length-1)/2) * size + .35*size;
    return `<text x="360" y="${baseline}" font-size="${size}" fill="${ink}" stroke="${ink}" stroke-width="1.15">${escape(line)}</text>`;
  }).join('');
}

export function poster(top, bottom, jpeg, seed) {
  const accent = colors[seed%colors.length];
  const dark = '#151421';
  const reverse = seed%2===0;
  const art = `data:image/jpeg;base64,${jpeg}`;
  const burst = Array.from({length:28},(_,i)=>`<path d="M360 360L290 -150H345Z" transform="rotate(${i * 360/28} 360 360)"/>`).join('');
  const pattern = seed%3===0 ? burst :
    seed%3===1 ? '<rect width="720" height="720" fill="url(#dots)"/>' :
    '<rect width="720" height="720" fill="url(#stripes)"/>';
  return `<svg xmlns="http://www.w3.org/2000/svg" xmlns:xlink="http://www.w3.org/1999/xlink" width="720" height="720" viewBox="0 0 720 720">
  <defs>
    <clipPath id="art"><rect x="129" y="129" width="462" height="462" rx="32"/></clipPath>
    <pattern id="dots" width="24" height="24" patternUnits="userSpaceOnUse"><circle cx="12" cy="12" r="6"/></pattern>
    <pattern id="stripes" width="44" height="44" patternUnits="userSpaceOnUse" patternTransform="rotate(38)"><rect width="15" height="44"/></pattern>
    <path id="star" d="M0 -46 Q5 -5 38 0 Q5 5 0 46 Q-5 5 -38 0 Q-5 -5 0 -46Z" fill="#fffdf5" stroke="${dark}" stroke-width="5"/>
  </defs>
  <rect width="720" height="720" fill="${accent}"/>
  <g fill="${dark}" opacity=".14">${pattern}</g>
  <rect y="${reverse?0:600}" width="720" height="120" fill="${dark}"/>
  <rect y="${reverse?600:0}" width="720" height="120" fill="${accent}"/>
  <rect x="132" y="133" width="472" height="472" rx="38" fill="${dark}"/>
  <rect x="123" y="123" width="474" height="474" rx="38" fill="#fffdf5" stroke="${dark}" stroke-width="6"/>
  <image x="129" y="129" width="462" height="462" clip-path="url(#art)" preserveAspectRatio="xMidYMid slice" xlink:href="${art}"/>
  <use xlink:href="#star" transform="translate(108 213) rotate(-12)"/>
  <use xlink:href="#star" transform="translate(611 507) rotate(16)"/>
  <use xlink:href="#star" transform="translate(656 460) scale(.53)"/>
  <g fill="none" stroke="${dark}" stroke-width="10" stroke-linecap="round">
    <path d="M611 259l42 -17m-40 50l63 -2m-64 33l37 13M99 411l-41 -14m42 46l-60 4m60 29l-30 18"/>
  </g>
  <g font-family="Arial, Helvetica, sans-serif" font-weight="900" text-anchor="middle" letter-spacing="-1">
    ${lettering(top,59,reverse?'#fffdf5':dark)}
    ${lettering(bottom,659,reverse?dark:'#fffdf5')}
  </g></svg>`;
}

async function build() {
  const { default: sharp } = await import('sharp');
  await mkdir(out,{recursive:true});
  const seen = new Set();
  const captions = new Set();
  for (const [k,pack] of packs.entries()) {
    if (!/^[a-z]+$/.test(pack.key) || pack.setups.length!==6 || pack.replies.length!==6) throw Error(pack.key);
    for (const id of pack.art) {
      if (!/^(animals|clay|campus)-\d\d$/.test(id)) throw Error(id);
      if (!cache.has(id)) {
        // Embed a JPEG for viewers that do not decode nested WebP in SVG.
        const raw = await readFile(new URL(id.replace('-','/')+'.webp',base));
        const jpeg = await sharp(raw).resize(420,420,{fit:'cover'}).jpeg({quality:78,mozjpeg:true}).toBuffer();
        cache.set(id,jpeg.toString('base64'));
      }
    }
    for (const [i,top] of pack.setups.entries()) {
      for (const [j,bottom] of pack.replies.entries()) {
        const id = 'mix-'+pack.key+'-'+i+j;
        const pair = top+'\n'+bottom;
        if (seen.has(id) || captions.has(pair)) throw Error('Duplicate mix '+id);
        seen.add(id);
        captions.add(pair);
        const data = cache.get(pack.art[(i+j)%pack.art.length]);
        await writeFile(new URL(id+'.svg',out), poster(top,bottom,data,k*11+i*7+j*5));
      }
    }
  }
  console.log('Prepared', seen.size, 'meme variants using', cache.size, 'original images');
}

if (process.argv[1] === fileURLToPath(import.meta.url)) await build();
