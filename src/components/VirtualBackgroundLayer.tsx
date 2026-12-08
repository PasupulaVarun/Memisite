import { useEffect, useRef, type MutableRefObject, type RefObject } from 'react';
import type { SegmentationMask } from '../../personSegmentation';
import { containRect } from '../../overlayGeometry';
import { categoryMaskToAlpha } from '../../segmentationMask';
import { getDeviceProfile } from '../../deviceProfile';
import { isSegmentationMaskFresh } from '../../segmentationRuntime';

interface Props {
  videoRef: RefObject<HTMLVideoElement | null>;
  latest: MutableRefObject<SegmentationMask | null>;
  background: 'blur' | 'studio';
}

export function VirtualBackgroundLayer({ videoRef, latest, background }: Props) {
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

    let raf = 0;
    let width = 0;
    let height = 0;
    let pixelRatio = 1;
    let lastMask: SegmentationMask | null = null;
    let maskTimestamp = -1;
    const resize = () => {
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
        const alpha = categoryMaskToAlpha(mask);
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
        const frame = containRect(width, height, video.videoWidth, video.videoHeight);
        if (!lastMask) {
          // Never leave a stale cut-out on screen: immediately restore the live
          // mirrored camera frame until a fresh segmentation mask is available.
          ctx.save();
          ctx.translate(width, 0);
          ctx.scale(-1, 1);
          ctx.drawImage(video, frame.x, frame.y, frame.width, frame.height);
          ctx.restore();
          raf = requestAnimationFrame(render);
          return;
        }
        if (background === 'studio') {
          const gradient = ctx.createLinearGradient(0, 0, width, height);
          gradient.addColorStop(0, '#21143e');
          gradient.addColorStop(1, '#6241a5');
          ctx.fillStyle = gradient;
          ctx.fillRect(0, 0, width, height);
        } else {
          ctx.save();
          ctx.filter = 'blur(16px)';
          ctx.translate(width, 0);
          ctx.scale(-1, 1);
          ctx.drawImage(video, frame.x, frame.y, frame.width, frame.height);
          ctx.restore();
        }

        personCtx.clearRect(0, 0, personCanvas.width, personCanvas.height);
        personCtx.save();
        personCtx.translate(personCanvas.width, 0);
        personCtx.scale(-1, 1);
        personCtx.drawImage(video, frame.x * pixelRatio, frame.y * pixelRatio, frame.width * pixelRatio, frame.height * pixelRatio);
        personCtx.restore();
        personCtx.save();
        personCtx.globalCompositeOperation = 'destination-in';
        personCtx.translate(personCanvas.width, 0);
        personCtx.scale(-1, 1);
        personCtx.drawImage(maskCanvas, frame.x * pixelRatio, frame.y * pixelRatio, frame.width * pixelRatio, frame.height * pixelRatio);
        personCtx.restore();
        personCtx.globalCompositeOperation = 'source-over';
        ctx.drawImage(personCanvas, 0, 0, width, height);
      }
      raf = requestAnimationFrame(render);
    };
    raf = requestAnimationFrame(render);
    return () => {
      cancelAnimationFrame(raf);
      observer.disconnect();
      ctx.clearRect(0, 0, width, height);
      personCanvas.width = personCanvas.height = 1;
      maskCanvas.width = maskCanvas.height = 1;
      canvas.width = canvas.height = 1;
    };
  }, [background, latest, videoRef]);

  return <canvas ref={canvasRef} className="virtual-background__canvas" aria-hidden="true" />;
}
