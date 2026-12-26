import { preferCpu } from './visionDevice';
const base = import.meta.env.BASE_URL;
const WASM_PATH = `${base}mediapipe/wasm`;
const MODEL_PATH = `${base}models/selfie_segmenter.tflite`;

export interface SegmentationMask {
  width: number;
  height: number;
  /** One byte per pixel; 0 is background and non-zero is person. */
  data: Uint8Array;
  timestampMs: number;
}

export interface PersonSegmenter {
  segment(video: HTMLVideoElement, timestampMs: number): SegmentationMask | null;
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
      outputCategoryMask: true,
      outputConfidenceMasks: false,
    });
  } catch {
    segmenter = await ImageSegmenter.createFromOptions(fileset, {
      baseOptions: { modelAssetPath: MODEL_PATH, delegate: 'CPU' },
      runningMode: 'VIDEO',
      outputCategoryMask: true,
      outputConfidenceMasks: false,
    });
  }

  let closed = false;
  let lastTimestamp = 0;
  const input = document.createElement('canvas');
  const inputContext = input.getContext('2d', { willReadFrequently: false });
  if (!inputContext) {
    segmenter.close();
    throw new Error('Could not create the segmentation input canvas.');
  }

  return {
    segment(video, timestampMs) {
      if (closed || video.readyState < 2 || !video.videoWidth) return null;
      const scale = Math.min(1, 256 / Math.max(video.videoWidth, video.videoHeight));
      const nextWidth = Math.max(1, Math.round(video.videoWidth * scale));
      const nextHeight = Math.max(1, Math.round(video.videoHeight * scale));
      if (input.width !== nextWidth || input.height !== nextHeight) {
        input.width = nextWidth;
        input.height = nextHeight;
      }
      inputContext.drawImage(video, 0, 0, input.width, input.height);
      const safeTimestamp = timestampMs > lastTimestamp ? timestampMs : lastTimestamp + 1;
      lastTimestamp = safeTimestamp;
      const result = segmenter.segmentForVideo(input, safeTimestamp);
      const mask = result.categoryMask;
      if (!mask) return null;
      try {
        return {
          width: mask.width,
          height: mask.height,
          data: new Uint8Array(mask.getAsUint8Array()),
          timestampMs: safeTimestamp,
        };
      } finally {
        mask.close();
      }
    },
    close() {
      if (closed) return;
      closed = true;
      segmenter.close();
      input.width = 1;
      input.height = 1;
    },
  };
}
