# Fairy Studio

Fairy Studio is a web app for controlling Hello Fairy Bluetooth LED lights, such as LED curtains and star strings, without the vendor's phone app. It runs in Chrome or Edge on a Mac, Windows PC, Linux or Android phone, with nothing to install.

**Open it:** https://cneilens.github.io/fairy-studio/

You don't need a light to try it: every editor and the example library work without one. Connect a light when you want to send a design to it.

![The curtain editor with the Santa example loaded](docs/screenshots/curtain.png)

![The example library: about 200 holiday designs for a 20 × 20 curtain](docs/screenshots/library.png)

![The Stars tab: solid colours, the star on top, and animated patterns for the strands](docs/screenshots/stars.png)

## What it does

| Area | Features |
|---|---|
| Curtain: draw and animate | Pixel editor with brush, eraser, fill, colour picker, line and rectangle tools, brush sizes, undo/redo, shift and mirror, and recolour everywhere. Frame timeline with copy/new/reorder, faint previous frame (onion skin) and animation preview. |
| Curtain: pictures and GIFs | Drop, choose or paste a photo or animated GIF. Adjust framing, brightness cut-off, white threshold, contrast, colour boost and dithering while watching a live preview of the result. |
| Curtain: text | Send text in the light's own font, or draw text in any computer font as an editable animation. |
| Curtain: sending | **Upload** stores the design on the light, so it keeps playing after you disconnect. **Play live** streams any number of frames at any speed while the tab is open. **Paint directly** shows each brush stroke on the curtain as you draw. |
| Stars | Works with several star lights: choose one or all of them, and patterns are fitted to each light's size. On/off, one-tap holiday colours, any solid colour and brightness, the star-on-top mode (warm white, colour or off), the light's 8 built-in modes with speed and a hands-free tour, plus example patterns for the strands (Christmas has 20+ still and 20+ animated) with an animation speed control (▶ Play sends the animation to the light, which then plays it by itself at an exact speed; the slider retunes it instantly), a pattern generator, and a star pattern editor: paint lights or whole strands, rotate or slide colours, build animations frame by frame (or generate a spin or fall), set the speed, then play, upload or save. Any example or saved pattern can be opened in the editor with ✏️ Edit. |
| Examples | About 200 ready-made curtain designs for Christmas (including Santa, reindeer and elves), New Year, Halloween and Thanksgiving: at least 20 still and 20 animated per holiday for the 20 × 20 curtain. Play, upload, edit or save any of them. |
| Scenes | Set the curtain and stars together with one tap, plus all on and all off. |
| Library | Saved designs, patterns and scenes stay in the browser. Export and import them as a single JSON file. |
| Settings | Grid size and wiring for each light, a layout test pattern, LED count with a counting aid, packet size, and a raw protocol console. |

## Tested lights

Fairy Studio talks to the lights over the same Bluetooth protocol as the Hello Fairy phone app. It has been tested on these two:

| Light | Bluetooth name | Model | Size | Status |
|---|---|---|---|---|
| LED curtain | `Hello Fairy-28E2` | PBESL18 | 20 × 20 (400 LEDs) | Everything works: drawing, pictures, text, upload and live play |
| Star light (star on top + 9 strands) | `Hello Fairy-8D1A` | PBESL14, firmware 3.2.3 | 9 strands × 35 (317 LEDs) | Colours, built-in modes, star-on-top mode and stored patterns work; live streaming is slower than requested |
| Star light (star on top + 9 strands) | `Hello Fairy-0E86PPPP` | M9, firmware 3.0.1 | 9 strands × 25 (225 LEDs) | Colours and stored still and animated patterns work (same protocol as the PBESL14) |

Other lights that use the Hello Fairy app will probably connect, but their size, wiring and supported features may differ. If you try one, please [report what worked](https://github.com/cneilens/fairy-studio/issues/new?template=light-report.yml) so it can be added here.

## Getting started

You need Chrome or Edge on a Mac, Windows PC, Linux or Android phone. Safari, iPhone and iPad can't be used because they don't support Web Bluetooth.

1. Plug in the light and close the Hello Fairy app on your phone. A light accepts only one connection at a time.
2. Open https://cneilens.github.io/fairy-studio/ and click **Connect a light**. Choose `Hello Fairy-…` in Chrome's list.
3. Try a ready-made design: go to **Library**, pick a holiday and press **▶ Play** or **⬆ Upload** on any curtain design. For a star light, use the **Stars** tab.
4. To make your own, use **Curtain → Draw & animate**, **Picture or GIF** or **Text**, or the star pattern editor on the **Stars** tab.

The steps below cover setting up the size and wiring if a design looks wrong on your light.

## Using it

1. Close the Hello Fairy phone app. Each light accepts only one connection at a time.
2. Open the app in Chrome or Edge and click **Connect a light**. Pick `Hello Fairy-…` in the list and repeat for each light. If a light isn't listed, use **Show all devices**; lights that don't advertise their name may appear as "Unknown or unsupported device".
3. The app guesses which light is the curtain. You can change this in **Settings**.
4. In **Settings**, set the curtain's grid size and press **Test layout**. The top-left corner should turn red and the bottom-right white. If they don't, change the size, wiring or mirroring and test again.
5. For the star light, check its shape in **Settings** (default: 9 strands of 35 lights, about 317 in total, plus the star on top) and use **Test tree wiring** once drawing works. The star on top can only be warm white or colour.

Safari and iOS can't be used because they don't support Web Bluetooth.

## Limits of the hardware

- Each LED shows one pure colour, white or off, with no per-LED dimming. The picture converter maps every pixel to one of those, and dithering can suggest shading.
- The tested controllers accept only 20-byte writes, so uploading an 800-LED frame takes a few seconds.
- Uploading many frames may exceed what a controller can store. Play live has no frame limit.
- The star light drops packets that arrive too quickly, so uploading a star animation takes about 4 seconds per frame. Once stored, it plays at an exact speed by itself.

How the lights communicate, and which details were checked on real hardware, is documented in [PROTOCOL.md](PROTOCOL.md).

## Development

```sh
npm install
npm run dev        # http://localhost:5173 (Web Bluetooth works on localhost)
npm test           # protocol, colour, image and pattern unit tests
npm run build      # type-check and build to dist/
```

The code is organised by layer:

| Path | Contents |
|---|---|
| `src/protocol/` | Packet builders and parsers (pure, unit-tested against captured bytes) |
| `src/ble/` | Web Bluetooth connection, paced write queue, live playback |
| `src/image/` | Image and GIF conversion, text rendering, pattern generation |
| `src/store/` | Settings, library and scenes in `localStorage` |
| `src/ui/` | Preact components |

Pushing to `main` deploys to GitHub Pages through `.github/workflows/deploy.yml`.

## Credits

The protocol work builds on [Craterbrain/fairy-lights](https://github.com/Craterbrain/fairy-lights) (0BSD) and [yamatt/curtains](https://github.com/yamatt/curtains) (MIT). This project is not affiliated with the light manufacturer.
