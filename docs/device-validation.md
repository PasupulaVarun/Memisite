# Device and browser validation

Memisite uses responsive CSS, device-aware inference budgets, local MediaPipe models, and browser feature detection for photo export. Automated tests are not a substitute for testing real cameras and browser implementations.

## Automated checks

The CI workflow runs TypeScript checking, gesture tests, capture-composition tests, device/segmentation tests, responsive CSS checks, camera permission/restart tests, vision lifecycle tests, download-failure tests and a production build.

Coverage includes:
- Camera permission-denial classification, restart through the camera service and stopping every media track.
- Model-load failure, disposal while loading and a valid no-face/no-hand inference result.
- Gesture stability, one-shot behavior, release handling and cooldown.
- Camera/video plus virtual-background plus effects canvas composition.
- Download URL allocation and anchor-click failure propagation/cleanup.
- Device inference budgets, segmentation mask freshness and new-frame gating.
- CSS contracts for portrait, landscape, laptop widths, touch targets and safe-area spacing.

Limitations of the automated suite:
- It does not drive a real browser permission prompt or React component lifecycle.
- It does not run a real MediaPipe model against a physical camera.
- Responsive checks inspect CSS rules; they are not screenshot-based visual regression tests.
- Canvas memory estimates cover RGBA backing stores only, not browser/GPU allocations, model memory or thermal behavior.
- Export tests simulate browser failures; they do not verify a real operating-system share sheet or download manager.

## Physical-device matrix

No physical device/browser combination is marked as verified yet.

| Device class | Browser | Portrait | Landscape | Camera lifecycle | Models/effects | Segmentation | Export | Status |
| --- | --- | --- | --- | --- | --- | --- | --- | --- |
| Android phone | Chrome | Not tested | Not tested | Not tested | Not tested | Not tested | Not tested | Not verified |
| Android phone | Samsung Internet | Not tested | Not tested | Not tested | Not tested | Not tested | Not tested | Not verified |
| iPhone | Safari | Not tested | Not tested | Not tested | Not tested | Not tested | Not tested | Not verified |
| Laptop | Chrome | Not tested | Not tested | Not tested | Not tested | Not tested | Not tested | Not verified |
| Laptop | Firefox | Not tested | Not tested | Not tested | Not tested | Not tested | Not tested | Not verified |
| Laptop | Safari | Not tested | Not tested | Not tested | Not tested | Not tested | Not tested | Not verified |

## Manual acceptance checks

Run these checks on each device/browser row and record the OS and browser versions.

### Personal learning and community

- Hold a pose and choose Correct match. Change the label. Repeat the same pose after a reload, try an unrelated movement, then test No reaction, Undo, and Forget examples. Confirm the browser returns to the original match and the storage key is cleared.
- With two separate browser profiles, publish a permitted image, GIF and video in a test deployment. Check that the second profile can view a poster, play a muted loop, add a favorite, use the correct cue and reopen a shared Studio URL. Check reporting and removal from the publishing profile.
- Test file rejection, unavailable storage, the consent control, device-specific codecs and cancellation. Confirm saved Studio setups containing a missing shared post still open.

### Expanded Studio library

- Search for `telugu`, `campus` and `animals`. Try a video such as Friday Deploy with motion both on and off. Check the text at the edges in the gallery, live overlay and PNG.
- Save a setup with a reaction, Heart eyes, a frame, a caption and a patterned background. Export and reopen it. Check the same layers after switching between portrait and landscape.
- Tilt your head and cross the center of the preview slowly. Check eye alignment and side sticker stability. Hold two different hand poses at once and check for unwanted switches. Relax, then repeat one pose.
- Move a hand beside your head while capturing against a high-contrast scene. Look for a previous silhouette around fingers and hair. Switch backgrounds quickly, then press Remove and capture again.

### Camera lifecycle

1. Open the deployed HTTPS URL. Confirm the browser asks for camera permission only after Start Camera is pressed.
2. Deny permission. Confirm the page explains the denial and does not repeatedly prompt. Change the site permission in browser settings, press Try Again and confirm preview starts.
3. Start the camera, stop it, then start it again. Confirm the second stream works and the camera indicator follows the active state.
4. While the permission prompt is open, press Cancel. If permission is later granted, confirm the late-arriving stream is stopped.
5. Start the camera and leave the Studio/navigate away or close the page. Confirm the camera indicator turns off and no track remains active. Return using browser back/forward if applicable and verify the UI does not claim the old stream is still live.

### Models, face detection and effects

6. Go to More → Device Check → Tracking details and enable Debug landmarks. Confirm face and hand models load. Temporarily block the model asset requests in browser developer tools and reload; confirm a readable model-load error and retry/continue behavior, not an uncaught error.
7. Keep your face outside the frame. Confirm the UI reports no face after the detection grace period and no stale effect remains visible. Return to the frame and confirm tracking resumes.
8. Switch between Main character, Comic glasses and a crown. Add a filter and a caption. Confirm that replacing a sticker preserves other layers. Reset clears the sticker and filter. Remove the caption separately.
9. Enable gesture triggers. Hold a supported gesture: it should fire once, show cooldown, and not fire repeatedly while held. Release it for the configured release window, wait out cooldown, then repeat and confirm it fires once again.

### Segmentation and capture

10. Choose a photo, a gradient and soft blur. Block a photo request and check that saving a missing or stale scene is prevented. Remove the scene. Confirm the original camera frame is restored. If the segmentation model is blocked or its mask stops updating, confirm the app falls back to the original camera background.
11. Capture with no effect, with each effect, and with virtual background plus an effect. Compare the review image to the stage; verify mirroring, crop, background and overlay order.
12. Verify that review stops the stream. Use Download PNG and check the file. If Share is present, dismiss the native file sheet, verify the image remains, and retry. Confirm that Retake restarts the camera and Back to Studio leaves it stopped. Simulate a download failure if possible; confirm the error is readable and the review image remains available.

### Responsive layout, accessibility and console

13. Test portrait and landscape. Confirm no horizontal overflow, panels remain scrollable, capture controls stay reachable and safe-area spacing is respected.
14. Test laptop widths and browser zoom. Confirm the stage and controls do not overlap.
15. Navigate using keyboard only. Confirm visible focus, meaningful button names, labelled switches/selects and logical focus order. Check status/error messages with a screen reader if available.
16. Open browser developer tools. Record uncaught exceptions, rejected promises, failed model/WASM requests, repeated warnings and resource errors. Normal MediaPipe informational logs should be distinguished from errors.
17. Repeat a short session after the device warms up. Record observed inference FPS, memory if available, frame drops and whether the device becomes uncomfortably hot.

## Recording results

For each row, record:
- Device model, OS version and browser version.
- Screen orientation and viewport dimensions.
- Permission denied/recovery and camera restart results.
- Model load, no-face, effect switching and gesture cooldown results.
- Segmentation fallback and capture-compositing results.
- Download/share result and any error text.
- Console errors/warnings, approximate FPS and memory observations.
- Date, tester and pass/fail notes.

Only mark a device/browser row verified after all relevant checks pass on that actual device. Do not infer iPhone, Android or laptop support from desktop CI or an HTTPS response.
