import { useEffect, useRef, useState, type MutableRefObject } from 'react';
import {
  defaultGestureConfig,
  GestureEngine,
  type GestureConfig,
  type GestureEvent,
  type GestureStatus,
} from '../../gestureEngine';
import type { LatestTracking } from '../../useVisionTracking';

interface Options {
  enabled: boolean;
  latest: MutableRefObject<LatestTracking | null>;
  config?: Partial<GestureConfig>;
  onTrigger: (event: GestureEvent) => void;
}
export function useGestureEngine({ enabled, latest, config, onTrigger }: Options) {
  const engineRef = useRef<GestureEngine | null>(null);
  if (!engineRef.current) engineRef.current = new GestureEngine();
  const callbackRef = useRef(onTrigger);
  callbackRef.current = onTrigger;
  const configRef = useRef<GestureConfig>({ ...defaultGestureConfig, ...config, enabled });
  configRef.current = { ...defaultGestureConfig, ...config, enabled };
  const [statuses, setStatuses] = useState<GestureStatus[]>([]);
  const [trackingLost, setTrackingLost] = useState(false);

  useEffect(() => {
    const engine = engineRef.current!;
    engine.reset();
    setTrackingLost(false);
    if (!enabled) {
      setStatuses([]);
      return;
    }
    let raf = 0,
      lastTimestamp = -1,
      lastUiUpdate = 0,
      lastResultAt = 0;
    const tick = (now: number) => {
      const current = latest.current;
      if (current && current.result.timestampMs !== lastTimestamp) {
        lastTimestamp = current.result.timestampMs;
        lastResultAt = now;
        const update = engine.update(current.result.hands, current.result.timestampMs, configRef.current);
        for (const event of update.events) callbackRef.current(event);
        if (now - lastUiUpdate > 120) {
          setStatuses(update.statuses);
          setTrackingLost(update.trackingLost);
          lastUiUpdate = now;
        }
      } else if ((!lastResultAt || now - lastResultAt > 1000) && now - lastUiUpdate > 200) {
        setTrackingLost(true);
        setStatuses((old) => old.map((s) => ({ ...s, phase: 'tracking-lost', held: false })));
        lastUiUpdate = now;
      }
      raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => {
      cancelAnimationFrame(raf);
      engine.reset();
    };
  }, [enabled, latest]);
  return { statuses, trackingLost };
}
