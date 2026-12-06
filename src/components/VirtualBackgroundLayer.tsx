import { useEffect, useRef, type MutableRefObject, type RefObject } from 'react';
import type { SegmentationMask } from '../../personSegmentation';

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
    const resize = () => {
      const rect = canvas.getBoundingClientRect();
      pixelRatio = Math.min(1.5, Math.max(1, window.devicePixelRatio || 1));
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
      const mask = latest.current;
      if (mask) lastMask = mask;
      ctx.clearRect(0, 0, width, height);
      if (video.readyState >= 2 && video.videoWidth && lastMask) {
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
          ctx.drawImage(video, 0, 0, width, height);
          ctx.restore();
        }

        maskCanvas.width = lastMask.width;
        maskCanvas.height = lastMask.height;
        const image = maskCtx.createImageData(lastMask.width, lastMask.height);
        for (let i = 0; i < lastMask.data.length; i++) {
          const alpha = lastMask.data[i] > 0 ? 255 : 0;
          const offset = i * 4;
          image.data[offset] = 255;
          image.data[offset + 1] = 255;
          image.data[offset + 2] = 255;
          image.data[offset + 3] = alpha;
        }
        maskCtx.putImageData(image, 0, 0);

        personCtx.clearRect(0, 0, personCanvas.width, personCanvas.height);
        personCtx.save();
        personCtx.translate(personCanvas.width, 0);
        personCtx.scale(-1, 1);
        personCtx.drawImage(video, 0, 0, personCanvas.width, personCanvas.height);
        personCtx.restore();
        personCtx.globalCompositeOperation = 'destination-in';
        personCtx.drawImage(maskCanvas, 0, 0, personCanvas.width, personCanvas.height);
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
