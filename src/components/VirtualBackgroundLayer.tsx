import { useEffect, useRef, type MutableRefObject, type RefObject } from 'react';
import type { SegmentationMask } from '../../personSegmentation';
import { capturePainters } from '../../captureImage';
import { containRect } from '../../overlayGeometry';
import { sceneById } from '../backgrounds';
import { categoryMaskToAlpha } from '../../segmentationMask';
import { getDeviceProfile } from '../../deviceProfile';
import { isSegmentationMaskFresh } from '../../segmentationRuntime';

interface Props {
  videoRef: RefObject<HTMLVideoElement | null>;
  latest: MutableRefObject<SegmentationMask | null>;
  background: string;
  onPhotoError: (id: string) => void;
}

export function VirtualBackgroundLayer({ videoRef, latest, background, onPhotoError }: Props) {
  const canvasRef = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    const video = videoRef.current;
    const ctx = canvas?.getContext('2d');
    if (!canvas || !video || !ctx) return;
    const personCanvas = document.createElement('canvas');
    const personCtx = personCanvas.getContext('2d');
    const maskCanvas = document.createElement('canvas');
    const maskCtx = maskCanvas.getContext('2d');
    if (!personCtx || !maskCtx) return;

    const scene = sceneById.get(background);
    const photo = scene?.photo ? new Image() : null;
    if (photo && scene?.photo) {
      photo.onerror = () => onPhotoError(background);
      photo.src = scene.photo;
    }
    let raf = 0;
    let width = 0;
    let height = 0;
    let pixelRatio = 1;
    let lastMask: SegmentationMask | null = null;
    let maskTimestamp = -1;
    const resize = () => {
      canvas.dataset.ready = 'false';
      const rect = canvas.getBoundingClientRect();
      pixelRatio = Math.min(getDeviceProfile().canvasPixelRatio, Math.max(1, window.devicePixelRatio || 1));
      width = rect.width;
      height = rect.height;
      canvas.width = Math.max(1, Math.round(width * pixelRatio));
      canvas.height = Math.max(1, Math.round(height * pixelRatio));
      personCanvas.width = canvas.width;
      personCanvas.height = canvas.height;
      ctx.setTransform(pixelRatio, 0, 0, pixelRatio, 0, 0);
    };
    const observer = new ResizeObserver(resize);
    observer.observe(canvas);
    resize();

    const paint = (
      ctx: CanvasRenderingContext2D,
      pixelRatio: number,
      personCtx: CanvasRenderingContext2D,
    ) => {
      const personCanvas = personCtx.canvas;
      const frame = containRect(width, height, video.videoWidth, video.videoHeight);
      if (photo) {
        if (photo.complete && photo.naturalWidth) {
          const scale = Math.max(width / photo.naturalWidth, height / photo.naturalHeight);
          const w = photo.naturalWidth * scale,
            h = photo.naturalHeight * scale;
          ctx.drawImage(photo, (width - w) / 2, (height - h) / 2, w, h);
        } else {
          ctx.fillStyle = '#111914';
          ctx.fillRect(0, 0, width, height);
        }
      } else if (scene?.colors) {
        const gradient = ctx.createLinearGradient(0, 0, width, height);
        const colors = scene.colors;
        colors.forEach((color, i) => gradient.addColorStop(i / (colors.length - 1), color));
        ctx.fillStyle = gradient;
        ctx.fillRect(0, 0, width, height);
      } else {
        ctx.save();
        ctx.fillStyle = '#111914';
        ctx.fillRect(0, 0, width, height);
        // Downsample then enlarge for browsers without Canvas2D filter support.
        if (typeof ctx.filter !== 'string') {
          personCtx.drawImage(video, 0, 0, 24, 18);
          ctx.translate(width, 0);
          ctx.scale(-1, 1);
          ctx.drawImage(personCanvas, 0, 0, 24, 18, frame.x, frame.y, frame.width, frame.height);
        } else {
          ctx.filter = 'blur(' + 16 * pixelRatio + 'px)';
          ctx.translate(width, 0);
          ctx.scale(-1, 1);
          ctx.drawImage(video, frame.x, frame.y, frame.width, frame.height);
        }
        ctx.restore();
      }

      personCtx.clearRect(0, 0, personCanvas.width, personCanvas.height);
      personCtx.save();
      personCtx.translate(personCanvas.width, 0);
      personCtx.scale(-1, 1);
      personCtx.drawImage(
        video,
        frame.x * pixelRatio,
        frame.y * pixelRatio,
        frame.width * pixelRatio,
        frame.height * pixelRatio,
      );
      personCtx.restore();
      personCtx.save();
      personCtx.globalCompositeOperation = 'destination-in';
      personCtx.translate(personCanvas.width, 0);
      personCtx.scale(-1, 1);
      personCtx.drawImage(
        maskCanvas,
        frame.x * pixelRatio,
        frame.y * pixelRatio,
        frame.width * pixelRatio,
        frame.height * pixelRatio,
      );
      personCtx.restore();
      personCtx.globalCompositeOperation = 'source-over';
      ctx.drawImage(personCanvas, 0, 0, width, height);
    };
    capturePainters.set(canvas, (output, ratio) => {
      if (!lastMask || !isSegmentationMaskFresh(lastMask, performance.now())) {
        throw new Error('Wait for a fresh background before taking a photo.');
      }
      const buffer = document.createElement('canvas');
      buffer.width = output.canvas.width;
      buffer.height = output.canvas.height;
      const tmp = buffer.getContext('2d');
      if (!tmp) throw new Error('Could not compose the background. Try again.');
      try {
        paint(output, ratio, tmp);
      } finally {
        buffer.width = buffer.height = 1;
      }
    });
    const render = () => {
      const now = performance.now();
      const mask = latest.current;
      if (mask && isSegmentationMaskFresh(mask, now) && mask.timestampMs !== maskTimestamp) {
        lastMask = mask;
        maskTimestamp = mask.timestampMs;
        if (maskCanvas.width !== mask.width || maskCanvas.height !== mask.height) {
          maskCanvas.width = mask.width;
          maskCanvas.height = mask.height;
        }
        const image = maskCtx.createImageData(mask.width, mask.height);
        const alpha = mask.alpha ?? categoryMaskToAlpha(mask);
        for (let i = 0; i < alpha.length; i++) {
          const offset = i * 4;
          image.data[offset] = 255;
          image.data[offset + 1] = 255;
          image.data[offset + 2] = 255;
          image.data[offset + 3] = alpha[i];
        }
        maskCtx.putImageData(image, 0, 0);
      }
      ctx.clearRect(0, 0, width, height);
      if (lastMask && !isSegmentationMaskFresh(lastMask, now)) {
        lastMask = null;
        maskTimestamp = -1;
      }
      if (video.readyState >= 2 && video.videoWidth) {
        if (!lastMask) {
          // A stale mask must never expose the room in an export.
          canvas.dataset.ready = 'false';
          ctx.fillStyle = '#111914';
          ctx.fillRect(0, 0, width, height);
          raf = requestAnimationFrame(render);
          return;
        }
        paint(ctx, pixelRatio, personCtx);
        const ready = String(!photo || (photo.complete && !!photo.naturalWidth));
        if (canvas.dataset.ready !== ready) canvas.dataset.ready = ready;
      }
      raf = requestAnimationFrame(render);
    };
    raf = requestAnimationFrame(render);
    return () => {
      capturePainters.delete(canvas);
      if (photo) photo.onerror = null;
      cancelAnimationFrame(raf);
      observer.disconnect();
      ctx.clearRect(0, 0, width, height);
      personCanvas.width = personCanvas.height = 1;
      maskCanvas.width = maskCanvas.height = 1;
      canvas.width = canvas.height = 1;
    };
  }, [background, latest, videoRef, onPhotoError]);

  return (
    <canvas
      data-scene={background}
      ref={canvasRef}
      className="virtual-background__canvas"
      aria-hidden="true"
    />
  );
}
