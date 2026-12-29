import {
  BlobSource,
  BufferTarget,
  canEncodeVideo,
  CanvasSink,
  CanvasSource,
  Input,
  MP4,
  QTFF,
  WEBM,
  Mp4OutputFormat,
  Output,
  WebMOutputFormat,
} from 'mediabunny';
import { paint, width, type Project } from './project';
import { seek } from './labMedia';
const config = { width, height: width, bitrate: 4500000 };
export async function formats() {
  const checks = await Promise.all(
    ['vp8', 'avc'].map((codec) => canEncodeVideo(codec as 'vp8' | 'avc', config).catch(() => false)),
  );
  return ['WebM', 'MP4'].filter((_, i) => checks[i]);
}
// Decode each selected timestamp once. Even if the CPU is slow, encoder timestamps
// advance on the clip clock, never on wall time or a screen capture callback.
export async function encode(
  p: Project,
  video: HTMLVideoElement,
  images: Map<string, HTMLImageElement>,
  format: string,
  signal: AbortSignal,
  progress: (n: number) => void,
) {
  const mp4 = format === 'MP4';
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = width;
  const ctx = canvas.getContext('2d')!;
  const target = new BufferTarget();
  const output = new Output({ format: mp4 ? new Mp4OutputFormat() : new WebMOutputFormat(), target });
  const track = new CanvasSource(canvas, { codec: mp4 ? 'avc' : 'vp8', bitrate: config.bitrate });
  output.addVideoTrack(track);
  const length = p.outPoint - p.inPoint;
  const count = Math.max(1, Math.round(length * 24)),
    step = length / count;
  const ticks = Array.from({ length: count }, (_, i) => p.inPoint + i * step);
  const original = video.currentTime;
  let blob = p.source.file;
  if (!blob) {
    const response = await fetch(video.currentSrc, { signal });
    if (!response.ok) throw new Error('Clip unavailable');
    blob = await response.blob();
  }
  const input = new Input({ source: new BlobSource(blob), formats: [MP4, WEBM, QTFF] });
  let decoded: ReturnType<CanvasSink['canvasesAtTimestamps']> | undefined;
  try {
    const inputTrack = await input.getPrimaryVideoTrack().catch(() => null);
    if (inputTrack && (await inputTrack.canDecode())) {
      decoded = new CanvasSink(inputTrack, {
        width,
        height: width,
        fit: p.fit,
        poolSize: 2,
      }).canvasesAtTimestamps(ticks);
    }
    signal.throwIfAborted();
    await output.start();
    for (let i = 0; i < count; i++) {
      signal.throwIfAborted();
      const t = ticks[i];
      let frame: HTMLCanvasElement | OffscreenCanvas | undefined;
      if (decoded) {
        try {
          const next = await decoded.next();
          if (!next.done) frame = next.value?.canvas;
        } catch {
          decoded = undefined;
        }
      }
      if (!frame) await seek(video, t, signal);
      signal.throwIfAborted();
      paint(ctx, p, frame ?? video, images, t);
      await track.add(i * step, step);
      if (i % 4 === 0 || i === count - 1) progress(Math.round((100 * (i + 1)) / count));
    }
    track.close();
    await output.finalize();
    if (!target.buffer?.byteLength) throw new Error('Video unavailable');
    return new Blob([target.buffer], { type: mp4 ? 'video/mp4' : 'video/webm' });
  } finally {
    if (decoded) await decoded.return().catch(() => {});
    input.dispose();
    if (output.state === 'started') await output.cancel().catch(() => {});
    if (video.readyState && video.currentTime !== original) video.currentTime = original;
  }
}
