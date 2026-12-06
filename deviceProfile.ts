export interface DeviceProfile {
  maxFps: number;
  maxInferenceDimension: number;
  canvasPixelRatio: number;
  segmentationFps: number;
}

interface DeviceHints {
  deviceMemory?: number;
  hardwareConcurrency?: number;
  width?: number;
  userAgent?: string;
}

export function getDeviceProfile(hints: DeviceHints = {}): DeviceProfile {
  const memory = hints.deviceMemory ?? (typeof navigator !== 'undefined' ? (navigator as Navigator & { deviceMemory?: number }).deviceMemory : undefined) ?? 4;
  const cores = hints.hardwareConcurrency ?? (typeof navigator !== 'undefined' ? navigator.hardwareConcurrency : undefined) ?? 4;
  const width = hints.width ?? (typeof window !== 'undefined' ? window.innerWidth : 1024);
  const constrained = memory <= 4 || cores <= 4 || width <= 600;
  const veryConstrained = memory <= 2 || cores <= 2;
  return {
    maxFps: veryConstrained ? 8 : constrained ? 12 : 18,
    maxInferenceDimension: veryConstrained ? 384 : constrained ? 512 : 720,
    canvasPixelRatio: constrained ? 1 : 1.5,
    segmentationFps: veryConstrained ? 4 : constrained ? 6 : 8,
  };
}
