import { useEffect, useRef, type RefObject, type MutableRefObject } from 'react';
import { containRect } from '../../overlayGeometry';
import { drawTracking } from '../../drawTracking';
import type { LatestTracking } from '../../useVisionTracking';
import { getDeviceProfile } from '../../deviceProfile';

interface Props {
  videoRef: RefObject<HTMLVideoElement | null>;
  latest: MutableRefObject<LatestTracking | null>;
}

/** Rendering-only layer: reads the latest result and paints it, never runs inference. */
export function DebugOverlay({ videoRef, latest }: Props) {
  const canvasRef = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    const video = videoRef.current;
    if (!canvas || !video) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    let frameId = 0;
    let width = 0;
    let height = 0;
    const resize = () => {
      const rect = canvas.getBoundingClientRect();
      const dpr = Math.min(getDeviceProfile().canvasPixelRatio, Math.max(1, window.devicePixelRatio || 1));
      width = rect.width;
      height = rect.height;
      canvas.width = Math.round(width * dpr);
      canvas.height = Math.round(height * dpr);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    };

    const observer = new ResizeObserver(resize);
    observer.observe(canvas);
    resize();

    const render = () => {
      ctx.clearRect(0, 0, width, height);
      const current = latest.current;
      if (current && performance.now() - current.receivedAt < 500 && video.videoWidth > 0 && video.videoHeight > 0) {
        drawTracking(ctx, current.result, containRect(width, height, video.videoWidth, video.videoHeight));
      }
      frameId = requestAnimationFrame(render);
    };
    frameId = requestAnimationFrame(render);

    return () => {
      cancelAnimationFrame(frameId);
      observer.disconnect();
      ctx.clearRect(0, 0, width, height);
    };
  }, [latest, videoRef]);

  return <canvas ref={canvasRef} className="stage__overlay" aria-hidden="true" />;
}
