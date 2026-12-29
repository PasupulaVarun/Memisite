import { mediaById, type Source } from './project';

export function loadPicture(url: string) {
  const im = new Image();
  im.src = url;
  return im.decode().then(() => im);
}
export interface Resource {
  asset: HTMLImageElement | HTMLVideoElement;
  free: () => void;
  duration: number;
}
export async function loadSource(source: Source, signal: AbortSignal): Promise<Resource> {
  const m = mediaById.get(source.mediaId ?? '');
  const url = source.file ? URL.createObjectURL(source.file) : (m?.loop ?? m?.poster);
  if (!url) throw new Error('Source unavailable');
  let clip: HTMLVideoElement | undefined;
  function free() {
    if (clip) {
      clip.pause();
      clip.removeAttribute('src');
      clip.load();
    }
    if (source.file) URL.revokeObjectURL(url!);
  }
  try {
    if (source.kind === 'image') {
      const asset = await loadPicture(url);
      if (signal.aborted || !asset.naturalWidth || asset.naturalWidth * asset.naturalHeight > 40e6)
        throw new Error('Invalid image size');
      return { asset, free, duration: 0 };
    }
    const v = document.createElement('video');
    clip = v;
    v.muted = true;
    v.playsInline = true;
    v.preload = 'auto';
    await new Promise<void>((resolve, reject) => {
      const cancel = () => done(false),
        timer = setTimeout(cancel, 20000);
      function done(ok: boolean) {
        v.onloadeddata = v.onerror = null;
        clearTimeout(timer);
        signal.removeEventListener('abort', cancel);
        if (ok) resolve();
        else reject(new Error('Video unavailable'));
      }
      v.onloadeddata = () => done(true);
      v.onerror = cancel;
      signal.addEventListener('abort', cancel, { once: true });
      v.src = url;
    });
    if (!Number.isFinite(v.duration) || v.duration <= 0 || !v.videoWidth || signal.aborted)
      throw new Error('Unknown video duration');
    return { asset: v, free, duration: v.duration };
  } catch (error) {
    free();
    throw error;
  }
}
export function seek(video: HTMLVideoElement, time: number, signal: AbortSignal) {
  video.pause();
  if (signal.aborted) return Promise.reject(new Error('Cancelled'));
  if (!video.seeking && Math.abs(video.currentTime - time) < 0.001) return Promise.resolve();
  return new Promise<void>((resolve, reject) => {
    const fail = () => done(false),
      ok = () => done(true),
      timer = setTimeout(fail, 6000);
    function done(success: boolean) {
      clearTimeout(timer);
      video.removeEventListener('seeked', ok);
      signal.removeEventListener('abort', fail);
      if (success) resolve();
      else reject(new Error('Could not seek in this clip.'));
    }
    signal.addEventListener('abort', fail, { once: true });
    video.addEventListener('seeked', ok, { once: true });
    video.currentTime = time;
  });
}
export function downloadFile(blob: Blob, name: string) {
  const a = document.createElement('a'),
    url = URL.createObjectURL(blob);
  a.href = url;
  a.download = name;
  document.body.append(a);
  try {
    a.click();
  } finally {
    a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 30000);
  }
}
