# Release acceptance protocol (2.1 hardening)

These are release gates, not measured results. Synthetic Chromium tests check browser wiring but do not establish physical-camera accuracy or device reliability. Keep main and the production domain unchanged until the security, unit/build, browser, and manual gates have been reviewed. Protect main with the required checks after they have successfully run: Dependency security, Unit tests and production build, Browser integration (synthetic camera). Restrict direct pushes and require a reviewed pull request. Verify production commit and rollback candidate before the approved release.

## Security and stability

- Use the lockfile via npm ci and run npm audit --audit-level=high. Investigate the advisory path and upgrade the smallest compatible dependency range; never blindly use npm audit fix --force.
- Require zero unresolved high or critical advisories across the resolved dependency tree.
- Run all unit tests, both isolated Chromium suites, and the Vite production build. A failed or missing check is not a pass.
- Run the app against a preview first. Keep production content and media untouched.

## Physical benchmark

Use Android Chrome, macOS Chrome, macOS Safari, and iPhone Safari as separate device/browser rows. Add other browsers as needed. Record actual device, OS, browser, date, commit, lighting and orientation. Do not publish camera recordings or landmarks. No identities, images, or video are needed in the benchmark JSON.

Freeze the personal profile before evaluation; train and calibrate on a different session. Use independent pose repetitions, not frames from the same burst. Randomize trial order, release between cues, and do not correct or train during testing. Compare standard and personalized predictions on the same trials. Use normal, dim and backlit conditions for each device. Per condition collect at least 10 trials for each of the 14 labels and 100 fixed five-second neutral trials. Record an abstention as none. A neutral false trigger means any live reaction during the window. A correct live trigger's latency is measured from the first confirmed stable pose to the visible matching reaction; record missed/incorrect live triggers with null latency (never zero).

## Machine-readable evidence

Run:

```sh
node scripts/evaluate-release.mjs path/to/private-evidence.json
```

The input JSON has schema 1 and a devices array. Each object has:
- id: android-chrome, mac-chrome, mac-safari or iphone-safari; optional additional unique rows.
- osVersion and browserVersion: actual strings.
- conditions: entries with lighting (normal, dim, backlit), heldOut: true and trials.
- each trial has unique string id, truth, standard and personal (a cue or none), triggered (whether a live reaction fired), and latencyMs (nonnegative measured value for correct live triggers or null).
- exits: booleans for observed camera release checks, at least ten per device. Include navigation, capture review, hiding the tab, stopping and restarting.
- sessions: entries with minutes and crashed. Run at least one 30-minute session on every device, ideally repeat in portrait and landscape; any recorded crash fails the device.

Supported cues: smile, surprise, brow, wink, tilt, turn, pout, like, wave, peace, fist, point, down, love, none.

The evaluator reports per-cue precision, recall and F1, macro and micro F1, standard versus personal, live neutral false-trigger rate, maximum and p95 correct-trigger latency, camera release rate and crash-free sessions. A device only passes with all three lighting conditions, adequate trial coverage, both F1 measures >= 0.90, neutral false-trigger rate <= 0.02, maximum observed correct-trigger latency <= 500 ms, at least ten camera exit checks with 100% release, and at least one crash-free 30-minute session with no recorded crashes. False or incomplete evidence cannot be considered verified even if its JSON is valid. Keep evidence private and review provenance separately.

## Additional manual gates

- Verify segmentation in portrait and landscape under high contrast, hair and moving hands; capture should agree with the live preview.
- Record FPS, memory trend, heat and any browser console errors across each full session. Test camera denial/recovery, background switching, photo review and video export, with codec support explicitly noted.
- Test private draft recovery, storage quota errors and cross-tab edits; exports must not silently lose work.
- Test community review, reporting and deletion only using permitted test content in an isolated preview; do not upload private faces or recordings. A public upload moderation workflow must not rely on reports alone. Design authenticated, server-authorized review, quarantine, owner deletion and audit logging before broad release.
- Do not mark 2.2 expansion complete until the stable 2.1 baseline is verified. Build multi-clip editing, semantic retrieval and opt-in private sync as separate reviewed milestones.

No physical-device or ML measurements are claimed in this protocol.
