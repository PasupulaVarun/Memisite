import { useCallback, useEffect, useRef, useState, type RefObject } from 'react';
import { createPersonSegmenter, type SegmentationMask } from './personSegmentation';
import { getDeviceProfile } from './deviceProfile';
import { hasNewVideoFrame, SEGMENTATION_INITIAL_MASK_TIMEOUT_MS, SEGMENTATION_MASK_MAX_AGE_MS } from './segmentationRuntime';

export type SegmentationStatus = 'idle' | 'loading' | 'ready' | 'fallback' | 'error';

export function usePersonSegmentation(enabled: boolean, videoRef: RefObject<HTMLVideoElement | null>) {
  const [status, setStatus] = useState<SegmentationStatus>('idle');
  const [error, setError] = useState<string | null>(null);
  const latest = useRef<SegmentationMask | null>(null);
  const active = useRef<Awaited<ReturnType<typeof createPersonSegmenter>> | null>(null);
  const captureMask = useCallback((still: HTMLCanvasElement) =>
    active.current?.segment(still, performance.now()) ?? null, []);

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
    let lastVideoTime = -1;
    let lastMaskAt = -Infinity;
    const startedAt = performance.now();
    setStatus('loading');
    setError(null);

    createPersonSegmenter().then((instance) => {
      if (cancelled) {
        instance.close();
        return;
      }
      segmenter = instance;
      active.current = instance;
      const tick = (now: number) => {
        if (cancelled) return;
        const hasFreshFrame = !document.hidden && video.readyState >= 2 && hasNewVideoFrame(video.currentTime, lastVideoTime);
        const targetInterval = 1000 / getDeviceProfile().segmentationFps;
        if (hasFreshFrame && now - lastRun >= targetInterval) {
          lastVideoTime = video.currentTime;
          lastRun = now;
          try {
            const nextMask = segmenter?.segment(video, now) ?? null;
            if (nextMask) {
              latest.current = nextMask;
              lastMaskAt = now;
              setStatus('ready');
            }
          } catch {
            active.current = null;
            setError('Person segmentation stopped unexpectedly. The original camera background is still available.');
            setStatus('error');
            segmenter?.close();
            segmenter = null;
            latest.current = null;
            return;
          }
        }

        const maskAge = now - lastMaskAt;
        const hasNeverProducedMask = lastMaskAt === -Infinity;
        if ((hasNeverProducedMask && now - startedAt > SEGMENTATION_INITIAL_MASK_TIMEOUT_MS) ||
            (!hasNeverProducedMask && maskAge > SEGMENTATION_MASK_MAX_AGE_MS)) {
          latest.current = null;
          setStatus((current) => current === 'ready' || current === 'loading' ? 'fallback' : current);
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
      active.current = null;
      cancelAnimationFrame(raf);
      segmenter?.close();
      segmenter = null;
      latest.current = null;
    };
  }, [enabled, videoRef]);

  return { status, error, latest, captureMask };
}
