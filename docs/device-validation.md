# Device and browser validation

Memisite uses responsive CSS, device-aware inference budgets, local MediaPipe models, and browser feature detection for photo export. Automated tests are not a substitute for testing real cameras and browser implementations.

## Automated checks

The CI workflow runs:

- TypeScript type checking and production build.
- Gesture and photo composition unit tests.
- Device-profile tests for constrained and larger viewports.
- Segmentation mask conversion, stale-mask fallback, and fresh-frame gating tests.
- Approximate canvas RGBA memory-budget tests.
- Camera track shutdown tests.
- Portrait, landscape, laptop breakpoint, touch-target, and safe-area CSS regression tests.
- Export-mode selection tests for native file sharing versus download-link fallback.

Canvas memory estimates cover RGBA backing stores only. They do not measure browser/GPU allocations, MediaPipe model memory, thermal load, or actual device frame rate.

## Physical-device matrix

No physical device/browser combination is marked as verified yet.

| Device class | Browser | Portrait | Landscape | Camera start/stop | Segmentation | Photo export | Status |
| --- | --- | --- | --- | --- | --- | --- | --- |
| Android phone | Chrome | Not tested | Not tested | Not tested | Not tested | Not tested | Not verified |
| Android phone | Samsung Internet | Not tested | Not tested | Not tested | Not tested | Not tested | Not verified |
| iPhone | Safari | Not tested | Not tested | Not tested | Not tested | Not tested | Not verified |
| Laptop | Chrome | Not tested | Not tested | Not tested | Not tested | Not tested | Not verified |
| Laptop | Firefox | Not tested | Not tested | Not tested | Not tested | Not tested | Not verified |
| Laptop | Safari | Not tested | Not tested | Not tested | Not tested | Not tested | Not verified |

## Manual acceptance checks

For each physical device/browser combination:

1. Load the site over HTTPS and grant camera permission only after pressing Start Camera.
2. Check the studio and panels in portrait and landscape. Confirm controls remain reachable, no horizontal overflow appears, and the page respects safe-area insets.
3. Start camera, enable face effects, gestures, and virtual background one at a time. Observe responsiveness and whether the segmentation fallback restores the original camera frame when masks stop updating.
4. Switch background styles and rotate the device while the camera is active. Check that inference adapts and the preview remains aligned.
5. Stop the camera. Confirm the camera indicator turns off, video tracks end, and inference/segmentation canvases and model instances are released.
6. Capture a photo with a sticker/caption/filter and virtual background enabled. Compare the exported PNG to the review preview.
7. Verify the browser's native file share or download behavior, including dismissing the share sheet and retrying after an export error.
8. Repeat a short session after the device warms up. Record observed inference FPS, memory if available, frame drops, and any browser warnings.

Only mark a device/browser row verified after all relevant checks pass on that actual device.
