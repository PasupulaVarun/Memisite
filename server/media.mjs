import { execFile } from 'node:child_process';
import { promisify } from 'node:util';
import { mkdtemp, readFile, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { path as binary } from '@seankit/ffmpeg';
import sharp from 'sharp';

export const maxUpload = 4_000_000;
export const videoAvailable = !!binary;
const run = promisify(execFile);

export function identify(b) {
  if (!Buffer.isBuffer(b) || b.length < 16 || b.length > maxUpload) return null;
  if (b.toString('ascii', 0, 3) === 'GIF' && ['87a', '89a'].includes(b.toString('ascii', 3, 6))) return 'gif';
  if (b.readUInt32BE(0) === 0x1a45dfa3) return 'webm';
  if (b.toString('ascii', 4, 8) === 'ftyp') {
    const brand = b.toString('ascii', 8, 12);
    if (['avif', 'avis', 'mif1'].includes(brand)) return 'image';
    if (/^(?:iso.|mp4.|qt  |M4V |avc1|3gp.|MSNV)/.test(brand)) return 'mp4';
  }
  if (
    (b.toString('ascii', 0, 4) === 'RIFF' && b.toString('ascii', 8, 12) === 'WEBP') ||
    b.readUInt32BE(0) === 0x89504e47 ||
    b.readUInt16BE(0) === 0xffd8
  )
    return 'image';
  return null;
}

// Only decoded and re-encoded media is served. Keep originals out of persistent storage.
export async function normalize(bytes) {
  const format = identify(bytes);
  if (!format) throw new Error('Unsupported media');
  if (format === 'image') {
    const image = sharp(bytes, { failOn: 'error', limitInputPixels: 25_000_000 });
    const info = await image.metadata();
    if (!['jpeg', 'png', 'webp', 'heif'].includes(info.format)) throw new Error('Unsupported image');
    const poster = await image
      .rotate()
      .resize(960, 960, { fit: 'inside', withoutEnlargement: true })
      .flatten({ background: '#202325' })
      .jpeg({ quality: 88 })
      .toBuffer();
    return { type: 'Image', poster };
  }
  if (!binary) throw new Error('Video processing unavailable');
  const folder = await mkdtemp(join(tmpdir(), 'memisite-'));
  try {
    const input = join(folder, 'input');
    const output = join(folder, 'loop.mp4');
    const thumb = join(folder, 'poster.jpg');
    await writeFile(input, bytes, { mode: 0o600 });
    const demuxer = { webm: 'matroska', mp4: 'mov', gif: 'gif' }[format];
    const filter = 'fps=20,scale=640:640:force_original_aspect_ratio=decrease:force_divisible_by=2,setsar=1';
    const video = ['-map', '0:v:0', '-map_metadata', '-1', '-map_chapters', '-1', '-an', '-sn', '-dn'];
    // Force a single local container, no playlist/network input or inherited secrets.
    await run(
      binary,
      [
        '-nostdin',
        '-loglevel',
        'error',
        '-max_alloc',
        '67108864',
        '-filter_threads',
        '1',
        '-threads',
        '2',
        '-protocol_whitelist',
        'file',
        '-max_pixels',
        '16777216',
        '-f',
        demuxer,
        '-i',
        input,
        ...video,
        '-t',
        '8',
        '-vf',
        filter,
        '-pix_fmt',
        'yuv420p',
        '-c:v',
        'libx264',
        '-preset',
        'veryfast',
        '-threads',
        '2',
        '-crf',
        '23',
        '-maxrate',
        '1500k',
        '-bufsize',
        '1500k',
        '-movflags',
        '+faststart',
        output,
        ...video,
        '-vf',
        filter.split(',').slice(1).join(','),
        '-frames:v',
        '1',
        '-q:v',
        '3',
        thumb,
      ],
      { timeout: 16000, killSignal: 'SIGKILL', env: { LANG: 'C' }, maxBuffer: 65536 },
    );
    const [poster, loop] = await Promise.all([readFile(thumb), readFile(output)]);
    if (loop.length < 800 || loop.length > 2_500_000 || !poster.length) throw new Error('Invalid clip');
    return { type: format === 'gif' ? 'GIF' : 'Video', poster, loop };
  } finally {
    await rm(folder, { force: true, recursive: true });
  }
}
