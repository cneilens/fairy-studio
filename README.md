# Fairy Studio

Fairy Studio is a web app for controlling Hello Fairy Bluetooth LED lights, such as LED curtains and star strings, without the vendor's phone app. It runs in Chrome or Edge on a Mac, Windows PC, Linux or Android phone, with nothing to install.

**Open it:** https://cneilens.github.io/fairy-studio/

## What it does

| Area | Features |
|---|---|
| Curtain: draw and animate | Pixel editor with brush, eraser, fill, colour picker, line and rectangle tools, brush sizes, undo/redo, shift and mirror, and recolour everywhere. Frame timeline with copy/new/reorder, faint previous frame (onion skin) and animation preview. |
| Curtain: pictures and GIFs | Drop, choose or paste a photo or animated GIF. Adjust framing, brightness cut-off, white threshold, contrast, colour boost and dithering while watching a live preview of the result. |
| Curtain: text | Send text in the light's own font, or draw text in any computer font as an editable animation. |
| Curtain: sending | **Upload** stores the design on the light, so it keeps playing after you disconnect. **Play live** streams any number of frames at any speed while the tab is open. **Paint directly** shows each brush stroke on the curtain as you draw. |
| Stars: custom patterns | Chase, stripes, rainbow, twinkle, alternate, colour cycle, comet and fill, plus tree styles (cascade, spin, rise, starburst) for star-topper lights with hanging strands. Previews show the real shape. Play live or upload. |
| Examples | About 240 ready-made designs for Christmas (including Santa, reindeer and elves), New Year, Halloween and Thanksgiving: at least 20 still and 20 animated per holiday for the 20 × 20 curtain, and for the star tree at least 20 still and 20 animated for Christmas and 10 for the other holidays, with the star itself animated too. Play, upload, edit or save any of them. |
| Scenes | Set the curtain and stars together with one tap, plus all on and all off. |
| Library | Saved designs, patterns and scenes stay in the browser. Export and import them as a single JSON file. |
| Settings | Grid size and wiring for each light, a layout test pattern, LED count with a counting aid, packet size, and a raw protocol console. |

## Using it

1. Close the Hello Fairy phone app. Each light accepts only one connection at a time.
2. Open the app in Chrome or Edge and click **Connect a light**. Pick `Hello Fairy-…` in the list and repeat for each light. If a light isn't listed, use **Show all devices**; lights that don't advertise their name may appear as "Unknown or unsupported device".
3. The app guesses which light is the curtain. You can change this in **Settings**.
4. In **Settings**, set the curtain's grid size and press **Test layout**. The top-left corner should turn red and the bottom-right white. If they don't, change the size, wiring or mirroring and test again.
5. For the stars, check the shape in **Settings** (default: a 24-LED star and 9 strands of 40, 384 LEDs) and press **Test tree wiring**. The star should turn red, the first strand green, the second blue, and the top light of every strand white.

Safari and iOS can't be used because they don't support Web Bluetooth.

## Limits of the hardware

- Each LED shows one pure colour, white or off, with no per-LED dimming. The picture converter maps every pixel to one of those, and dithering can suggest shading.
- The tested controllers accept only 20-byte writes, so uploading an 800-LED frame takes a few seconds.
- Uploading many frames may exceed what a controller can store. Play live has no frame limit.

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
