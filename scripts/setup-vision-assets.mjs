import { readFile, cp, mkdir, access, rename, writeFile } from 'node:fs/promises';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const packageWasm = resolve(root, 'node_modules/@mediapipe/tasks-vision/wasm');
const publicWasm = resolve(root, 'public/mediapipe/wasm');
const modelsDir = resolve(root, 'public/models');

// Extract only the selected Noto SVGs. Never ship the full icon collection to the browser.
const readJson = async (path) => JSON.parse(await readFile(resolve(root, path), 'utf8'));
const { icons, width, height } = await readJson('node_modules/@iconify-json/noto/icons.json');
const stickers = await readJson('src/stickers.json');
const stickerDir = resolve(root, 'public/stickers');
await mkdir(stickerDir, { recursive: true });
for (const key of Object.values(stickers).flatMap(Object.keys)) {
  const icon = icons[key];
  if (!icon) throw new Error('Unknown Noto sticker: ' + key);
  const w = icon.width ?? width,
    h = icon.height ?? height;
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${h}" viewBox="0 0 ${w} ${h}">${icon.body}</svg>`;
  await writeFile(resolve(stickerDir, key + '.svg'), svg);
}

const models = [
  {
    name: 'selfie_segmenter.tflite',
    url: 'https://storage.googleapis.com/mediapipe-models/image_segmenter/selfie_segmenter/float16/latest/selfie_segmenter.tflite',
  },
  {
    name: 'face_landmarker.task',
    url: 'https://storage.googleapis.com/mediapipe-models/face_landmarker/face_landmarker/float16/1/face_landmarker.task',
  },
  {
    name: 'gesture_recognizer.task',
    url: 'https://storage.googleapis.com/mediapipe-models/gesture_recognizer/gesture_recognizer/float16/1/gesture_recognizer.task',
  },
];

await access(packageWasm).catch(() => {
  throw new Error('MediaPipe wasm assets are missing. Run npm install first.');
});
await mkdir(dirname(publicWasm), { recursive: true });
await cp(packageWasm, publicWasm, { recursive: true, force: true });
await mkdir(modelsDir, { recursive: true });

for (const model of models) {
  const destination = resolve(modelsDir, model.name);
  const temporary = destination + '.download';
  const response = await fetch(model.url);
  if (!response.ok) throw new Error(`Could not download ${model.name}: HTTP ${response.status}`);
  const bytes = new Uint8Array(await response.arrayBuffer());
  if (bytes.byteLength < 100_000) throw new Error(`Downloaded model looks incomplete: ${model.name}`);
  await writeFile(temporary, bytes);
  await rename(temporary, destination);
  console.log(`Prepared ${model.name} (${Math.round(bytes.byteLength / 1024)} KB)`);
}
console.log('MediaPipe WASM and model assets are ready.');
