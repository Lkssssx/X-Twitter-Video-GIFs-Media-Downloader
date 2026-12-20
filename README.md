# X Video GIFs Media Downloader

A **Firefox** extension (desktop and Android) that lets you download videos and GIFs from X (Twitter) in their original quality with a right-click.

> Right-click any video or GIF on X and choose **Download**.

## Features

- **Videos:** opens the highest-quality original MP4 in a new tab, ready to save with Firefox's native player (*Save Video As…*).
- **GIFs:** X stores GIFs as MP4 files, so the extension converts them into a real `.gif` and shows it as an image, so you can save it with *Save Image As…*.
- **Smart context menu:** the "Download" option only appears when you right-click a video or GIF.
- **Works with quoted tweets:** correctly identifies whether the video belongs to the main tweet or the quoted one.
- **Firefox for Android support:** since Android has no context menu API, the extension injects a button over the video instead.
- **No accounts or API keys required.**

## Requirements

| Platform | Minimum Firefox version |
|---|---|
| Desktop | 140.0 |
| Android | 142.0 |

## Installation

### From Firefox Add-ons

Coming soon. <!-- Replace this line with the AMO link once published -->

### Temporary install (for development or testing)

1. Clone or download this repository.
2. Open Firefox and go to `about:debugging#/runtime/this-firefox`.
3. Click **Load Temporary Add-on…**
4. Select the `manifest.json` file from the project folder.

The temporary extension is removed when you close Firefox.

## Usage

1. Go to [x.com](https://x.com) and find a tweet with a video or GIF.
2. Right-click the video.
3. Choose **Download**.
4. A new tab opens:
   - **Video:** save it with right-click → *Save Video As…* (or `Ctrl+S`).
   - **GIF:** wait for the conversion to finish, then save it with right-click → *Save Image As…*.

## How it works

1. **Primary source.** While you browse, the background script reads (without modifying) the API responses that X already loads to render tweets. It extracts the MP4 variants of every video and picks the one with the highest bitrate.
2. **Video detection.** When you right-click, the content script identifies the video under the cursor and the tweet it belongs to.
3. **Fallback.** If the MP4 for that video wasn't captured, the extension queries the public [FixTweet](https://github.com/FixTweet/FxTwitter) API (`api.fxtwitter.com`) to find it.
4. **Download.** Videos are opened directly. GIFs are decoded frame by frame (25 FPS) in the `viewer.html` page and encoded as a GIF with [gifenc](https://github.com/mattdesl/gifenc).

## Permissions and privacy

| Permission | What it's used for |
|---|---|
| `menus` | Showing the "Download" option in the context menu. |
| `webRequest` + `webRequestBlocking` | Reading X's API responses to find video URLs. |
| `x.com`, `twitter.com`, `mobile.twitter.com`, `api.x.com`, `api.twitter.com` | Running the extension and reading tweet data. |
| `video.twimg.com` | Downloading the original video or GIF. |
| `api.fxtwitter.com` | Fallback service to locate a tweet's MP4. |

- The extension **does not collect, store, or send** your data to any server of its own.
- The only request to an external service is the fallback to FixTweet, and it only happens when the video couldn't be obtained from X's own traffic. That request includes the tweet ID.
- All GIF processing happens locally in your browser.

## Known limitations

- Some videos are only offered as a stream (no direct MP4), for example certain content restricted to Premium accounts. In those cases the extension will tell you it can't download them.
- If X changes the format of its API responses, detection may stop working until the extension is updated.
- Long or high-resolution GIFs can take a few seconds to convert.
- If you get an error, reload the X page (`F5`) and try again.

## Project structure

```
├── manifest.json      # Extension configuration (Manifest V3)
├── background.js      # Intercepts X responses, context menu, and downloads
├── resolver.js        # Extracts MP4s from X's API and queries FixTweet as a fallback
├── content.js         # Detects the video under the cursor and its tweet
├── viewer.html        # Page that displays the converted GIF
├── viewer.js          # Converts a GIF's MP4 into a .gif file
├── icons/             # Extension icons
└── vendor/
    ├── gifenc.esm.js  # GIF encoder
    └── GIFENC-LICENSE.md
```

## Building the package

To generate the `.zip` you upload to Firefox Add-ons, compress the **contents** of the folder (not the folder itself), so that `manifest.json` sits at the root of the zip:

```bash
zip -r -X x-media-downloader.zip manifest.json resolver.js background.js content.js viewer.html viewer.js icons vendor
```

> **Important:** the extension ID (`browser_specific_settings.gecko.id` in `manifest.json`) must be unique and must stay the same across all versions.

## Disclaimer

This project is **not affiliated with, endorsed by, or sponsored by X Corp.** "X" and "Twitter" are trademarks of their respective owners.

Only download content you have the right to save. Respect creators' copyrights and X's terms of service. You are responsible for how you use this tool.

## Credits

- [gifenc](https://github.com/mattdesl/gifenc) by Matt DesLauriers, MIT license.
- [FixTweet / FxTwitter](https://github.com/FixTweet/FxTwitter) as a fallback service.

## License

Choose and add your project's license here (for example, MIT) and add a `LICENSE` file to the repository.
