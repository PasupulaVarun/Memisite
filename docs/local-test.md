# Memisite 2.0 local test

## Start the site

From a checkout with dependencies and vision assets installed, run the local test build commands in the [README](../README.md#first-20-release). If you already have the test folder, open a terminal in the directory containing `start.mjs` and run

```sh
node start.mjs
```

Open [Memisite on this computer](http://127.0.0.1:4173/) in a current browser. Keep the terminal open. Use Ctrl+C to stop. The site needs no package installation or external account. Opening the index file directly will prevent the browser from loading parts of Studio.

If you have Python 3 instead of Node.js, use the same folder and run

```sh
python3 -m http.server 4173 --bind 127.0.0.1 --directory site
```

The server accepts connections only on this computer. This copy starts with a separate browser storage area from the public site. Test profiles and favorites remain on this local address. The regular project still includes the online library and community features. This build uses the 152 bundled training cards and five sound buttons. Network templates, remote background photos and community sharing are disabled. No camera or microphone access is required for the demo.

## Try these checks

1. Choose **Try demo**. Change the artwork, caption, color, placement and Studio trigger. Refresh to check the tab draft. Download a PNG and open it. Try **Use in Studio** and check the **Captions** tab.
2. Press **Start camera**. Try a smile and a thumbs up. Relax between poses. A steady hold should trigger once. Switch between **Quick**, **Balanced** and **Steady**. Pin a result to stop automatic changes.
3. If the reaction is right, tap **Correct**. If the pose is wrong, choose **Wrong pose** and label it. **No gesture** saves a negative example and increases the hold for that gesture. **Too slow** shortens the hold without teaching a label. For a missed pose, hold still and use **Teach current pose**. Only confirm examples you intend to keep.
4. Switch to **Train** and open **Quick setup**. Keep a resting face and a smile, then skip or add the thumbs up. Check the camera is off before saving. Discard the setup and verify that nothing changed. Repeat and save, then check that **Undo** restores the previous version. Try another profile. Returning to the first profile should restore its examples. **Forget examples** clears the selected profile and its previous version.
5. In **Train → Test**, collect fresh poses. Include relaxed poses and vary the angle and light. Label each sample before seeing either guess. Open **Test breakdown** to compare results. Watch the false triggers on neutral trials and the misses. Check unknown predictions do not earn credit. Download the counts and make sure they contain no training vectors. Do not treat a small sample as an accuracy guarantee.
6. In Studio, use **Feedback & diagnostics** to download feedback. Diagnostics are optional. Reports contain counts, your notes and camera status. Review the file before sharing. Photos, scores from individual poses and landmarks are excluded.
7. Capture and download a photo. Check that reviewing, leaving Studio or hiding the tab releases the camera. Deny camera access once to confirm that **Try demo** remains usable.

## Repeat the automated browser checks

The optional Playwright script uses a temporary Chromium profile, simulated camera input and deterministic pose scores. It exercises the UI, storage, PNG output, feedback exports, calibration, blind scoring and camera cleanup. It cannot measure real recognition quality. From the installed checkout, start a local-only Vite server.

```sh
VITE_LOCAL_TEST=1 npm run dev -- --host 127.0.0.1 --port 5186 --strictPort
```

In a second terminal with a Python virtual environment, run

```sh
python -m pip install playwright
python -m playwright install chromium
python tests/browser_v2.py
```

### Workspace checks for 2.1

With the same local server and Playwright environment, run `python tests/browser_milestone.py` from the repository root. For a Chromium binary with H.264 playback and VP8 encoding, set `CHROMIUM_PATH` to the executable. Install ffprobe to check decoded stream dimensions, frame timestamps and the selected duration. The script checks MP4 export when the browser offers it.

The checks exercise real canvas dragging, file input, IndexedDB, reopening, cross-tab conflicts, PNG export, a trimmed video, local search and ten quiz turns. Studio and Arena use simulated camera frames and synthetic tracking scores for repeatability. Physical-device accuracy, performance, storage behavior and export compatibility still require direct tests.
