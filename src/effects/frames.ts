export const frames = {
  sunset: ['Sunset', '#ff762670', '#ff307328'],
  glacier: ['Glacier', '#07f8ff38', '#3830e060'],
  lime: ['Acid wash', '#baff3760', '#0cd08320'],
  orchid: ['Orchid', '#ae39f041', '#fc4fc06b'],
  eclipse: ['Vignette', '#555', '#121215'],
  film: ['Film strip', '#fff', '#161616'],
  postcard: ['Postcard', '#fff', '#dfd2b5'],
  burst: ['Speed lines', '#fff', '#686868'],
  scan: ['VHS', '#4771b1', '#111'],
  neon: ['Neon', '#04fffe', '#fe52dd'],
  comic: ['Halftone', '#e29519', '#3d301a'],
  focus: ['Viewfinder', '#c6ff49', '#202826'],
  amber: ['Honey glow', '#ffa60052', '#ff703119'],
  lavender: ['Lavender', '#727eff52', '#f5caff35'],
  ocean: ['Deep ocean', '#0abfaf48', '#08208861'],
  coffee: ['Mocha', '#57291963', '#d08d5229'],
  blush: ['Rose tint', '#fb485352', '#ffbad032'],
  twilight: ['Blue hour', '#03063a78', '#d7404828'],
  cinema: ['Cinema', '#171718', '#000000'],
  portrait: ['Gallery', '#fff9e5', '#e1af64'],
  checker: ['Finish line', '#f6f6f6', '#18181a'],
  hazard: ['Caution', '#ffcf00', '#141001'],
  ticket: ['Admit one', '#ff7d69', '#fff3c8'],
  arcade: ['8-bit', '#92ffff', '#ff76ea'],
  leak: ['Light leak', '#ff5b16', '#ffbd2f'],
  prism: ['Prism', '#56edff', '#ff61aa'],
  fog: ['Morning mist', '#ffffff', '#c4e8ff'],
  noir: ['Spotlight', '#241535', '#050616'],
  glitter: ['Twinkle', '#ffffec', '#ffde47'],
  petals: ['Petals', '#fff0ef', '#ff85b6'],
  flakes: ['Snow', '#ffffff', '#b0dcff'],
  confetti: ['Celebration', '#4effb0', '#ed65fa'],
  bubbles: ['Bubbles', '#d5ffff', '#74cdff'],
  showers: ['Rain', '#e0f7ff', '#81c4ff'],
  marquee: ['Marquee', '#ffda71', '#ff9725'],
  scribble: ['Doodle', '#fff4c1', '#ffffff'],
} as const;

export type FrameId = keyof typeof frames;
export const frameIds = Object.keys(frames) as FrameId[];

export function drawFrame(ctx: CanvasRenderingContext2D, id: FrameId, w: number, h: number) {
  if (!w || !h) return;
  const edge = Math.min(w, h);
  const [, a, b] = frames[id];
  const g = ctx.createLinearGradient(0, 0, w, h);
  g.addColorStop(0, a);
  g.addColorStop(1, b);
  ctx.save();
  switch (id) {
    case 'cinema':
      ctx.fillStyle = b;
      ctx.fillRect(0, 0, w, h * 0.095);
      ctx.fillRect(0, h * 0.905, w, h * 0.095);
      break;
    case 'portrait':
    case 'ticket':
    case 'marquee':
    case 'scribble':
    case 'arcade':
    case 'checker':
    case 'hazard': {
      const u = Math.max(2, edge * 0.018);
      if (id === 'portrait' || id === 'ticket') {
        ctx.strokeStyle = a;
        ctx.lineWidth = 4 * u;
        ctx.strokeRect(0, 0, w, h);
        ctx.lineWidth = u * 0.34;
        ctx.strokeStyle = b;
        if (id === 'ticket') ctx.setLineDash([u, u]);
        ctx.strokeRect(2.6 * u, 2.6 * u, w - 5.2 * u, h - 5.2 * u);
        break;
      }
      // Draw each side in its own coordinates. Keep the trim width the
      // same in both orientations and distribute the pattern end to end.
      for (let side = 0; side < 4; side++) {
        const length = side % 2 ? h : w;
        const steps = Math.ceil(length / (id === 'marquee' ? u * 3 : u));
        const step = length / steps;
        ctx.save();
        ctx.translate(side === 1 || side === 2 ? w : 0, side >= 2 ? h : 0);
        ctx.rotate(side * Math.PI / 2);
        ctx.fillStyle = b;
        if (id !== 'scribble' && id !== 'arcade') ctx.fillRect(0, 0, length, u * 2);
        for (let i = 0; i < steps; i++) {
          const x = i * step;
          ctx.fillStyle = a;
          if (id === 'checker') ctx.fillRect(x, (i % 2) * u, step + 0.4, u);
          if (id === 'hazard' && i % 4 < 2) {
            ctx.save();
            ctx.transform(1, 0, -0.7, 1, x, 0);
            ctx.fillRect(0, 0, step + 0.4, u * 2);
            ctx.restore();
          }
          if (id === 'marquee') {
            ctx.fillStyle = '#fff8d7';
            ctx.shadowColor = a;
            ctx.shadowBlur = u;
            ctx.beginPath();
            ctx.arc(x + step / 2, u, u * 0.66, 0, Math.PI * 2);
            ctx.fill();
          }
          if (id === 'arcade') {
            ctx.fillStyle = (i + side) % 3 ? a : b;
            ctx.fillRect(x, 0, step, u * (1 + ((i * 13) % 7) % 4));
          }
          if (id === 'scribble') {
            ctx.strokeStyle = i % 3 ? a : b;
            ctx.lineWidth = 2;
            ctx.beginPath();
            ctx.moveTo(x, u * (0.7 + Math.sin(i) * 0.4));
            ctx.lineTo(x + step * 2, u * (2.1 + Math.cos(i * 3) * 0.6));
            ctx.stroke();
          }
        }
        ctx.restore();
      }
      break;
    }
    case 'prism':
    case 'leak':
    case 'noir':
    case 'fog': {
      const light = id === 'noir'
        ? ctx.createRadialGradient(w * 0.5, h * 0.35, 0, w * 0.5, h * 0.35, edge * 0.76)
        : id === 'leak'
          ? ctx.createRadialGradient(0, h * 0.8, 0, 0, h * 0.8, edge * 0.72)
          : ctx.createLinearGradient(0, h, id === 'prism' ? w : 0, 0);
      const stops = {
        leak: [b + 'cb', a + '76', a + '18', a + '00'],
        prism: [a + '11', a + '70', '#c38eff39', '#ff878700', b + '59', '#fff39576', '#fff00000'],
        noir: [a + '00', a + '0b', b + '91', b + 'dc'],
        fog: [a + 'd9', b + '58', a + '18', a + '06'],
      }[id];
      stops.forEach((color, i) => light.addColorStop(i / (stops.length - 1), color));
      ctx.fillStyle = light;
      ctx.fillRect(0, 0, w, h);
      break;
    }
    case 'glitter':
    case 'confetti':
    case 'petals':
    case 'flakes':
    case 'bubbles':
    case 'showers': {
      // Stable positions prevent flicker and make a still match the preview.
      for (let i = 0; i < 110; i++) {
        const x = (i * 0.618034) % 1, y = (i * 0.414214) % 1;
        if (Math.hypot(x - 0.5, y - 0.5) < 0.34) continue;
        const r = edge * (0.006 + (i % 7) * 0.002);
        ctx.save();
        ctx.translate(w * x, h * y);
        ctx.rotate(id === 'showers' ? 0.32 : i * 2.4);
        ctx.fillStyle = i % 2 ? a : b;
        ctx.globalAlpha = 0.55 + 0.1 * (i % 5);
        ctx.beginPath();
        if (id === 'glitter') {
          for (let j = 0; j < 4; j++) {
            ctx.lineTo(r * 1.6, 0);
            ctx.lineTo(r * 0.23, r * 0.23);
            ctx.rotate(Math.PI / 2);
          }
        } else if (id === 'petals') ctx.ellipse(0, 0, r * 0.68, r * 1.46, 0, 0, Math.PI * 2);
        else if (id === 'flakes') ctx.arc(0, 0, r * 0.59, 0, Math.PI * 2);
        else if (id === 'bubbles') {
          ctx.arc(0, 0, r * 2.7, 0, Math.PI * 2);
          ctx.strokeStyle = a;
          ctx.lineWidth = 1.4;
          ctx.stroke();
          ctx.globalAlpha = 0.14;
        } else if (id === 'showers') ctx.rect(0, 0, Math.max(1, r * 0.2), r * 5);
        else {
          ctx.fillStyle = [a, b, '#ffdf23', '#ff525c', '#27caff'][i % 5];
          ctx.rect(0, 0, r, r * 2.1);
        }
        ctx.fill();
        ctx.restore();
      }
      break;
    }
    case 'eclipse': {
      const vignette = ctx.createRadialGradient(
        w / 2,
        h / 2,
        edge * 0.28,
        w / 2,
        h / 2,
        Math.hypot(w, h) / 2,
      );
      vignette.addColorStop(0, '#0000');
      vignette.addColorStop(1, '#000e');
      ctx.fillStyle = vignette;
      ctx.fillRect(0, 0, w, h);
      break;
    }
    case 'film':
      ctx.fillStyle = '#111';
      for (const y of [0, h - edge * 0.066]) {
        ctx.fillRect(0, y, w, edge * 0.066);
        for (let x = edge * 0.015; x < w; x += edge * 0.067)
          ctx.clearRect(x, y + edge * 0.018, edge * 0.035, edge * 0.03);
      }
      break;
    case 'postcard':
      ctx.strokeStyle = g;
      ctx.lineWidth = edge * 0.07;
      ctx.strokeRect(0, 0, w, h);
      ctx.fillStyle = '#fff9ed';
      ctx.fillRect(0, h - edge * 0.1, w, edge * 0.1);
      break;
    case 'burst':
      ctx.translate(w / 2, h / 2);
      ctx.fillStyle = '#ffffffab';
      for (let i = 0; i < 76; i++) {
        const r = (Math.PI * 2 * i) / 76,
          c = Math.cos(r),
          s = Math.sin(r);
        const len = Math.min(w / Math.abs(c), h / Math.abs(s)) / 2;
        ctx.save();
        ctx.rotate(r);
        ctx.beginPath();
        ctx.moveTo(len * (0.52 + 0.35 * Math.abs(Math.sin(i * 151))), 0);
        ctx.lineTo(len + 12, edge * 0.013);
        ctx.lineTo(len + 12, -edge * 0.013);
        ctx.fill();
        ctx.restore();
      }
      break;
    case 'scan':
      ctx.fillStyle = '#3360bd28';
      ctx.fillRect(0, 0, w, h);
      ctx.fillStyle = '#0e001f49';
      for (let y = 0; y < h; y += 4) ctx.fillRect(0, y, w, 1.4);
      break;
    case 'neon':
      ctx.lineWidth = edge * 0.012;
      ctx.strokeStyle = g;
      ctx.shadowBlur = 13;
      ctx.shadowColor = a;
      ctx.beginPath();
      ctx.roundRect(10, 10, w - 20, h - 20, 18);
      ctx.stroke();
      break;
    case 'comic':
      ctx.fillStyle = '#13060785';
      ctx.beginPath();
      for (let y = 0; y < h; y += 10)
        for (let x = 0; x < w; x += 10) {
          const d = Math.hypot(x / w - 0.5, y / h - 0.5);
          if (d < 0.39) continue;
          ctx.moveTo(x, y);
          ctx.arc(x, y, (d - 0.39) * 13, 0, Math.PI * 2);
        }
      ctx.fill();
      break;
    case 'focus':
      ctx.lineWidth = 3;
      ctx.strokeStyle = a;
      for (const x of [-1, 1])
        for (const y of [-1, 1]) {
          ctx.save();
          ctx.translate(w / 2, h / 2);
          ctx.scale(x, y);
          ctx.translate(-w * 0.45, -h * 0.43);
          ctx.beginPath();
          ctx.moveTo(0, edge * 0.09);
          ctx.lineTo(0, 0);
          ctx.lineTo(edge * 0.09, 0);
          ctx.stroke();
          ctx.restore();
        }
      break;
    default:
      ctx.fillStyle = g;
      ctx.fillRect(0, 0, w, h);
  }
  ctx.restore();
}
