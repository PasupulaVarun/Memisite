import { getDeviceProfile } from './deviceProfile';

export type QaStatus = 'not-tested' | 'pass' | 'fail';

export interface QaCheck {
  id: string;
  title: string;
  steps: string;
}

export const qaChecks: QaCheck[] = [
  { id: 'permission', title: 'Camera permission and retry', steps: 'Allow access, deny access, then allow it in browser settings and retry.' },
  { id: 'camera-cycle', title: 'Camera start, stop and restart', steps: 'Start the camera, stop it, confirm the camera indicator turns off, then start again.' },
  { id: 'tracking', title: 'Face and hand tracking', steps: 'Check tracking at different distances, angles and ordinary room lighting.' },
  { id: 'gestures', title: 'Gesture triggers and cooldown', steps: 'Try both configured gestures and confirm holding one pose does not repeatedly trigger.' },
  { id: 'effects', title: 'Effect selection and reset', steps: 'Apply an effect, switch to another, reset it and confirm the live preview follows.' },
  { id: 'capture', title: 'Composited photo capture', steps: 'Capture with an effect, caption and background enabled; confirm all visible layers appear.' },
  { id: 'download', title: 'Photo download or share', steps: 'Download or share the capture and open the saved PNG to verify it.' },
  { id: 'responsive', title: 'Rotation and viewport resizing', steps: 'Rotate the phone and resize the browser; confirm controls and preview remain usable.' },
  { id: 'low-light', title: 'Low-light recovery', steps: 'Check that tracking loss is communicated clearly and recovers when lighting improves.' },
  { id: 'exit', title: 'Camera cleanup on exit', steps: 'Leave the Studio or close the page and confirm the camera indicator turns off.' },
];

export interface DeviceCheckEnvironment {
  secureContext: boolean;
  cameraApi: boolean;
  canvasExport: boolean;
  webAssembly: boolean;
  width: number;
  height: number;
  pixelRatio: number;
  memoryGb?: number;
  cores?: number;
  userAgent: string;
}

export interface DeviceCapabilityReport {
  checkedAt: string;
  browser: string;
  secureContext: boolean;
  cameraApi: boolean;
  canvasExport: boolean;
  webAssembly: boolean;
  viewport: { width: number; height: number; pixelRatio: number };
  performanceProfile: 'constrained' | 'standard';
  performanceNote: string;
}

export function detectBrowser(userAgent: string): string {
  if (/Edg\//i.test(userAgent)) return 'Microsoft Edge';
  if (/Firefox\//i.test(userAgent)) return 'Firefox';
  if (/Chrome\//i.test(userAgent)) return 'Chrome';
  if (/Safari\//i.test(userAgent)) return 'Safari';
  return 'Unknown browser';
}

export function createDeviceCapabilityReport(environment: DeviceCheckEnvironment, checkedAt = new Date()): DeviceCapabilityReport {
  const profile = getDeviceProfile({
    deviceMemory: environment.memoryGb,
    hardwareConcurrency: environment.cores,
    width: environment.width,
  });
  const constrained = profile.maxFps <= 12;
  return {
    checkedAt: checkedAt.toISOString(),
    browser: detectBrowser(environment.userAgent),
    secureContext: environment.secureContext,
    cameraApi: environment.cameraApi,
    canvasExport: environment.canvasExport,
    webAssembly: environment.webAssembly,
    viewport: {
      width: environment.width,
      height: environment.height,
      pixelRatio: environment.pixelRatio,
    },
    performanceProfile: constrained ? 'constrained' : 'standard',
    performanceNote: constrained
      ? 'Memisite selected a reduced processing profile for this device or viewport.'
      : 'Memisite selected its standard processing profile.',
  };
}

export function readQaStatuses(raw: string | null): Record<string, QaStatus> {
  if (!raw) return {};
  try {
    const value: unknown = JSON.parse(raw);
    if (!value || typeof value !== 'object' || Array.isArray(value)) return {};
    const valid: Record<string, QaStatus> = {};
    for (const check of qaChecks) {
      const status = (value as Record<string, unknown>)[check.id];
      if (status === 'pass' || status === 'fail' || status === 'not-tested') valid[check.id] = status;
    }
    return valid;
  } catch {
    return {};
  }
}

export function getDeviceCheckEnvironment(): DeviceCheckEnvironment {
  const canvas = document.createElement('canvas');
  return {
    secureContext: window.isSecureContext,
    cameraApi: Boolean(navigator.mediaDevices && typeof navigator.mediaDevices.getUserMedia === 'function'),
    canvasExport: typeof canvas.toBlob === 'function',
    webAssembly: typeof WebAssembly !== 'undefined',
    width: window.innerWidth,
    height: window.innerHeight,
    pixelRatio: window.devicePixelRatio || 1,
    memoryGb: (navigator as Navigator & { deviceMemory?: number }).deviceMemory,
    cores: navigator.hardwareConcurrency,
    userAgent: navigator.userAgent,
  };
}
