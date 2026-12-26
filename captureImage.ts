import { drawReaction } from './src/captureReaction';
import { containRect } from './overlayGeometry';
import { getDeviceProfile } from './deviceProfile';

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
    context.drawImage(virtualBackground, 0, 0, virtualBackground.width, virtualBackground.height, 0, 0, width, height);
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
  if (!video.videoWidth || video.readyState < 2) {
    throw new Error('The camera frame is not ready yet. Wait for the live preview and try again.');
  }
  const bounds = stage.getBoundingClientRect();
  if (!bounds.width || !bounds.height) throw new Error('The studio preview is not visible. Return to the studio and try again.');

  const pixelRatio = Math.min(getDeviceProfile().canvasPixelRatio, Math.max(1, window.devicePixelRatio || 1));
  const canvas = document.createElement('canvas');
  canvas.width = Math.round(bounds.width * pixelRatio);
  canvas.height = Math.round(bounds.height * pixelRatio);
  const context = canvas.getContext('2d');
  if (!context) throw new Error('This browser could not create an image canvas.');

  context.scale(pixelRatio, pixelRatio);
  const virtualBackground = stage.querySelector<HTMLCanvasElement>('.virtual-background__canvas');
  drawStudioComposition(context, bounds.width, bounds.height, video, overlay, virtualBackground);
  drawReaction(context, stage, bounds);

  return new Promise<Blob>((resolve, reject) => {
    try {
      canvas.toBlob((blob) => {
        canvas.width = 1;
        canvas.height = 1;
        if (blob) resolve(blob);
        else reject(new Error('The browser could not encode the photo. Try again.'));
      }, 'image/png');
    } catch (error) {
      canvas.width = 1;
      canvas.height = 1;
      reject(error);
    }
  });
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

/**
 * Prefer the native file share sheet on mobile browsers that support file
 * sharing (notably iOS Safari and Android Chrome). Other browsers use a
 * normal download link. A dismissed share sheet is not treated as an error.
 */
export async function downloadCapture(blob: Blob, filename: string): Promise<'shared' | 'downloaded' | 'cancelled'> {
  if (typeof File !== 'undefined' && typeof navigator !== 'undefined' && typeof navigator.share === 'function') {
    const file = new File([blob], filename, { type: blob.type || 'image/png' });
    let canShareFiles = false;
    try {
      canShareFiles = typeof navigator.canShare === 'function' && navigator.canShare({ files: [file] });
    } catch {
      canShareFiles = false;
    }
    if (chooseCaptureExportMode(canShareFiles) === 'share-sheet') {
      try {
        await navigator.share({ files: [file], title: 'Memisite photo' });
        return 'shared';
      } catch (error) {
        if (error instanceof DOMException && error.name === 'AbortError') return 'cancelled';
        // A browser may expose share() but reject file sharing at runtime.
      }
    }
  }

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
