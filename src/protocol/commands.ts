import { frame } from './frame';
import { OFF } from './colour';

/** One BLE write and how long to wait before the next one. */
export interface Step {
  data: Uint8Array;
  delayMs: number;
}

const step = (data: Uint8Array, delayMs = 60): Step => ({ data, delayMs });

export const CMD = {
  INFO: 0x00,
  POWER: 0x02,
  STATUS: 0x01,
  LIGHT: 0x03,
  SEGMENTS: 0x0a,
  SPEED: 0x0c,
  PIC_PARAM: 0xd0,
  LIVE_PIXEL: 0xd1,
  TEXT_PARAM: 0xd3,
  TEXT_CHAR: 0xd4,
  FRAME_STATE: 0xd7,
  PRESET_PIC: 0xd8,
  TEXT_SAVE: 0xd9,
  PIXELS: 0xda,
  TEXT_LONG: 0xdb,
  TOPPER: 0xa5,
} as const;

const clamp = (v: number, lo: number, hi: number) => Math.max(lo, Math.min(hi, Math.round(v)));
const be16 = (v: number) => [(v >> 8) & 0xff, v & 0xff];

export const info = () => frame(CMD.INFO);
export const power = (on: boolean) => frame(CMD.POWER, [on ? 1 : 0]);

/** Solid colour. Hue 0-360, saturation and value 0-1000. */
export function solidHsv(h: number, s = 1000, v = 1000): Uint8Array {
  return frame(CMD.LIGHT, [1, ...be16(clamp(h, 0, 360)), ...be16(clamp(s, 0, 1000)), ...be16(clamp(v, 10, 1000))]);
}

/**
 * Built-in scenes are encoded two ways by different controllers:
 * - `wide`: `02 SCENE V(2)` with brightness 10-1000; speed is a separate `0c` command.
 *   Confirmed on PBESL18 (curtain, fw 4.2.0) and PBESL14 (stars, fw 3.2.3) by reading status back.
 * - `bytes`: `02 SCENE BRIGHT SPEED` with brightness 0-255 and speed 0-10, as described for some 400-LED curtains.
 */
export type SceneEncoding = 'wide' | 'bytes';

/** brightness and speed are 0-100 here and scaled to each encoding. */
export function scene(n: number, brightness: number, speed: number, enc: SceneEncoding): Uint8Array {
  const id = clamp(n, 0, 255);
  if (enc === 'wide') return frame(CMD.LIGHT, [2, id, ...be16(clamp(brightness * 10, 10, 1000))]);
  return frame(CMD.LIGHT, [2, id, clamp(brightness * 2.55, 0, 255), clamp(speed / 10, 0, 10)]);
}

export const status = () => frame(CMD.STATUS);

/** Star toppers on tree lights have three modes rather than individually controllable LEDs. */
export const TOPPER_MODES = { warm: 0, colour: 1, off: 2 } as const;
export type TopperMode = keyof typeof TOPPER_MODES;
export const topperMode = (mode: TopperMode) => frame(CMD.TOPPER, [TOPPER_MODES[mode]]);
export const readTopper = () => frame(CMD.TOPPER);
export const parseTopper = (p: Uint8Array): TopperMode | undefined => (Object.keys(TOPPER_MODES) as TopperMode[]).find((k) => TOPPER_MODES[k] === p[0]);

/** Built-in pattern speed, 1-100. Sending `0c` with no payload reads the current value. */
export const sceneSpeed = (speed: number) => frame(CMD.SPEED, [clamp(speed, 1, 100)]);
export const readSpeed = () => frame(CMD.SPEED);

export interface LightStatus {
  on: boolean;
  /** 1 solid colour, 2 built-in scene (DIY pictures report scene 201). */
  mode: number;
  scene: number;
  /** 0-100 */
  brightness: number;
}

/** Parses the 8-byte reply to `01`, e.g. `00 00 00 01 02 05 00 28` = on, scene 5, 40%. */
export function parseStatus(p: Uint8Array): LightStatus | undefined {
  if (p.length < 8) return undefined;
  return { on: p[3] === 1, mode: p[4], scene: p[5], brightness: (p[6] << 8) | p[7] };
}

/** Built-in picture animations (Christmas characters etc.) selected with `d8`. */
export function presetPicture(n: number, speed: number, brightness: number): Uint8Array {
  return frame(CMD.PRESET_PIC, [1, clamp(n, 0, 255), clamp(speed, 0, 100), 0, clamp(brightness, 0, 100)]);
}

export enum Direction {
  Static = 0,
  Up = 1,
  Down = 2,
  Left = 3,
  Right = 4,
  Flash = 5,
  Breath = 6,
}

export enum PicKind {
  Edit = 0,
  ShowStatic = 1,
  RunAnimation = 2,
  NewStatic = 3,
  Save = 4,
  HueMode = 6,
  NewAnimation = 7,
}

export const picParam = (direction: number, brightness: number, speed: number, kind: PicKind) =>
  frame(CMD.PIC_PARAM, [clamp(direction, 0, 6), clamp(brightness, 0, 100), clamp(speed, 0, 100), kind]);

export enum FrameState {
  New = 0,
  Edit = 1,
  Save = 2,
  Delete = 3,
}

export const frameState = (num: number, state: FrameState) => frame(CMD.FRAME_STATE, [num, state]);

/** Default write size; the vendor app requests MTU 247 and sends 242-byte packets. */
export const LARGE_PACKET = 242;
/** Smallest guaranteed BLE write (MTU 23). Some controllers, such as the star string, only accept this. */
export const SMALL_PACKET = 20;

/** LEDs that fit in one packet: each needs index(2) + colour(1); `da` also spends one byte on the frame number. */
export const ledsPerPacket = (maxPacket: number, frameByte: boolean) =>
  Math.max(1, Math.floor((Math.min(maxPacket, 259) - 4 - (frameByte ? 1 : 0)) / 3));

/** `da` packets that store one frame (all LEDs) on the controller. */
export function pixelPackets(frameNum: number, colours: ArrayLike<number>, maxPacket = LARGE_PACKET): Uint8Array[] {
  const per = ledsPerPacket(maxPacket, true);
  const out: Uint8Array[] = [];
  for (let i = 0; i < colours.length; i += per) {
    const body = [frameNum];
    for (let led = i; led < Math.min(i + per, colours.length); led++) body.push(...be16(led), colours[led]);
    out.push(frame(CMD.PIXELS, body));
  }
  return out;
}

export interface UploadOptions {
  speed: number;
  direction: Direction;
  brightness: number;
  maxPacket?: number;
  /** Gap after each pixel packet. The star light silently drops packets that arrive too quickly. */
  pixelDelayMs?: number;
  /**
   * Send the "hue mode" step first. The curtain needs it; the star light (PBESL14) drops its connection when it
   * gets it, and the vendor app never sends it to star lights.
   */
  hueModeStep?: boolean;
}

/**
 * Stores and plays a picture (one frame) or animation (several frames) on the controller.
 * Mirrors the vendor app's sequence; the result survives disconnecting.
 */
export function uploadSequence(frames: ArrayLike<number>[], o: UploadOptions): Step[] {
  const { speed, direction, brightness } = o;
  const maxPacket = o.maxPacket ?? LARGE_PACKET;
  const still = frames.length === 1;
  const pixelDelay = o.pixelDelayMs ?? (maxPacket <= SMALL_PACKET ? SMALL_PACKET_DELAY_MS : 50);
  const out: Step[] = o.hueModeStep === false ? [] : [step(picParam(still ? direction : 0, brightness, speed, PicKind.HueMode), 100)];
  out.push(step(picParam(0, brightness, speed, still ? PicKind.NewStatic : PicKind.NewAnimation), 100));
  if (!still) out.push(step(frameState(1, FrameState.New), 100));
  out.push(step(picParam(0, brightness, speed, PicKind.Edit), 100));
  frames.forEach((f, i) => {
    if (i) out.push(step(frameState(i, FrameState.Save), 100), step(frameState(i + 1, FrameState.New), 100));
    for (const p of pixelPackets(i + 1, f, maxPacket)) out.push(step(p, pixelDelay));
  });
  if (!still) out.push(step(frameState(frames.length, FrameState.Save), 100));
  const runDir = still ? direction : Direction.Up;
  out.push(step(picParam(runDir, brightness, speed, PicKind.Save), 300));
  out.push(step(picParam(runDir, brightness, speed, still ? PicKind.ShowStatic : PicKind.RunAnimation), 100));
  return out;
}

/**
 * Stored animations show each frame for about 38.5 ms × (101 − speed). Measured on the 8D1A star light by
 * counting colour changes: speed 50 ≈ 0.45/s, 75 ≈ 1/s, 85 ≈ 1.6/s, 100 too fast to count.
 */
export const STORED_FRAME_MS = 38.5;
export const storedSpeedFor = (fps: number) => Math.min(100, Math.max(1, Math.round(101 - 1000 / (STORED_FRAME_MS * fps))));
export const storedFps = (speed: number) => 1000 / (STORED_FRAME_MS * (101 - speed));
/** Restarts the stored animation at a new speed, without uploading it again. */
export const runStored = (speed: number, brightness: number): Step[] => [step(picParam(Direction.Up, brightness, speed, PicKind.RunAnimation), 50)];
/** Rough upload time, from the per-packet and per-frame delays in uploadSequence with 20-byte packets. */
export const uploadSeconds = (frames: number, leds: number, pixelDelayMs = STAR_PIXEL_DELAY_MS) =>
  (frames * (Math.ceil(leds / ledsPerPacket(SMALL_PACKET, true)) * pixelDelayMs + 200) + 700) / 1000;
/** Gap between 20-byte `da` upload packets; 25 ms caused controllers to silently drop packets. */
export const SMALL_PACKET_DELAY_MS = 60;
export const STAR_PIXEL_DELAY_MS = SMALL_PACKET_DELAY_MS;
/** Gap between 20-byte live `d1` packets so streaming does not overrun the controller's BLE buffer. */
export const LIVE_PIXEL_DELAY_MS = 25;
/** The vendor app's DIY animation editor stops at 5 frames; curtains can raise this in Settings after testing. */
export const DEFAULT_MAX_UPLOAD_FRAMES = 5;

/** Evenly samples an animation down to at most `max` frames so it fits in controller memory. */
export function fitFrames<T>(frames: T[], max: number): T[] {
  const limit = Math.max(1, Math.floor(max));
  if (frames.length <= limit) return frames;
  return Array.from({ length: limit }, (_, i) => frames[Math.floor((i * frames.length) / limit)]);
}

/** Puts the controller into live drawing mode (blank canvas, pixels show as soon as they arrive). */
export function enterLive(brightness = 100): Step[] {
  return [
    step(picParam(0, brightness, 100, PicKind.NewStatic), 80),
    step(picParam(0, brightness, 100, PicKind.Edit), 80),
  ];
}

export interface PixelUpdate {
  index: number;
  colour: number;
}

/** `d1` packets that light pixels immediately while in live mode. */
export function livePixels(updates: PixelUpdate[], maxPacket = SMALL_PACKET): Uint8Array[] {
  const per = ledsPerPacket(maxPacket, false);
  const out: Uint8Array[] = [];
  for (let i = 0; i < updates.length; i += per) {
    out.push(frame(CMD.LIVE_PIXEL, updates.slice(i, i + per).flatMap((u) => [...be16(u.index), u.colour])));
  }
  return out;
}

/** Pixels that differ between two frames, for streaming animation with minimal traffic. */
export function diff(prev: ArrayLike<number> | undefined, next: ArrayLike<number>): PixelUpdate[] {
  const out: PixelUpdate[] = [];
  for (let i = 0; i < next.length; i++) if (!prev || prev[i] !== next[i]) out.push({ index: i, colour: next[i] });
  return out;
}

export const TEXT_MODES = {
  static: 0,
  up: 1,
  down: 2,
  left: 3,
  right: 4,
  flash: 5,
  breath: 6,
  'up-loop': 7,
  'down-loop': 8,
  'left-loop': 9,
  'right-loop': 10,
  jump: 11,
} as const;
export type TextMode = keyof typeof TEXT_MODES;
export const MAX_TEXT = 40;

export interface TextOptions {
  mode: TextMode;
  speed: number;
  brightness: number;
  /** One hue byte for all characters, or one per character (repeats). */
  colours: number[];
  background?: number;
  /** 1-6 saves the text in that slot on the controller. */
  slot?: number;
  maxPacket?: number;
}

/** Text drawn by the controller's built-in font (ASCII only). */
export function textSequence(text: string, o: TextOptions): Step[] {
  const t = text.slice(0, MAX_TEXT);
  if (/[^\x20-\x7e]/.test(t)) throw new Error('Only plain ASCII characters are supported by the light’s font');
  const colours = o.colours.length ? o.colours : [0];
  const col = (i: number) => colours[i % colours.length];
  const out: Step[] = [
    step(frame(CMD.TEXT_PARAM, [TEXT_MODES[o.mode], clamp(o.brightness, 0, 100), clamp(o.speed, 0, 100), o.background ?? OFF]), 100),
    step(frame(CMD.TEXT_CHAR, [21, t.length, 0]), 100),
  ];
  const maxPacket = o.maxPacket ?? LARGE_PACKET;
  if (t.length <= 20 || maxPacket <= SMALL_PACKET) {
    for (let i = 0; i < t.length; i++) out.push(step(frame(CMD.TEXT_CHAR, [i + 1, t.charCodeAt(i), col(i)]), 100));
  } else {
    const per = ledsPerPacket(maxPacket, true);
    for (let start = 0; start < t.length; start += per) {
      const body = [t.length];
      for (let j = start; j < Math.min(start + per, t.length); j++) body.push(Math.min(j + 1, MAX_TEXT), t.charCodeAt(j), col(j));
      out.push(step(frame(CMD.TEXT_LONG, body), 100));
    }
  }
  if (o.slot) out.push(step(frame(CMD.TEXT_SAVE, [o.slot, 2]), 200));
  return out;
}
