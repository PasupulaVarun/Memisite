import { useEffect, useRef, useState, type RefObject } from 'react';
import { createPersonSegmenter, type SegmentationMask } from './personSegmentation';
import { getDeviceProfile } from './deviceProfile';

export type SegmentationStatus = 'idle' | 'loading' | 'ready' | 'error';

export function usePersonSegmentation(enabled: boolean, videoRef: RefObject<HTMLVideoElement | null>) {
  const [status, setStatus] = useState<SegmentationStatus>('idle');
  const [error, setError] = useState<string | null>(null);
  const latest = useRef<SegmentationMask | null>(null);

  useEffect(() => {
    latest.current = null;
    if (!enabled) {
      setStatus('idle');
      setError(null);
      return;
    }
    const video = videoRef.current;
    if (!video) return;
    let cancelled = false;
    let raf = 0;
    let segmenter: Awaited<ReturnType<typeof createPersonSegmenter>> | null = null;
    let lastRun = -Infinity;
    const fps = getDeviceProfile().segmentationFps;
    setStatus('loading');
    setError(null);

    createPersonSegmenter().then((instance) => {
      if (cancelled) {
        instance.close();
        return;
      }
      segmenter = instance;
      const tick = (now: number) => {
        if (cancelled) return;
        if (!document.hidden && video.readyState >= 2 && now - lastRun >= 1000 / fps) {
          lastRun = now;
          try {
            latest.current = segmenter?.segment(video, now) ?? null;
            if (latest.current) setStatus('ready');
          } catch {
            setError('Person segmentation stopped unexpectedly. The original camera background is still available.');
            setStatus('error');
            segmenter?.close();
            segmenter = null;
            latest.current = null;
            return;
          }
        }
        raf = requestAnimationFrame(tick);
      };
      raf = requestAnimationFrame(tick);
    }).catch(() => {
      if (cancelled) return;
      setError('This browser could not load the person segmentation model. The original camera background is unchanged.');
      setStatus('error');
    });

    return () => {
      cancelled = true;
      cancelAnimationFrame(raf);
      segmenter?.close();
      segmenter = null;
      latest.current = null;
    };
  }, [enabled, videoRef]);

  return { status, error, latest };
}
