// Keep server requests below the function body limit. Large files are reduced on the device first.
const budget = 4_000_000;
export const maxSelection = 64_000_000;
const error = 'This browser could not reduce the file. Use a file smaller than 4 MB.';
export async function prepareUpload(file: File, preview: HTMLVideoElement | HTMLImageElement): Promise<Blob> {
  if (file.size <= budget) return file;
  const video = preview instanceof HTMLVideoElement;
  const width = video ? preview.videoWidth : preview.naturalWidth;
  const height = video ? preview.videoHeight : preview.naturalHeight;
  if (!width || !height) throw Error('Wait for the preview to load.');
  const still = !video && file.type !== 'image/gif';
  const factor = Math.min(1, (still ? 1280 : 640) / Math.max(width, height));
  const canvas = document.createElement('canvas');
  canvas.width = Math.max(2, Math.round((width * factor) / 2) * 2);
  canvas.height = Math.max(2, Math.round((height * factor) / 2) * 2);
  const ctx = canvas.getContext('2d');
  if (!ctx) throw Error(error);
  const paint = () => ctx.drawImage(preview, 0, 0, canvas.width, canvas.height);
  if (still) {
    paint();
    return new Promise((resolve, reject) =>
      canvas.toBlob((b) => (b && b.size <= budget ? resolve(b) : reject(Error(error))), 'image/jpeg', 0.88),
    );
  }
  if (!globalThis.MediaRecorder || !canvas.captureStream) throw Error(error);
  const mimeType = ['video/webm;codecs=vp8', 'video/mp4', 'video/webm'].find((t) =>
    MediaRecorder.isTypeSupported(t),
  );
  if (!mimeType) throw Error(error);
  const stream = canvas.captureStream(20);
  let timer = 0,
    repaint = 0;
  const originalLoop = video && preview.loop;
  try {
    const recorder = new MediaRecorder(stream, { mimeType, videoBitsPerSecond: 1300000 });
    if (video) {
      preview.loop = false;
      preview.muted = true;
      preview.currentTime = 0;
      await preview.play();
    }
    paint();
    return await new Promise<Blob>((resolve, reject) => {
      const chunks: Blob[] = [];
      const stop = () => {
        if (recorder.state !== 'inactive') recorder.stop();
      };
      recorder.ondataavailable = (e) => chunks.push(e.data);
      recorder.onerror = () => reject(Error(error));
      recorder.onstop = () => {
        const result = new Blob(chunks, { type: mimeType });
        if (!result.size || result.size > budget) reject(Error(error));
        else resolve(result);
      };
      recorder.start();
      repaint = window.setInterval(() => {
        paint();
        if (video && preview.ended) stop();
      }, 50);
      timer = window.setTimeout(stop, 8000);
    });
  } finally {
    clearTimeout(timer);
    clearInterval(repaint);
    stream.getTracks().forEach((track) => track.stop());
    if (video) {
      preview.loop = originalLoop;
      preview.pause();
    }
    canvas.width = canvas.height = 1;
  }
}
