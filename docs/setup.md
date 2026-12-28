# Memisite setup and deployment

## Requirements

- Node.js 22.12+ or 24.x
- npm
- A modern browser with camera support
- HTTPS for camera access in production. Browsers treat `localhost` as a secure development origin.

## Install

```bash
git clone https://github.com/PasupulaVarun/Memisite.git
cd Memisite
npm install
```

The `postinstall` script copies MediaPipe WebAssembly files into `public/mediapipe/wasm` and downloads the face, hand and selfie-segmentation model assets into `public/models`. It needs network access during installation. If those assets are missing, run:

```bash
npm run setup:vision
```

Do not commit generated model or WASM files unless the repository's asset policy is deliberately changed; the current setup script prepares them for local build/deployment.

## Run locally

```bash
npm run dev
```

Open the Vite URL printed in the terminal (normally `http://localhost:5173`). Press Start Camera to request permission. Auto reactions run after the camera preview starts. Enabling a virtual background loads the separate segmentation model.

## Community service

Vite dev and Vite preview use a loopback-only, in-memory test library. It resets on restart. For the hosted app, connect a private Vercel Blob store to the existing project with the server-side `BLOB_READ_WRITE_TOKEN` binding. Never expose this token in a Vite client variable. Deployments use separate `preview/` and `live/` prefixes. Vercel executes `api/community.js`. The Node function includes Sharp and a platform-specific FFmpeg binary, downloaded as optional npm packages.

Users select up to 64 MB. Browser compression must reduce the request body to 4,000,000 bytes. Transcoding drops audio and metadata, caps loops at eight seconds and avoids storing the original. The server limits each network to eight attempts per hour and the library to 50 attempts per hour and 180 posts, including quarantined posts. Review these values and storage usage before raising limits.

The private `library-v1.json` manifest uses conditional writes to avoid losing concurrent updates. Never publish the manifest. Two different network reports quarantine a post. For operator review, inspect the reported item by ID in the private store. To remove or restore it, use a trusted maintenance client with a fresh manifest and conditional write. Remove an item from the manifest before deleting its media or reset the reviewed item's reports to restore it. Check that the public API returns the intended result.

## Verify before deployment

```bash
npm run typecheck
npm run test:gesture
npm run test:capture
npm run test:device
npm run test:responsive
npm run test:camera
npm run test:vision
npm run test:download
npm run build
```

Or run all checks with:

```bash
npm run test:all
```

The automated suite covers camera error classification and service restart, track stopping, model-load failure and disposal during loading, no-face results, gesture stability/cooldown, canvas compositing, download failure cleanup, device-budget logic and responsive CSS rules. It does not replace browser-level interaction tests or real-device validation.

## Deploy with Vercel

The Git repository is connected to the Vercel project `memisite_26`. A push to `main` triggers the configured production build. Confirm that the Vercel project uses the repository root, the Vite framework/build command is detected correctly, and the output directory is `dist`.

After deployment:

1. Open the production HTTPS URL.
2. Confirm the app shell and stylesheet load without errors.
3. Test direct navigation and refresh at the deployed root.
4. Test camera permission, Stop Camera and restart.
5. Test face/hand model loading, effects, gesture triggers, person segmentation and its original-background fallback.
6. Capture a photo with and without a virtual background, then download/share it.
7. Review the real-device matrix in [device validation](./device-validation.md).

## Real-device release checklist

Run the checklist on at least:
- Android Chrome, portrait and landscape
- iPhone Safari, portrait and landscape
- Laptop Chrome and at least one of Firefox/Safari

For each device record model, OS version, browser version, viewport orientation, camera permission result, model-load result, observed frame rate, capture/export result and any console errors. Do not mark a device/browser combination supported until the full manual test has passed.

## Known constraints

- Camera and ML performance depend on browser, hardware, lighting, thermal state and available memory.
- Inference budgets are conservative application caps, not guaranteed frame rates.
- The segmentation model may fall back to the original camera frame if loading fails or the mask becomes stale.
- Native sharing and file downloads vary by browser and operating system.
- The current automated responsive tests inspect CSS rules; they are not screenshot-based visual regression tests.
