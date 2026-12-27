import { preferCpu } from './visionDevice';
import { personAlpha } from './segmentationMask';
const base = import.meta.env.BASE_URL;
const WASM_PATH = `${base}mediapipe/wasm`;
const MODEL_PATH = `${base}models/selfie_segmenter.tflite`;

export interface SegmentationMask {
  width: number;
  height: number;
  /** One byte per pixel; 0 is background and non-zero is person. */
  data: Uint8Array;
  alpha?: Uint8ClampedArray;
  timestampMs: number;
}

export interface PersonSegmenter {
  segment(source: HTMLVideoElement | HTMLCanvasElement, timestampMs: number): SegmentationMask | null;
  close(): void;
}

export async function createPersonSegmenter(): Promise<PersonSegmenter> {
  const { FilesetResolver, ImageSegmenter } = await import('@mediapipe/tasks-vision');
  const fileset = await FilesetResolver.forVisionTasks(WASM_PATH);
  let segmenter: Awaited<ReturnType<typeof ImageSegmenter.createFromOptions>>;
  try {
    segmenter = await ImageSegmenter.createFromOptions(fileset, {
      baseOptions: { modelAssetPath: MODEL_PATH, delegate: preferCpu() ? 'CPU' : 'GPU' },
      runningMode: 'VIDEO',
      outputCategoryMask: false,
      outputConfidenceMasks: true,
    });
  } catch {
    segmenter = await ImageSegmenter.createFromOptions(fileset, {
      baseOptions: { modelAssetPath: MODEL_PATH, delegate: 'CPU' },
      runningMode: 'VIDEO',
      outputCategoryMask: false,
      outputConfidenceMasks: true,
    });
  }

  let closed = false;
  let lastTimestamp = 0;
  let previous: SegmentationMask | null = null;
  const input = document.createElement('canvas');
  const inputContext = input.getContext('2d', { willReadFrequently: false });
  if (!inputContext) {
    segmenter.close();
    throw new Error('Could not create the segmentation input canvas.');
  }

  return {
    segment(source, timestampMs) {
      const still = source instanceof HTMLCanvasElement;
      const width = still ? source.width : source.videoWidth;
      const height = still ? source.height : source.videoHeight;
      if (closed || !width || !height || (!still && source.readyState < 2)) return null;
      // Preserve more detail in the exported matte without raising live inference cost.
      const scale = Math.min(1, (still ? 512 : 256) / Math.max(width, height));
      const nextWidth = Math.max(1, Math.round(width * scale));
      const nextHeight = Math.max(1, Math.round(height * scale));
      if (input.width !== nextWidth || input.height !== nextHeight) {
        input.width = nextWidth;
        input.height = nextHeight;
      }
      inputContext.drawImage(source, 0, 0, input.width, input.height);
      const safeTimestamp = timestampMs > lastTimestamp ? timestampMs : lastTimestamp + 1;
      lastTimestamp = safeTimestamp;
      const result = segmenter.segmentForVideo(input, safeTimestamp);
      try {
        const mask = result.confidenceMasks?.[0];
        if (!mask) return null;
        const probability = mask.getAsFloat32Array();
        const prior = !still && previous && previous.width === mask.width && previous.height === mask.height
          && safeTimestamp - previous.timestampMs <= 320 ? previous.alpha : undefined;
        const alpha = personAlpha(probability, mask.width, mask.height, prior);
        const next = {
          width: mask.width,
          height: mask.height,
          data: new Uint8Array(alpha.buffer),
          alpha,
          timestampMs: safeTimestamp,
        };
        if (!still) previous = next;
        return next;
      } finally {
        result.close();
      }
    },
    close() {
      if (closed) return;
      closed = true;
      previous = null;
      segmenter.close();
      input.width = 1;
      input.height = 1;
    },
  };
}
