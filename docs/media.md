# Media credits

## Templates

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

The sticker artwork comes from [Google Noto Emoji](https://github.com/googlefonts/noto-emoji), copyright Google Inc. The installation script extracts selected SVG bodies from the pinned Iconify Noto package and adds a viewBox and dimensions. The [Apache 2.0 license](../public/noto-license.txt) is distributed with the site.

The background photographs are sourced from [Unsplash](https://unsplash.com/license). See the exact photo sources under `/scenes/` in [the route list](../vercel.json). The site uses a center crop for the preview and saved composition. The remaining scenes are locally rendered gradients and a camera blur.

The face landmark and [hand gesture models](https://ai.google.dev/edge/mediapipe/solutions/vision/gesture_recognizer/web_js) run locally. Model requests use static files on the site. The app does not need camera input to browse the media catalog.
