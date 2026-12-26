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
