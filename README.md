# Memisite

[Open Memisite](https://memisite26.vercel.app/) · [Live Studio](https://memisite26.vercel.app/#studio) · [Meme library](https://memisite26.vercel.app/#library)

Memisite pairs visible face movements and hand poses with images, silent loops and optional sound effects. It uses React, TypeScript, Vite, MediaPipe Tasks Vision and the Web Audio API. The camera and microphone are never requested on page load.

## Try it

1. Choose **Open Studio**. Press **Start camera** to allow video, or tap a reaction row to preview a match without camera access.
2. Hold a smile, wink, open mouth, lip pucker, eyebrow raise, head tilt, head turn, thumbs-up, open palm, peace sign, closed fist, pointing finger, thumbs-down or I-love-you sign. Relax between repeated poses.
3. Use **Memes** to replace a pose’s default selection. Search for `campus`, `animals`, `clay`, `coding`, `telugu` or `original`. Pin the reaction or turn off **Auto reactions** to keep it fixed. Unmute for optional effects.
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

Installation generates the local graphics, prepares WASM and downloads three models from Google. To repeat that step, use `npm run setup:vision`. To regenerate only the SVG assets after changing sticker, eyewear, punchline or pattern data, run `node scripts/prepare-graphics.mjs`. Vite preview serves the last production build. See [setup](docs/setup.md) and [device checks](docs/device-validation.md).

## Implementation

- `src/Site.tsx` and `src/Gallery.tsx` handle navigation, filters, saved reactions and motion controls. Studio is loaded on demand.
- The 200 stickers and face effects include 191 Noto graphics, seven custom eyewear designs and two drawn effects. `src/effects/frames.ts` supplies 36 filters and frames. The 72 backgrounds include 18 remote photos, 18 local scenes, 14 vector patterns, 21 gradients and soft blur.
- `reactionEngine.ts` checks seven hand poses and seven face cues. It waits for sustained readings, tolerates a single mismatch and rejects ambiguous hand poses. `trackingLoop.ts` runs the face and hand models within the device budget. Sticker anchors follow head movement and roll.
- With a background enabled, capture freezes a camera frame and computes a fresh mask from those pixels. An unavailable mask blocks export. The effects and reaction are drawn on top of the resulting scene.
- `src/catalog.ts` maps 267 images, 9 GIFs or GIF-format loops, 19 videos and 5 sound effects to the cues. The 150 Memisite originals are served from this site. Existing media IDs and version 1 setup files remain compatible.
- `vercel.json` maps fixed CDN paths to reviewed Imgflip and Unsplash assets. `vite.config.ts` mirrors these routes locally. Keep both the catalog and the route list in sync. Do not add an unrestricted proxy.
- `npm run test:all` checks TypeScript, all test files and the production build. Tests cover the camera and model lifecycle, gesture stability, media mappings, local setups, capture, download and layout contracts. Test physical devices separately.

## Media and privacy

See [media credits](docs/media.md) and the [privacy notice](docs/privacy.md). Models and camera processing run locally in the browser. Loading templates still needs network access. Memisite has no account system, tracking backend or photo upload API.

## Release

GitHub main deploys to the existing Vercel project `memisite_26`. Use a preview branch for release checks. Verify the HTML, model and WASM files, media routes, video playback and camera release before marking a build ready.
