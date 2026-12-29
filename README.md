# Memisite

[Open Memisite](https://memisite26.vercel.app/) · [Train your reactions](https://memisite26.vercel.app/#train) · [Live Studio](https://memisite26.vercel.app/#studio) · [Meme library](https://memisite26.vercel.app/#library)

Memisite pairs visible face movements and hand poses with images, silent loops and optional sound effects. It uses React, TypeScript, Vite, MediaPipe Tasks Vision and the Web Audio API. The camera and microphone are never requested on page load.

## Try it

1. Choose **Open Studio**. Press **Start camera** to allow video, or tap a reaction row to preview a match without camera access.
2. Hold a smile, wink, open mouth, lip pucker, eyebrow raise, head tilt, head turn, thumbs-up, open palm, peace sign, closed fist, pointing finger, thumbs-down or I-love-you sign. Relax between repeated poses.
3. Use **Memes** to replace a pose’s default selection. Search for `campus`, `animals`, `clay`, `coding`, `telugu` or `original`. Pin the reaction or turn off **Auto reactions** to keep it fixed. Unmute for optional effects.
4. Combine a sticker, a frame filter, a caption and a background. **More** contains Gesture Lab, My Creations and Device Check. Saved setups stay on the device.
5. Capture a photo. Review stops the camera. **Download PNG** saves a still image without audio. **Share** opens the native file sheet on supported devices. **Retake** requests the camera again.

## Train your reactions

1. Open **Train** and choose a profile. Profile 1 uses existing Studio corrections. Use **Local only** to avoid loading third-party cards. Each shuffled collection shows one item at a time. Skip discards the pending example.
2. Press **Start camera**. Hold a face movement or hand gesture briefly. The app freezes a set of movement scores while the camera preview stays live. Choose **Confirm & next** or **Correct pose**. For a missed pose or a false trigger, use **Capture pose** and choose its label or **No reaction**. Relax before repeating a gesture.
3. Try a few variations of each difficult pose and some neutral examples. Start **Test** and manually capture new poses. Label each one before the app reveals either guess. The counts compare correct personal and default predictions against your answers in this test. No test poses are saved. A few repeats of the same pose cannot establish real-world accuracy.
4. Open **Studio** and enable **Auto reactions**. It uses the selected profile in this tab. **Undo** reverses the last edit within the training view. **Forget examples** removes the selected profile’s stored examples after confirmation.

The training deck contains 2,154 images, 567 GIFs or GIF-format loops and 19 videos. It includes 152 items hosted under /media/. Remote entries can change or become unavailable. See [sources](docs/media.md). Testing and training use the existing browser-based MediaPipe models. No hosted inference or separate API key is required.

## Personal learning and community uploads

- In Studio, start the camera with **Auto reactions** enabled. Choose **Correct match** to label the movement that produced the last reaction, even if you have moved since. Choose **No reaction** to suppress an unwanted trigger. Use **Teach current pose** for a movement the app missed. **Undo** reverses the latest example and **Forget examples** clears all of them.
- The classifier in `poseLearning.ts` learns from explicit labels. It compares facial expression scores, head angles, hand poses and finger extension. Each class contributes its three closest neighbors with diminishing weights. A distance gate and a margin between the top two classes defer uncertain predictions to the default rules. At capacity the model replaces a redundant example to preserve less common poses. Each local profile holds up to 24 examples for each of 14 cues and a neutral class. Studio still requires sustained poses and applies cooldowns.
- In Train, `src/reactionSample.ts` calculates a median from a rolling window of distinct frames, rejects stale observations and changing poses, and compares the two classifiers on the same burst. The score measures pose classification, excluding Studio cooldowns and meme selection.
- [Meme Matcher](https://github.com/kristelTech/make_me_a_meme) informed the use of weighted face and hand features. Memisite keeps the existing browser-based MediaPipe pipeline and learns a personal mapping on top of it.
- In **Meme library** or **Studio → Memes**, choose **Upload meme**. Pick a file, add a title and pose, review the public-sharing notice and publish. **Community** shows other people's posts. Use a shared card in Studio, favorite it or report it from its preview. The publishing browser can delete its uploads.
- The service re-encodes still images as JPEGs and motion as silent MP4s up to eight seconds. Browsers can select files up to 64 MB. Files over 4 MB require local compression and a compatible browser codec. See [setup](docs/setup.md) for quotas and local testing.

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

See [media credits](docs/media.md) and the [privacy notice](docs/privacy.md). Models and camera processing run locally in the browser. Loading templates still needs network access. Only a file chosen and explicitly published through the upload form goes to the community API. Camera frames and personal learning data stay on the device.

## Release

GitHub main deploys to the existing Vercel project `memisite_26`. Use a preview branch for release checks. Verify the HTML, model and WASM files, media routes, video playback and camera release before marking a build ready.
