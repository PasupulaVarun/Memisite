# Memisite privacy notice

**Start camera** requests video access. No microphone permission is requested. Face positions, expression scores, hand landmarks and background masks are processed locally in browser memory. The live camera feed, Studio photo captures and landmark coordinates stay on the device. Its pose rules identify visible movements only.

Opening photo review, pressing **Stop camera**, leaving Studio, hiding the tab or closing the page releases camera tracks. If you deny permission, you can still browse the library and tap reaction rows. Change your browser's site permission to try the camera again.

**Capture photo** creates a PNG in memory. Review it before downloading or sharing. Downloads and shares go to the destination you choose. Leaving Studio discards the in-memory capture. Studio never automatically publishes your photos.

Favorites, gesture presets, saved studio setups including captions, and device check results use local browser storage. Clearing site data removes these settings. Exported setups are JSON files, and may include your caption text. A private browsing session may discard settings.

The site downloads models, fonts and media. Models are prepared at build time and delivered from this site. The host, Imgflip, Unsplash and Wikimedia Commons may receive ordinary network data including IP addresses and requested media paths. The requested template can correspond to an active pose. The site uses no analytics scripts. See [media credits](media.md).


## Personal learning

Correct, Wrong pose, No gesture and Teach current pose save a small set of numbers that describe the movement you labeled. Examples are local to this browser. They contain no raw images, video frames or full landmark lists. Too slow adjusts the required hold without saving a pose. Profile timing and one previous model version are stored locally so you can undo changes across views. Forget examples clears the selected profile’s examples, timing and previous version. Examples do not travel with exported Studio setups.

## Demo and feedback

The camera-free demo uses tab storage for the selected artwork, trigger, caption text, color and placement. Reset removes that draft. The Studio feedback panel counts actions in memory for the current visit. Download report creates a JSON file on the device with these counts, a topic, camera status and optional notes. The diagnostics checkbox adds inference speed, screen size category and secure-context status. No images, landmarks, movement examples or identifiers are included automatically. Review your notes before sharing the file. Memisite does not submit feedback to a server.

## Public posts

Only the **Publish to community** action sends the selected file, title and cue to Memisite. The server processes the input temporarily and saves a re-encoded image or silent clip and thumbnail in private Vercel Blob storage. Everyone can view, download and reuse published media through the community API. Do not post private content. Only share material you have the right to publish, with permission from everyone shown.

The server stores a content hash for duplicate detection, a hash of the removal key and keyed network identifiers for rate limits and reports. The original random removal key stays in the publishing browser. Use **Delete my upload** before clearing site data or changing devices. Deletion cannot undo copies already saved by other people. A cached preview may remain visible briefly.

Reporting hides a post locally. Two distinct network reports hide it from the public feed and media endpoint pending review. Reports and quarantined assets remain in the private store until the operator removes them.

## Train

Train starts video only after **Start camera**. Leaving the training page, switching profiles or hiding the tab stops the camera. A captured example is a temporary set of movement scores. The preview remains live while a guess is reviewed. Confirmation or correction stores a label and rounded scores, never the associated card or camera frame. Test compares guesses in memory without adding examples. Skip, Retake and browsing do not teach the model.

Quick setup uses temporary movement scores until the user reviews and saves the selected steps. Skipped poses are discarded. The camera stops when the review starts. Saving creates one revision. Confirmed examples can adjust facial movement thresholds. Test results reset on a mode or profile change and on reload. Download results exports aggregate metrics and counts grouped by the chosen label, without raw movements, profile names, photos or individual trial records.

The four profiles are slots in browser storage. Anyone using the same browser account can select any slot. Use separate browser accounts on shared devices for privacy. The active profile selection uses session storage in the current tab. If site storage is blocked, changes can be kept in memory until the page reloads and clearing may not remove older persisted examples. Clearing site data removes all four profiles.

Train loads linked media from Imgflip, Google and Wikimedia Commons. Their servers receive ordinary network requests, including the requested resource and IP address. Select **Local only** for media hosted on Memisite. The Train page does not query community uploads or send pose information to a service.

## Meme Lab, My Space and games

Meme Lab saves the project name, edit settings, a thumbnail and any imported source file in IndexedDB for this site. Media you import remains in this browser, including any audio and metadata in the original file. Exported videos are silent. Studio captures stay in memory unless you choose to save, share, or edit one and keep a Lab draft.

Anyone who uses this browser profile can open its Lab drafts. The numbered training profiles are separate sets of gesture examples and rules. They do not lock access to drafts. Use **Delete project** in My Space to remove a project's record, thumbnail and local source. Copies are independent. Clearing site data also clears local projects, preferences, training history and saved rules. Downloaded files are separate.

Effect rules save only the chosen triggers, action and switch state. Delete a rule in Gesture Lab. Forgetting training examples leaves these mappings intact. Library ranking is computed locally. Browsing media may still load its images or clips from the hosts described above.

Guess the Meme works without camera access. Match the Pose and Straight Face use the camera after an explicit start. Game rounds read the current profile without writing training examples. Camera frames, round scores and gesture results are not sent to a scoring service. Leaving a camera game releases the stream.
