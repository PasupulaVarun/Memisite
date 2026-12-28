import { drawReaction } from './src/captureReaction';
import { containRect } from './overlayGeometry';
// Use camera detail for the exported still even on narrow screens. Keep
// temporary surfaces bounded and leave the preview's inference budget alone.
export function captureScale(width: number, height: number, sourceWidth: number, sourceHeight: number) {
  const target = Math.max(1, sourceWidth / width, sourceHeight / height);
  return Math.min(target, 3, 1920 / Math.max(width, height), Math.sqrt(2_000_000 / (width * height)));
}

type ScenePainter = (ctx: CanvasRenderingContext2D, ratio: number) => void;
export const capturePainters = new WeakMap<HTMLCanvasElement, ScenePainter>();

export interface StudioCaptureSource {
  video: HTMLVideoElement;
  overlay: HTMLCanvasElement | null;
  stage: HTMLElement;
}

export function drawStudioComposition(
  context: CanvasRenderingContext2D,
  width: number,
  height: number,
  video: HTMLVideoElement,
  overlay: HTMLCanvasElement | null,
  virtualBackground: HTMLCanvasElement | null = null,
): void {
  context.fillStyle = '#000';
  context.fillRect(0, 0, width, height);

  const frame = containRect(width, height, video.videoWidth, video.videoHeight);
  if (virtualBackground && virtualBackground.width > 0 && virtualBackground.height > 0) {
    const paint = capturePainters.get(virtualBackground);
    if (paint) paint(context, context.getTransform().a);
    else
      context.drawImage(
        virtualBackground,
        0,
        0,
        virtualBackground.width,
        virtualBackground.height,
        0,
        0,
        width,
        height,
      );
  } else {
    context.save();
    // Match the mirrored selfie preview while retaining the video's full frame.
    context.translate(width, 0);
    context.scale(-1, 1);
    context.drawImage(video, frame.x, frame.y, frame.width, frame.height);
    context.restore();
  }

  // The effects canvas already contains the exact sticker/caption/filter pixels
  // shown in the studio. Scale its backing store to the exported stage size.
  if (overlay && overlay.width > 0 && overlay.height > 0) {
    context.drawImage(overlay, 0, 0, overlay.width, overlay.height, 0, 0, width, height);
  }
}

export async function createStudioCapture(source: StudioCaptureSource): Promise<Blob> {
  const { video, overlay, stage } = source;
  if (!video.videoWidth || !video.videoHeight || video.readyState < 2) {
    throw new Error('The camera frame is not ready yet. Wait for the live preview and try again.');
  }
  if (overlay && (overlay.dataset.ready !== 'true' || !overlay.width || !overlay.height)) {
    throw new Error('Effect not ready. Keep your face in view or remove the sticker or caption.');
  }
  const bounds = video.getBoundingClientRect();
  if (!bounds.width || !bounds.height)
    throw new Error('The studio preview is not visible. Return to the studio and try again.');

  const virtualBackground = stage.dataset.scene
    ? stage.querySelector<HTMLCanvasElement>('.virtual-background__canvas')
    : null;
  if (
    stage.dataset.scene &&
    (!virtualBackground ||
      !virtualBackground.width || !virtualBackground.height ||
      virtualBackground.dataset.ready !== 'true' ||
      virtualBackground.dataset.scene !== stage.dataset.scene ||
      !capturePainters.has(virtualBackground))
  ) {
    throw new Error('Wait for the background or remove it before capturing.');
  }
  const pixelRatio = captureScale(bounds.width, bounds.height, video.videoWidth, video.videoHeight);
  const canvas = document.createElement('canvas');
  try {
    canvas.width = Math.round(bounds.width * pixelRatio);
    canvas.height = Math.round(bounds.height * pixelRatio);
    const context = canvas.getContext('2d');
    if (!context) throw new Error('This browser could not create an image canvas.');
    context.scale(pixelRatio, pixelRatio);
    drawStudioComposition(context, bounds.width, bounds.height, video, overlay, virtualBackground);
    drawReaction(context, stage, bounds);

    return await new Promise<Blob>((resolve, reject) => {
      canvas.toBlob((blob) => {
        if (blob) resolve(blob);
        else reject(new Error('The browser could not encode the photo. Try again.'));
      }, 'image/png');
    });
  } finally {
    canvas.width = canvas.height = 1;
  }
}

export function createCaptureFilename(date = new Date()): string {
  const pad = (value: number) => String(value).padStart(2, '0');
  const stamp = [
    date.getFullYear(),
    pad(date.getMonth() + 1),
    pad(date.getDate()),
    '-',
    pad(date.getHours()),
    pad(date.getMinutes()),
    pad(date.getSeconds()),
  ].join('');
  return `memisite-capture-${stamp}.png`;
}

export type CaptureExportMode = 'share-sheet' | 'download-link';

export function chooseCaptureExportMode(canShareFiles: boolean): CaptureExportMode {
  return canShareFiles ? 'share-sheet' : 'download-link';
}

export function canShareCapture(blob: Blob, filename: string) {
  try {
    return (
      typeof File !== 'undefined' &&
      typeof navigator !== 'undefined' &&
      typeof navigator.share === 'function' &&
      typeof navigator.canShare === 'function' &&
      navigator.canShare({ files: [new File([blob], filename, { type: 'image/png' })] })
    );
  } catch {
    return false;
  }
}

export async function shareCapture(blob: Blob, filename: string) {
  if (chooseCaptureExportMode(canShareCapture(blob, filename)) !== 'share-sheet')
    throw new Error('Sharing unavailable');
  try {
    await navigator.share({
      files: [new File([blob], filename, { type: 'image/png' })],
      title: 'Memisite photo',
    });
    return 'shared';
  } catch (error) {
    if (error instanceof DOMException && error.name === 'AbortError') return 'cancelled';
    throw error;
  }
}

// Save is always a direct PNG link, including on phones that support native sharing.
export async function downloadCapture(blob: Blob, filename: string) {
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement('a');
  anchor.href = url;
  anchor.download = filename;
  anchor.rel = 'noopener';
  anchor.style.display = 'none';
  document.body.appendChild(anchor);
  try {
    anchor.click();
    return 'downloaded';
  } finally {
    anchor.remove();
    // Keep the object URL alive long enough for slower mobile download managers.
    window.setTimeout(() => URL.revokeObjectURL(url), 30_000);
  }
}
