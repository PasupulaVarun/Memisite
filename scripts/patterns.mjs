// Deterministic vector backgrounds. The thumbnail, preview and capture all
// use the same self-contained file, including on browsers without CSS filters.
const repeat = (n, render) => Array.from({ length: n }, (_, i) => render(i)).join('');
const path = (d, style = '') => `<path d="${d}" ${style}/>`;
const circle = (x, y, r) => `<circle cx="${x}" cy="${y}" r="${r}"/>`;
const drawings = {
  radial: () => repeat(35, i => path('M800 450L742 -600H836Z', `transform="rotate(${i * 360/35} 800 450)"`)),
  'retro-grid': () => '<circle cx="800" cy="490" r="300" fill="#ff917a"/><rect y="580" width="1600" height="320" fill="#190830"/>' +
    repeat(25, i => path(`M800 540L${i*280-2560} 900M0 ${580+i*i*.65}h1600`, 'stroke="currentColor" stroke-width="3"')),
  nightfall: () => circle(1250,184,87) + repeat(28, i => {
    const y = 340 + (i*137)%336;
    return `<rect x="${i*58}" y="${y}" width="59" height="600" fill="#11112a"/>` +
      repeat(20, j => (i+j*3)%5<2 ? path(`M${i*58+12+j%2*21} ${y+22+Math.floor(j/2)*43}h10v17h-10Z`) : '');
  }),
  checks: () => repeat(104, i => path(`M${i%13*128} ${Math.floor(i/13)*128}h128v128h-128Z`, `opacity="${(i+Math.floor(i/13)*2)%2*.55}"`)),
  halftone: () => repeat(960, i => circle(i%40*41, Math.floor(i/40)*41, 3+Math.floor(i/40)*.63)),
  terrain: () => circle(400,227,104) + repeat(5, i => path('M0 0'+repeat(12, j =>
    `L${j*155} ${((j*83+i*131)%190)-100}`)+'v800H0Z',`transform="translate(0 ${390+i*115})" opacity="${.25+i*.15}"`)),
  tiles: () => repeat(170, i => path(`M${i%17*100} ${Math.floor(i/17)*100}h100l-100 100Z`, `opacity="${(i*53)%10/10}"`)),
  galaxy: () => repeat(270, i => circle(i*127%1600, i*i*31%907, 1+i%5)) +
    path('M50 204L285 350L358 105L499 152L540 31 M1100 800L1330 560L1540 700L1490 380L1220 450', 'fill="none" stroke="currentColor" stroke-width="4"'),
  wave: () => repeat(20, i => path(`M-10 ${i*56-50} q200 -140 400 0 t400 0 t400 0 t440 0`, 'fill="none" stroke="currentColor" stroke-width="23"')),
  chalk: () => repeat(41, i => path(`M${i*40} 0v900M0 ${i*40}h1600`, `stroke="currentColor" stroke-width="${i%5===0?3:1}" opacity=".5"`)),
  vinyl: () => repeat(20, i => `<circle cx="800" cy="450" r="${55+i*48}" fill="none" stroke="currentColor" stroke-width="${i+3}"/>`),
  rain: () => repeat(310, i => path(`M${i*137%1700} ${i*i*71%1031-120}l-38 108`, `stroke="currentColor" stroke-width="${i%5+1}" opacity="${(3+i%6)/10}"`)),
  'neon-tunnel': () => repeat(18, i => `<rect x="-${i*69}" y="-${i*43}" width="${i*138}" height="${i*86}" rx="48" transform="translate(800 450) rotate(${i*4})" fill="none" stroke="currentColor" stroke-width="${i*1.2}"/>`),
  festival: () => repeat(15, i => `<g transform="translate(${i*361%1650} ${i*137%920}) rotate(${i*39%90-42})">
    <path d="M0 0q70 90 0 160t0 180" fill="none" stroke="#fff" stroke-width="3"/>
    <path d="M0 -60L60 0L0 90L-60 0Z" fill="${['#ff3970','#f8ae0b','#009b75'][i%3]}"/><path d="M0 -60L60 0H-60Z"/></g>`),
};

export function patternSvg(id, [, a, b, ink]) {
  return `<svg xmlns="http://www.w3.org/2000/svg" width="1600" height="900" viewBox="0 0 1600 900">
    <defs><linearGradient id="sky" x2="0" y2="1"><stop stop-color="${a}"/><stop offset="1" stop-color="${b}"/></linearGradient></defs>
    <rect width="1600" height="900" fill="url(#sky)"/>
    <g fill="${ink}" color="${ink}" opacity=".75">${drawings[id]()}</g>
  </svg>`;
}
