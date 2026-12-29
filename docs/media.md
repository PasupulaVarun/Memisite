# Media credits

## Templates

The Memisite originals include 75 AI-generated campus comics, animal reactions and clay characters. The other 75 are English and romanized Telugu caption cards built with Google Noto Emoji artwork. Fifteen cards also have silent, two-second video loops animated for Memisite. The site serves these assets under `/media/`. The text, cue and sound assignments are in `src/originals.ts` and `src/punchlines.json`.

[Imgflip](https://imgflip.com/) supplies the linked meme templates. Each catalog ID maps to a reviewed URL in the Vercel route list. The [public template API](https://imgflip.com/api) includes both image and GIF categories. Imgflip delivers animated templates as MP4 loops. The selected loops use video-only sources. No soundtrack or dialogue from the original memes is included. See [Imgflip’s embedding terms](https://imgflip.com/terms). Copyright remains with the respective rights holders. Availability may change.

The following exceptions come from Wikimedia Commons. The original files are unchanged. Cards may display a cropped view. Follow each file’s license for reuse and credit its author when sharing a derivative.

| Catalog name | Author and source | License |
| --- | --- | --- |
| Not Today | [MBaikovets](https://commons.wikimedia.org/wiki/File:Disgusted_cat.jpg) | [CC0](https://creativecommons.org/publicdomain/zero/1.0/) |
| Head Pats | [Joshnniuq](https://commons.wikimedia.org/wiki/File:Petting_dog.gif) | [CC BY-SA 4.0](https://creativecommons.org/licenses/by-sa/4.0/) |
| On My Way | [些細な日常](https://commons.wikimedia.org/wiki/File:Stray-kitten.gif) | [CC BY-SA 4.0](https://creativecommons.org/licenses/by-sa/4.0/) |
| Caught Outside | [Amrutha Unni](https://commons.wikimedia.org/wiki/File:Cat_funny_gif.gif) | [CC BY-SA 4.0](https://creativecommons.org/licenses/by-sa/4.0/) |

## Audio

These clips were shortened, leveled, faded and encoded as mono MP3. Reaction audio starts muted. An explicit play action previews an individual sound.

| Clip | Source | License |
| --- | --- | --- |
| Cartoon laugh | [JohnsonBrandEditing](https://commons.wikimedia.org/wiki/File:Cartoon_Laugh.ogg) | CC0 |
| Applause | [Amada44](https://commons.wikimedia.org/wiki/File:Sound_Effects_-_Applause_after_a_concert.ogg) | CC0 |
| Evil laugh | [Freesound contribution](https://commons.wikimedia.org/wiki/File:Evil_laugh.ogg) | CC0 |
| Crowd gasp | [starlite](https://commons.wikimedia.org/wiki/File:Ohhh_ahhh.ogg) | Public domain |
| Dramatic boom | [tcpp](https://commons.wikimedia.org/wiki/File:Explosion_10.ogg) | Public domain |

The application uses Lucide icons and self-hosted Bricolage Grotesque and DM Sans fonts via Fontsource.


## Stickers and scenes

The emoji stickers, caption cards and their animations use [Google Noto Emoji](https://github.com/googlefonts/noto-emoji), copyright Google Inc. The installation script extracts selected SVG bodies from the pinned Iconify Noto package and adds dimensions, backgrounds and lettering as applicable. The [Apache 2.0 license](../public/noto-license.txt) is distributed with the site. Memisite draws the custom eyewear, star badge and comic glasses separately.

The remote photographs come from [Unsplash](https://unsplash.com/license). See the photo sources under `/scenes/` in [the route list](../vercel.json). The site also includes 18 locally served AI-generated scenes, original vector patterns, gradients and a camera blur. The preview and saved photo center-crop background artwork.

The face landmark and [hand gesture models](https://ai.google.dev/edge/mediapipe/solutions/vision/gesture_recognizer/web_js) run locally. Model requests use static files on the site. The app does not need camera input to browse the media catalog.

## Training cards

The lazy-loaded training view uses the 295 existing visuals and a fixed list of 2,445 additional linked assets in [trainingMedia.json](../src/trainingMedia.json). None of the linked artwork is copied into this repository.

- 1,105 template image IDs come from the [Imgflip template directory](https://imgflip.com/memetemplates). The viewer tries a smaller preview if the full image is unavailable.
- 782 reaction stills use the JPEG previews from the [Imgflip GIF directory](https://imgflip.com/gif-templates). They appear as captioned images. The player does not request their video or audio files. Each card links back to Imgflip. The list was filtered by title and ID, so the source may still contain unsuitable or unavailable media. No live feed or arbitrary URL input is used.
- 558 GIFs link to [Animated Noto Emoji](https://googlefonts.github.io/noto-emoji-animation/) by Google under [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/). The original GIFs are displayed unmodified, with a still view when motion is paused. These animations have a different license from the static stickers.

The app loads one card at a time. **Retry**, **Skip** and **Local only** work without teaching a pose. External hosting, format support and network access affect playback. IDs and URLs are distinct, though images from different templates may look similar.
