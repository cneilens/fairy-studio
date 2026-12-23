# Hello Fairy Bluetooth protocol

This document describes how Fairy Studio talks to Hello Fairy LED lights over Bluetooth Low Energy (BLE). It records which parts were confirmed on real hardware and which come from other people's notes, so anyone changing the app knows how much to trust each detail.

## Summary

Hello Fairy controllers accept short binary commands on a single BLE characteristic and reply on another. Every message uses the same envelope: `AA TYPE LEN payload… SUM`. Two lights were tested directly:

| Light | Advertised name | Model | Firmware | Write size |
|---|---|---|---|---|
| LED curtain | `Hello Fairy-28E2` | `PBESL18` | 4.2.0 | 20 bytes |
| LED stars | `Hello Fairy-8D1A` | `PBESL14` | 3.2.3 | 20 bytes |

The most important practical finding is the **write size**. Both controllers negotiate the smallest BLE packet size (an ATT MTU of 23 bytes), so each write must be 20 bytes or less. Earlier notes describe 242-byte picture packets, which only work on controllers that accept a larger MTU. Fairy Studio therefore sends 20-byte packets by default.

## Sources and how claims were checked

| Label | Meaning |
|---|---|
| **Verified** | Sent to the lights listed above from a Mac, and the light's reply or status read-back confirmed the effect. |
| **Vendor app** | Read from the vendor Android app (`com.hsr.hellofairy1`) after decompiling it with jadx. Not every path was run on hardware. |
| **Reported** | Described by [Craterbrain/fairy-lights](https://github.com/Craterbrain/fairy-lights) (`PROTOCOL.md`, a 40 × 20 `BSL84` curtain) or [yamatt/curtains](https://github.com/yamatt/curtains) (`NOTES.md`, a 400-LED curtain). |

Verification could only use the light's own replies. Nobody watched the lights during testing, so "verified" means the controller accepted the command and reported the expected state, not that the picture looked right.

## Connection

| Item | Value | Source |
|---|---|---|
| Service | `49535343-fe7d-4ae5-8fa9-9fafd205e455` (Microchip "transparent UART") | Verified |
| Write (without response) | `49535343-8841-43f4-a8d4-ecbe34729bb3` | Verified |
| Notifications | `49535343-1e4d-4bd9-ba61-23c647249616` | Verified |
| Second service | `5833ff01-9b8b-5191-6142-22a4536ef123` (unused by the app) | Verified (present) |
| Connections | One at a time; close the phone app first | Reported |

The tested lights do **not** put their name or the main service in their advertisement (verified: no local name is advertised; "Hello Fairy-…" is only known after connecting). Instead each advertises its own service UUID, `49535343-XXXX-YYYY-5348-9FAFD205E455`, where `XXXX` is the name suffix with its two bytes swapped (`1A8D` for `8D1A`, `E228` for `28E2`) and `YYYY` differs by product (`0253` stars, `0752` curtain). Chrome's device chooser can only match exact UUIDs, so the app lists these two; other lights need **Show all devices**.

## Message envelope

```
AA  TYPE  LEN  payload (LEN bytes)  SUM
```

`SUM` is the low byte of the sum of every earlier byte, including `AA`. For example, power on is `AA 02 01 01 AE` because `0xAA + 0x02 + 0x01 + 0x01 = 0xAE`.

Many commands are acknowledged with an empty reply of the same type, such as `AA 03 00 AD`. Pixel packets (`d1`, `da`) are not acknowledged. Several replies can arrive in one notification, so the parser must walk the buffer frame by frame.

## Commands

### Information and status

| Type | Send | Reply | Source |
|---|---|---|---|
| `00` | nothing | ASCII firmware (5 characters) then model, e.g. `3.2.3PBESL14`. Newer firmware appends LED count and grid data after byte 20. | Verified; extended form from vendor app |
| `01` | nothing | 8 bytes: `? ? ? POWER MODE SCENE BRIGHT(2)`. Mode 2 is a built-in scene. Scene 200 is text and 201 is a DIY picture. Brightness is 0-100. | Verified |
| `0a` | nothing | `CURRENT VALUE`; the curtain replied `14 01` (20). The vendor app calls this "LED number of segments". | Verified (meaning partly unknown) |
| `0c` | nothing to read, or 1 byte to set | Built-in pattern speed, 1-100 | Verified read/write; vendor app names it `Set_Get_SceneSpeed` |

Example status reply after selecting scene 5 at 40%:

```
AA 01 08  01 FF FF 01 02 05 00 28  E2
                   │  │  │  └──┴── brightness 40
                   │  │  └──────── scene 5
                   │  └─────────── mode 2 (built-in scene)
                   └────────────── power on
```

### Power, colour and built-in patterns

| Type | Payload | Meaning | Source |
|---|---|---|---|
| `02` | `01` / `00` | Power on / off | Verified |
| `03` | `01 H(2) S(2) V(2)` | Solid colour. H 0-360, S and V 0-1000, big-endian. | Reported, matches captured bytes in tests |
| `03` | `02 SCENE V(2)` | Built-in pattern with brightness 10-1000 ("format A") | Verified: scene 5 at 400 read back as scene 5 at 40% |
| `03` | `02 SCENE BRIGHT SPEED` | "Format B" from yamatt's notes | Verified **not** to work on PBESL18 (brightness read back wrong) |
| `0c` | `SPEED` | Speed for built-in patterns, 1-100 | Verified |
| `a5` | nothing to read, or `MODE` | Star-on-top mode for tree lights: 0 warm white, 1 colour, 2 off | Read verified on PBESL14 (replied 1); vendor app names it `tree_top_star_control` |
| `d8` | `01 N SPEED 00 BRIGHT` | Built-in picture animations (curtains) | Reported |

The controllers accept any scene number, even 200, without clamping. The number of real patterns therefore can't be read from the light and has to be set in the app's settings.

### Pictures and animations (stored on the light)

| Type | Payload | Meaning |
|---|---|---|
| `d0` | `DIRECTION BRIGHT SPEED KIND` | Picture settings and steps. KIND: 0 edit, 1 show still, 2 run animation, 3 new still, 4 save, 6 one-byte colours, 7 new animation. DIRECTION: 0 still, 1 up, 2 down, 3 left, 4 right, 5 flash, 6 breathe. |
| `d7` | `FRAME STATE` | Frame bookkeeping: 0 new, 1 edit, 2 save, 3 delete |
| `da` | `FRAME {LED(2) COLOUR}…` | Pixel data for one frame |

Colours are one byte per LED: hue ÷ 2 (0-179), `FF` white, `FE` off. There is no per-LED brightness.

Upload sequence for a still picture: `d0` kind 6, `d0` kind 3, `d0` kind 0, the `da` packets, `d0` kind 4, `d0` kind 1. An animation uses kind 7 instead of 3, wraps each frame in `d7` new/save, and ends with kind 2.

With 20-byte writes, each `da` packet holds 5 LEDs. A 400-LED frame is 80 packets and an 800-LED frame is 160.

**Verified on the curtain:** a 400-LED still picture (87 writes) and a 2-frame animation (171 writes) in 20-byte packets. Every `d0` step was acknowledged, the connection stayed up, and status reported DIY mode (scene 201) afterwards. The star string switched to DIY mode too but does not acknowledge `d0`.

### Live drawing (streamed from the app)

`d0` kind 3 then `d0` kind 0 clears the picture and enters edit mode. After that, `d1` packets light LEDs immediately:

```
AA D1 LEN  {LED(2) COLOUR}…  SUM     (up to 5 LEDs per 20-byte write)
```

**Stored animation speed (star light, measured).** After a `d0`/`da` animation upload, the light plays the frames by itself, showing each one for about 38.5 ms × (101 − SPEED), where SPEED is the `d0` speed byte (1-100). Counted on the 8D1A by its owner: 50 ≈ 0.45 changes/s, 75 ≈ 1/s, 85 ≈ 1.6/s, 100 too fast to count. Sending `d0 01 BRIGHT SPEED 02` (run animation) changes the speed of the stored animation straight away, with no new upload. The light also accepted these commands with wrong checksums. Uploads need a gap of about 60 ms between `da` packets: at 25 ms the star light silently dropped some, leaving strands unlit or half-lit in stored frames.

Streaming with `d1` (below) works on the star light but runs slower than asked: Chrome can send about 5 lights per 20-byte packet faster than the light shows them. So Fairy Studio stores star animations on the light instead.

Fairy Studio uses this for live painting and for playing animations from the browser. It sends only the LEDs that changed between frames, so there's no frame limit and the speed can be set freely. **Verified** on the curtain: no disconnect, and status showed DIY mode.

### Text using the light's font

| Type | Payload |
|---|---|
| `d3` | `MODE BRIGHT SPEED BACKGROUND` |
| `d4` | `21 LENGTH 00`, then one `INDEX CHAR COLOUR` per character |
| `db` | Long-text batch form (needs larger writes) |
| `d9` | `SLOT 02` saves the text in slot 1-6 |

**Verified** on the curtain with "HELLO": every packet was acknowledged and status reported text mode (scene 200).

## LED layout

Curtain LEDs are wired down each column, then across: LED number = `x × height + y`. This comes from the reference projects. The 28E2 curtain's grid size hasn't been confirmed. The `0a` reply (20) suggests 20 LEDs per column, but that is an inference. Use **Settings → Test layout** in the app: it lights the four corners in different colours, so a wrong size or orientation is obvious.

## Unknowns

- **The 8D1A star light (PBESL14): strand drawing not working yet.** The product is a star on top plus 9 strands with about 317 programmable LEDs; the star itself only has warm white / colour / off modes. Its 8 built-in modes are combination, in waves, sequential, slo-glo, chasing/flash, slow fade, twinkle/flash and steady on. Power, solid colour, built-in scenes, speed and the star-on-top mode work, but it ignored every per-LED method tried while someone watched it: live `d1` pixels, a hue-mode `d0`/`da` picture upload and the vendor's "DIY 1" block colours (`0d`). The vendor app can draw on the strands, so it uses a method not yet identified; a Bluetooth HCI capture of the vendor app drawing would show it. The 28E2 curtain is 20 × 20 (owner confirmed).
- How many built-in patterns each light has. The controller does not clamp scene numbers.
- The meaning of the first three status bytes and of replies to `04`, `06`, `07` and `10`.
- The largest number of frames a light will store. Live playback avoids this limit.

## M9 star light (0E86PPPP)

A second star light with an `M9` controller, firmware 3.0.1 and 9 strands of 25, accepts the same commands as the PBESL14: solid colour, and `d0`/`d7`/`da` uploads of still and animated strand patterns (verified by its owner). Unlike the PBESL14, it acknowledges commands (`AA 02 00 AC` after power, `AA 03 00 AD` after colour). Its device-info reply is longer: after the `3.0.1M9` text it has extra bytes (`E1 01 01 19 00 03 06 02 03 5F 08 03 0C 00 0D 18 0E 01`) whose meaning is unknown; `19` may be the 25 LEDs per strand.

## Star light uploads: no hue-mode step

On 4 December the 8D1A star light (PBESL14) stopped accepting uploads after its owner used the vendor app with it again: after the first `d0` "hue mode" (kind 6) command it silently stopped responding, and Chrome reported a disconnect on the next write. A Bluetooth HCI capture from an Android phone showed the vendor app's DIY upload for this light is `d0` kind 3 (new picture), kind 0 (edit), `da` pixel packets, kind 4 (save), kind 1 (show), with no kind 6 step. Uploading the same way from Fairy Studio worked (verified: 10 green lights). Star uploads now leave out the kind 6 step; the curtain still sends it.

The vendor app also sends `AA 20 03 00 01 00` and `AA 05 07 …` (probably a clock sync) right after connecting; neither is needed for uploads.

**Solid colour mode blocks D0 uploads on PBESL14 (verified):** if `8D1A` is in solid colour mode (`mode = 1`), it silently ignores `D0`/`DA` uploads even without the kind 6 step. Sending a built-in scene command (`03 02 01 …`) first switches it out of solid colour mode so the upload succeeds. Fairy Studio now does this automatically before every star upload.

