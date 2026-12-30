# Memisite 2.2

[Open Meme Match](https://memisite26.vercel.app/#match) · [Open Memisite](https://memisite26.vercel.app/) · [Train your reactions](https://memisite26.vercel.app/#train) · [Live Studio](https://memisite26.vercel.app/#studio) · [Meme library](https://memisite26.vercel.app/#library)

Memisite pairs visible face movements and hand poses with images, silent loops and optional sound effects. It uses React, TypeScript, Vite, MediaPipe Tasks Vision and the Web Audio API. The camera and microphone are never requested on page load.

## New in 2.2

- **No camera** opens first in Meme Match. Type a situation or use a suggestion to find captioned images. Local TF-IDF ranking combines shared words with curated topic and synonym groups. Short phrases work best. PNG export uses the meme alone.
- **Live match** requires a separate Start camera action. Choose face, hands or both before starting. This mode uses the pretrained [Face Landmarker](https://ai.google.dev/edge/mediapipe/solutions/vision/face_landmarker/web_js) and [Gesture Recognizer](https://ai.google.dev/edge/mediapipe/solutions/vision/gesture_recognizer/web_js) in the browser without a calibration step. The camera preview stays hidden, even when tracking fails. No account, microphone, training data or camera capture is required for text matching. The regular Studio still shows and captures the camera. Turn off Shuffle matching memes to return to fixed picks.
- **Meme Mix** includes 2,016 local caption pairs drawn from 56 themed sets, with six setups and six replies each. The generator embeds artwork from 71 existing illustrations during installation. The 14 reaction pools contain 144 variants each. These are captioned variations, not 2,016 independent base photographs. The catalog, favorites, Studio, Meme Lab and Match share IDs.
- **Reaction reel** combines up to eight selected meme cards and local animated clips. Set each duration from one to four seconds and reorder before rendering. Output is a silent 720 × 720 video at 24 fps. Browser codecs determine whether MP4 or WebM is available. Copy the edit link before leaving the page. It holds only the built-in selections and timing in a URL fragment. Anyone with the link can open that snapshot. Changes do not propagate automatically between devices. Local Lab drafts and personal images remain separate.
- Run the browser suites in the order shown in [the verification workflow](.github/workflows/verify.yml). The real-model smoke check loads the same local WASM and task files as the app and replays public Google MediaPipe test fixtures in memory. Repeated stills validate integration only. See the [physical benchmark protocol](docs/release-acceptance.md) for measuring held-out F1, camera latency, neutral triggers, exits and long sessions. No device performance is certified by this build.

## New in 2.1

- [Meme Lab](https://memisite26.vercel.app/#lab) edits a square image or single silent video clip. Drag a text or sticker layer on the canvas, or focus the canvas and use arrow keys. Shift moves it farther. Reorder, rotate, resize, duplicate or remove up to 16 layers. Undo and Redo track layer changes. Choose **Fit inside** to see all edges of wide footage.
- [My Space](https://memisite26.vercel.app/#space) reopens editable Lab projects saved in this browser. It also links to existing favorites, Studio setups, the current profile and effect rules. **Save draft** keeps an unchanged starting point. Changes autosave. **Save a copy** keeps both versions if another tab has edited a draft.
- [Gesture Lab](https://memisite26.vercel.app/#studio/rules) supports up to 12 rules per local profile. Assign a frame, scene or original meme to one pose, two simultaneous poses, or two gestures in sequence. Try **Smile** together with **Thumbs up** for **Celebration**. A pair can use one face and one hand or two hands. For a sequence, perform the second pose within two seconds and release before repeating the same gesture. Rules use sustained movement and the selected profile’s face thresholds. Turn off Auto reactions to pause custom rules. The older hand shortcuts have their own switch.
- [Meme library](https://memisite26.vercel.app/#library) ranks names, captions, movement labels, formats and tags. Search runs locally with curated related words and spelling tolerance. Try `తెలుగు college`, `debuging` or `hostel food`. The searchable catalog and the larger shuffled training deck remain separate.
- [Reaction Arena](https://memisite26.vercel.app/#arena) has three short games. **Guess the Meme** is camera-free with solo and pass-and-play options. **Match the Pose** uses the selected profile for five challenges. **Straight Face** counts 15 seconds with a face in view and checks for a sustained smile. Game scores are temporary. Games never save training examples.

### Media and exporting

Start from a Memisite original, your own supported file, a camera-free demo or a reviewed Studio shot. Local import accepts JPEG, PNG, WebP, MP4, MOV and WebM up to 64 MiB, subject to browser codec support. Images are limited to 40 megapixels. Imports are private to the browser. Community publishing is a separate action.

For a video, scrub the playhead, set Start and End, then set each layer’s Show and Hide times. Play the selected range before exporting. Video export uses WebCodecs and Mediabunny at 1080 × 1080 with about 24 frames per second. Each video is silent and up to 90 seconds long. Only supported encoders appear in the format selector. PNG export is available for images and individual video frames. Browser storage can fill up or be cleared. Export important work before deleting drafts or clearing site data.

## First 2.0 release

Use [Try demo](https://memisite26.vercel.app/#demo) to create a 1080 × 1080 PNG with any of 75 original illustrations or photos. Pick a gesture under **Trigger in Studio** or leave it on Auto for the artwork’s default. The tab draft survives a refresh. **Use in Studio** carries the artwork, pose mapping and caption into the live editor. No camera starts during that transition.

[Quick setup](https://memisite26.vercel.app/#train/setup) guides you through a resting face, a smile and a thumbs up. Skip any pose. Review the selections before saving. **Undo** rolls back the entire setup. If the camera is unavailable, the demo still works.

In Studio, steady multi-frame movement scores drive both the displayed reaction and its feedback. Conflicting personal votes with similar scores produce an optional label prompt and no new reaction. **Reaction speed** defaults to Balanced. Quick and Steady adjust the minimum hold. Feedback can tune each gesture separately. **Feedback & diagnostics** exports a local report. In Train, **Test breakdown** compares micro-averaged gesture precision, recall and F1, neutral false triggers, misses, wrong labels and abstentions. [Test new poses](https://memisite26.vercel.app/#train/test) to see per-pose counts and download a JSON summary. See [local testing](docs/local-test.md).

The normal dev and build commands retain the CDN and community integrations. To prepare an isolated test folder, run the following from an installed checkout with prepared vision assets.

```sh
npx --no-install vite build --mode localtest --outDir dist/test/site
cp scripts/start-local.mjs dist/test/start.mjs
node dist/test/start.mjs
```

To build the standalone camera-free editor, run `node scripts/build-demo.mjs dist/Memisite-2.0-Demo.html`.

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
4. Open **Studio** and enable **Auto reactions**. It uses the selected profile in this tab. **Undo** swaps the current and previous versions in Train or Studio. **Forget examples** removes the selected profile’s stored examples after confirmation.

The training deck contains 2,154 images, 567 GIFs or GIF-format loops and 19 videos. It includes 152 items hosted under /media/. Remote entries can change or become unavailable. See [sources](docs/media.md). Testing and training use the existing browser-based MediaPipe models. No hosted inference or separate API key is required.

## Personal learning and community uploads

- In Studio, start the camera with **Auto reactions** enabled. Choose **Wrong pose** to label the movement that produced the last reaction, even if you have moved since. Choose **No gesture** to suppress an unwanted trigger. **Too slow** shortens that cue’s hold without changing a label. Use **Teach current pose** for a movement the app missed. **Undo** reverses the latest example and **Forget examples** clears all of them.
- The classifier in `poseLearning.ts` learns from explicit labels. It compares facial expression scores, head angles, hand poses and finger extension. Each class contributes its three closest neighbors with diminishing weights. A distance gate defers unfamiliar poses to the default rules. When two strong personal labels compete closely, Studio and Train abstain. At capacity the model replaces a redundant example to preserve less common poses. Each local profile holds up to 24 examples for each of 14 cues and a neutral class. Studio still requires sustained poses and applies cooldowns.
- When a personal vote falls back to rules, `src/calibration.ts` can adjust the smile, mouth opening, lip pucker and eyebrow thresholds. Only confirmed face-only examples with a separation of at least 0.18 between resting and deliberate scores qualify. The change is capped at 0.06 for a single pair or 0.12 with more evidence. The default comparison always uses the original rules. These bounds are heuristics and need device testing.
- In Studio and Train, `src/reactionSample.ts` calculates a median from a rolling window of distinct frames, rejects stale observations and changing poses, and compares the two classifiers on the same burst. The score measures pose classification, excluding Studio cooldowns and meme selection.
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

Installation generates the local graphics, prepares WASM and downloads three models from Google. To repeat that step, use `npm run postinstall`. Regenerate the Mix posters after caption changes with `node scripts/mix-posters.mjs`. To regenerate only the SVG assets after changing sticker, eyewear, punchline or pattern data, run `node scripts/prepare-graphics.mjs`. Vite preview serves the last production build. See [setup](docs/setup.md) and [device checks](docs/device-validation.md).

## Implementation

- `src/Site.tsx` and `src/Gallery.tsx` handle navigation, filters, saved reactions and motion controls. Studio is loaded on demand.
- The 200 stickers and face effects include 191 Noto graphics, seven custom eyewear designs and two drawn effects. `src/effects/frames.ts` supplies 36 filters and frames. The 72 backgrounds include 18 remote photos, 18 local scenes, 14 vector patterns, 21 gradients and soft blur.
- `reactionEngine.ts` checks seven hand poses and seven face cues. It waits for sustained readings, tolerates a single mismatch and rejects ambiguous hand poses. `trackingLoop.ts` runs the face and hand models within the device budget. Sticker anchors follow head movement and roll.
- With a background enabled, capture freezes a camera frame and computes a fresh mask from those pixels. An unavailable mask blocks export. The effects and reaction are drawn on top of the resulting scene.
- `src/catalog.ts` maps 2,283 images (including the 2,016 Mix variations), 9 GIFs or GIF-format loops, 19 videos and 5 sound effects to the cues. The 150 earlier Memisite originals and the new Mix posters are served from this site. Existing media IDs and version 1 setup files remain compatible.
- `vercel.json` maps fixed CDN paths to reviewed Imgflip and Unsplash assets. `vite.config.ts` mirrors these routes locally. Keep both the catalog and the route list in sync. Do not add an unrestricted proxy.
- `npm run test:all` checks TypeScript, all test files and the production build. Tests cover the camera and model lifecycle, gesture stability, media mappings, local setups, capture, download and layout contracts. Test physical devices separately.

## Media and privacy

See [media credits](docs/media.md) and the [privacy notice](docs/privacy.md). Models and camera processing run locally in the browser. Loading templates still needs network access. Only a file chosen and explicitly published through the upload form goes to the community API. Camera frames and personal learning data stay on the device.

## Release

GitHub main deploys to the existing Vercel project `memisite_26`. Use a preview branch for release checks. Verify the HTML, model and WASM files, media routes, video playback and camera release before marking a build ready.
