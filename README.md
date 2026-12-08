# Memisite

Memisite is a browser-based live meme studio. It uses the camera, face and hand landmarks, gesture triggers, visual effects and person segmentation to make a live preview interactive.

## Features in the current build

- Camera preview with explicit permission request, cancel, stop, retry and disconnected-device handling.
- Face and hand tracking through MediaPipe Tasks Vision.
- Face effects: Main character star sticker, Comic glasses and Meme caption.
- Gesture triggers: thumbs-up and raised-hand, with stability, cooldown and release checks.
- Separate person-segmentation feature with blurred or studio-gradient backgrounds.
- Original-camera-background fallback if segmentation cannot load or its mask becomes stale.
- Photo capture, review, retake, download and native file sharing where supported.
- Responsive studio panels, mobile touch targets, portrait/landscape layouts and adaptive inference budgets.
- Camera and vision cleanup when features are disabled, the camera is stopped, the page is hidden or the Studio unmounts.

## Requirements

- Node.js 20.19+ or Node.js 22.x
- npm
- A modern browser with camera support

## Local setup

```bash
git clone https://github.com/PasupulaVarun/Memisite.git
cd Memisite
npm install
npm run dev
```

Open the local Vite URL (normally `http://localhost:5173`). Camera access is available on localhost for development; deployed sites must use HTTPS.

During installation, `postinstall` copies the MediaPipe WebAssembly files and downloads three model assets (face, hand and selfie segmentation) into `public/`. This requires internet access during installation/build. To prepare them again:

```bash
npm run setup:vision
```

## Verification commands

| Command | Purpose |
| --- | --- |
| `npm run typecheck` | TypeScript check |
| `npm run test:gesture` | Gesture recognition, stability and cooldown |
| `npm run test:capture` | Capture composition and export-mode selection |
| `npm run test:device` | Device budgets, segmentation masks and camera track stopping |
| `npm run test:responsive` | Responsive CSS contract checks |
| `npm run test:camera` | Permission denial, camera service restart and shutdown |
| `npm run test:vision` | Model-load failure, cancellation and no-face result |
| `npm run test:download` | Download error propagation and temporary-link cleanup |
| `npm run test:all` | All tests, typecheck and production build |

## Privacy

Camera permission is requested only after the user presses Start Camera. The app requests video only. Face/hand tracking, gesture recognition and person segmentation run locally in the browser; camera frames are not uploaded to a Memisite server. Captured photos remain in the current browser session unless the user chooses to download or share them.

See [the privacy notice](docs/privacy.md) for details.

## Deployment

The Git repository is connected to Vercel project `memisite_26`. Pushes to `main` run the verification workflow and trigger the connected Vercel deployment. The production site is:

**https://memisite26.vercel.app/**

Camera access requires HTTPS. Verify the deployed site and refresh behavior after each release. Follow [setup and deployment](docs/setup.md) and the [physical-device validation matrix](docs/device-validation.md).

## Test status and limitations

Automated tests verify pure logic, error classification, resource cleanup helpers, canvas composition, responsive CSS contracts and production compilation. They do not prove camera permission prompts, real model inference, actual browser console cleanliness, real share sheets, visual layout quality or thermal/memory behavior on physical devices.

Physical Android, iPhone and laptop/browser combinations must be tested manually and recorded before they are described as supported. Current validation status is tracked in [docs/device-validation.md](docs/device-validation.md).
