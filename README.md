# Memisite

[Open Memisite](https://memisite26.vercel.app/) · [Live Studio](https://memisite26.vercel.app/#studio) · [Meme library](https://memisite26.vercel.app/#library)

Memisite pairs visible face movements and hand poses with images, silent loops and optional sound effects. It uses React, TypeScript, Vite, MediaPipe Tasks Vision and the Web Audio API. The camera and microphone are never requested on page load.

## Try it

1. Choose **Open Studio**. Press **Start camera** to allow video, or tap a reaction row to preview a match without camera access.
2. Hold a smile, wink, open mouth, lip pucker, eyebrow raise, head tilt, head turn, thumbs-up, open palm, peace sign, closed fist, pointing finger, thumbs-down or I-love-you sign. Relax between repeated poses.
3. Use **Memes** to replace a pose’s default selection. Pin the reaction or turn off **Auto reactions** to keep it fixed. Unmute for optional effects.
4. Combine a sticker, a frame filter, a caption and a background. **More** contains Gesture Lab, My Creations and Device Check. Saved setups stay on the device.
5. Capture a photo. Review stops the camera. **Download PNG** saves a still image without audio. **Share** opens the native file sheet on supported devices. **Retake** requests the camera again.

## Development

Use Node 22.12+ with npm and a modern browser. Camera access requires HTTPS or localhost.

```sh
npm ci
npm run dev
npm run test:all
npm run preview
```

Installation prepares local WASM and downloads three models from Google. To repeat that step, use `npm run setup:vision`. Vite preview serves the last production build. See [setup](docs/setup.md) and [device checks](docs/device-validation.md).

## Implementation

- `src/Site.tsx` and `src/Gallery.tsx` handle navigation, filters, saved reactions and motion controls. Studio is loaded on demand.
- `src/stickers.json` selects 52 Noto graphics in addition to the two original face effects. Installation generates only those SVGs. `src/effects/frames.ts` supplies 12 filters and frames. `src/backgrounds.ts` contains 18 photos, nine gradients and soft blur.
- `reactionEngine.ts` filters short or repeated poses. The local MediaPipe Gesture Recognizer classifies seven hand poses. Face Landmarker blendshapes and geometry supply seven face cues. `trackingLoop.ts` performs a single, device-budgeted pass for the face and hand models. The optional segmentation pipeline runs separately.
- `src/catalog.ts` pairs hand-reviewed media with cues. The 150 entries comprise 132 image templates, 9 GIFs or GIF-format loops, 4 videos and 5 sound effects. The list is curated, with no live popularity claims.
- `vercel.json` maps fixed CDN paths to reviewed Imgflip and Unsplash assets. `vite.config.ts` mirrors these routes locally. Keep both the catalog and the route list in sync. Do not add an unrestricted proxy.
- `npm run test:all` checks TypeScript, all test files and the production build. Tests cover the camera and model lifecycle, gesture stability, media mappings, local setups, capture, download and layout contracts. Test physical devices separately.

## Media and privacy

See [media credits](docs/media.md) and the [privacy notice](docs/privacy.md). Models and camera processing run locally in the browser. Loading templates still needs network access. Memisite has no account system, tracking backend or photo upload API.

## Release

GitHub main deploys to the existing Vercel project `memisite_26`. Use a preview branch for release checks. Verify the HTML, model and WASM files, media routes, video playback and camera release before marking a build ready.
