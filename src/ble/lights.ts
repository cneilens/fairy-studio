import { Cancelled, FairyDevice } from './device';
import { Store, Role, LightAction, profileFor, profiles, updateProfile, library, decodeFrame, Design, guessRole } from '../store/store';
import { OFF } from '../protocol/colour';
import {
  DEFAULT_MAX_UPLOAD_FRAMES,
  Direction,
  LARGE_PACKET,
  LIVE_PIXEL_DELAY_MS,
  SMALL_PACKET,
  Step,
  diff,
  enterLive,
  fitFrames,
  livePixels,
  power,
  runStored,
  STAR_PIXEL_DELAY_MS,
  storedSpeedFor,
  scene,
  sceneSpeed,
  solidHsv,
  textSequence,
  uploadSequence,
} from '../protocol/commands';
import { toLedOrder } from '../protocol/layout';
import { TreeLayout, fitTree, inferTree, toStrandOrder, treeCount } from '../protocol/tree';

export const devices = new Store<FairyDevice[]>([]);
/** Bumped whenever any device changes so views re-render. */
export const deviceTick = new Store(0);

function track(d: FairyDevice) {
  if (devices.get().some((x) => x.id === d.id)) return devices.get().find((x) => x.id === d.id)!;
  d.addEventListener('change', () => {
    if (d.info?.model && !profileExists(d.name)) updateProfile(d.name, { role: guessRole(d.name, d.info.model) });
    deviceTick.set((n) => n + 1);
  });
  d.addEventListener('log', () => deviceTick.set((n) => n + 1));
  devices.set((l) => [...l, d]);
  return d;
}

const profileExists = (name: string) => name in profiles.get();

export async function addDevice(showAll = false) {
  const d = track(await FairyDevice.request(showAll));
  try {
    await d.connect();
  } catch (e) {
    removeDevice(d);
    throw new Error(`That device isn't a Hello Fairy light, or it's busy (close the phone app). ${(e as Error).message}`);
  }
  return d;
}

export async function reconnectRemembered() {
  for (const d of await FairyDevice.remembered()) {
    const t = track(d);
    t.connect().catch(() => undefined);
  }
}

export function removeDevice(d: FairyDevice) {
  stopLive(d);
  d.disconnect();
  devices.set((l) => l.filter((x) => x !== d));
}

/** Which star light the Stars tab controls: one light's name, or 'all'. */
export const starTarget = new Store<{ name: string }>({ name: 'all' }, 'fairy.starTarget');

export const starLights = () => devices.get().filter((d) => profileFor(d.name, d.info?.model).role === 'star');

/** The star lights the Stars tab sends to: the chosen one, or all of them. */
export function starTargets(): FairyDevice[] {
  const all = starLights();
  const t = starTarget.get().name;
  const chosen = t === 'all' ? all : all.filter((d) => d.name === t);
  return chosen.length ? chosen : all;
}

/** Runs an action on every targeted, connected star light at once. `first` is true for one of them, for progress reporting. */
export function forStars(fn: (d: FairyDevice, first: boolean) => Promise<unknown> | void, targets = starTargets()) {
  const ds = targets.filter((d) => d.status === 'connected');
  if (!ds.length) return Promise.reject(new Error('No star light connected'));
  // Let every light finish even if one fails, then report the ones that failed.
  return Promise.allSettled(ds.map(async (d, i) => fn(d, i === 0))).then((rs) => {
    const failed = rs.flatMap((r, i) => (r.status === 'rejected' ? [`${ds[i].name.replace('Hello Fairy-', '')}: ${(r.reason as Error)?.message ?? r.reason}`] : []));
    if (failed.length) throw new Error(failed.join(' · '));
  });
}

/** Fits star frames drawn for one tree onto a light's own tree, then keeps only the strands for sending. */
export function starFrames(d: FairyDevice, frames: Uint8Array[], from?: TreeLayout): Uint8Array[] {
  const t = profileFor(d.name, d.info?.model).tree;
  if (!t) return frames;
  return frames.map((f) => toStrandOrder(t, from && f.length === treeCount(from) ? fitTree(from, t, f) : f));
}

export function deviceFor(role: Role): FairyDevice | undefined {
  const all = role === 'star' ? starTargets() : devices.get().filter((d) => profileFor(d.name).role === role);
  return all.find((d) => d.status === 'connected') ?? all[0];
}

export function packetSize(d: FairyDevice): number {
  const p = profileFor(d.name, d.info?.model).packet;
  return p === 'small' ? SMALL_PACKET : p === 'large' ? LARGE_PACKET : d.maxPacket;
}

/**
 * Builds packets for the light's packet size and sends them. If a large write is rejected,
 * the device drops to 20-byte packets and the sequence is rebuilt and sent once more.
 */
export async function sendBuilt(
  d: FairyDevice,
  build: (maxPacket: number) => Step[],
  opts: { replace?: boolean; onProgress?: (done: number, total: number) => void; stopLive?: boolean } = {},
) {
  if (opts.stopLive !== false) stopLive(d);
  const size = packetSize(d);
  try {
    await d.send(build(size), opts);
  } catch (e) {
    if (e instanceof Cancelled) return;
    if (packetSize(d) < size) {
      await d.send(build(packetSize(d)), opts);
      return;
    }
    throw e;
  }
}

/** Streams frames from the app with `d1` updates, sending only pixels that change. */
/** Measured time to send one live-pixel packet, per light. Saved so previews know before the first play. */
export const packetTiming = new Store<Record<string, number>>({}, 'fairy.packetMs');
/** Assumed until a light has been timed: paced at LIVE_PIXEL_DELAY_MS per 20-byte write so the controller keeps up. */
export const DEFAULT_PACKET_MS = LIVE_PIXEL_DELAY_MS;

const msPerPacket = (name?: string) => (name && packetTiming.get()[name]) || DEFAULT_PACKET_MS;
const LEDS_PER_LIVE_PACKET = Math.floor((SMALL_PACKET - 4) / 3);

/** Packets each frame needs when streamed, counting only the lights that change from the frame before. */
export function packetsPerFrame(frames: ArrayLike<number>[], skip?: (i: number) => boolean) {
  return frames.map((f, n) => {
    const prev = frames.length > 1 ? frames[(n - 1 + frames.length) % frames.length] : undefined;
    let changed = 0;
    for (let i = 0; i < f.length; i++) if (!skip?.(i) && (!prev || prev[i] !== f[i])) changed++;
    return Math.ceil(changed / LEDS_PER_LIVE_PACKET);
  });
}

/**
 * The steady speed a streamed animation can really reach. Bluetooth only carries a few lights per packet,
 * so busy frames take longer; every frame is held for as long as the busiest one so the speed stays even.
 */
export function liveFps(frames: ArrayLike<number>[], fps: number, deviceName?: string, skip?: (i: number) => boolean) {
  if (frames.length < 2) return fps;
  const worst = Math.max(...packetsPerFrame(frames, skip));
  const periodMs = Math.max(1000 / fps, worst * msPerPacket(deviceName));
  return 1000 / periodMs;
}

class LivePlayer {
  private running = false;
  constructor(private d: FairyDevice) {}
  async play(frames: Uint8Array[], fps: number, brightness: number, loop = true) {
    this.running = true;
    const d = this.d;
    // Keep the screen/tab awake while streaming so Chrome doesn't throttle timers mid-animation.
    let wake: { release: () => Promise<void> } | undefined;
    try {
      wake = await (navigator as Navigator & { wakeLock?: { request: (t: 'screen') => Promise<{ release: () => Promise<void> }> } }).wakeLock?.request('screen');
    } catch {
      /* Wake Lock is optional and may be unavailable or denied */
    }
    try {
      await d.send(enterLive(brightness), { replace: true });
      const counts = packetsPerFrame(frames);
      const worst = Math.max(...counts);
      // enterLive starts with a blank canvas, so frame 1 only needs to send lit pixels.
      let prev: Uint8Array | undefined = frames[0] ? new Uint8Array(frames[0].length).fill(OFF) : undefined;
      let i = 0;
      while (this.running && d.status === 'connected') {
        const started = performance.now();
        const next = frames[i];
        const packets = livePixels(diff(prev, next), packetSize(d));
        try {
          await d.send(packets.map((data) => ({ data, delayMs: LIVE_PIXEL_DELAY_MS })));
        } catch (e) {
          if (e instanceof Cancelled) break;
          throw e;
        }
        const took = performance.now() - started;
        // Learn how fast this light really takes packets, ignoring tiny frames where timer noise dominates.
        if (packets.length >= 8) {
          const old = msPerPacket(d.name);
          packetTiming.set((t) => ({ ...t, [d.name]: Math.round((old * 0.7 + (took / packets.length) * 0.3) * 10) / 10 }));
        }
        prev = next;
        i++;
        if (i >= frames.length) {
          if (!loop || frames.length === 1) break;
          i = 0;
        }
        // Hold every frame for the same time: the wanted speed, or the busiest frame's send time if that's longer.
        const period = Math.max(1000 / fps, worst * msPerPacket(d.name));
        const wait = period - (performance.now() - started);
        if (wait > 0) await new Promise((r) => setTimeout(r, wait));
      }
    } finally {
      this.running = false;
      void wake?.release().catch(() => undefined);
    }
  }
  stop() {
    this.running = false;
  }
}

const players = new Map<FairyDevice, LivePlayer>();

export function stopLive(d: FairyDevice) {
  players.get(d)?.stop();
  players.delete(d);
}

export function playLive(
  d: FairyDevice,
  frames: Uint8Array[],
  fps: number,
  brightness: number,
  loop = true,
  onError?: (err: Error) => void,
) {
  stopLive(d);
  d.cancel();
  const p = new LivePlayer(d);
  players.set(d, p);
  const done = p.play(frames, fps, brightness, loop);
  if (onError) done.catch((e) => onError(e instanceof Error ? e : new Error(String(e))));
  return done;
}

/**
 * Stores a picture or animation on a curtain, checking it responds first and fitting long animations
 * to the curtain's configured `maxUploadFrames` limit so it does not overflow controller memory.
 */
export async function uploadCurtain(
  d: FairyDevice,
  frames: Uint8Array[],
  opts: {
    speed?: number;
    fps?: number;
    direction?: Direction;
    brightness: number;
    maxFrames?: number;
    onProgress?: (done: number, total: number) => void;
  },
) {
  stopLive(d);
  await d.requestInfo(2500).catch(() => {
    throw new Error("The curtain isn't answering. Move the computer closer or reconnect it in Settings.");
  });
  const limit = opts.maxFrames ?? profileFor(d.name, d.info?.model).maxUploadFrames ?? DEFAULT_MAX_UPLOAD_FRAMES;
  const fitted = fitFrames(frames, limit);
  // If we sampled down frames, scale fps proportionally so the loop takes the same real-world time.
  const speed =
    opts.speed ??
    (fitted.length === 1 ? 50 : storedSpeedFor(Math.max(0.25, (opts.fps ?? 4) * (fitted.length / frames.length))));
  await sendBuilt(
    d,
    (max) => [
      { data: power(true), delayMs: 80 },
      ...uploadSequence(fitted, { speed, direction: opts.direction ?? Direction.Static, brightness: opts.brightness, maxPacket: max }),
    ],
    { replace: true, onProgress: opts.onProgress },
  );
  return { sent: fitted.length, original: frames.length };
}

/** What each light is playing from its own memory, so speed sliders can retune it without another upload. */
export const storedNow = new Store<Record<string, { id: string; fps: number }>>({});

/**
 * Stores frames on the light, which then plays them by itself at an exact, steady speed.
 * Used for the star light, which can't keep up with frames streamed from the browser.
 */
export async function storeOnLight(d: FairyDevice, id: string, frames: Uint8Array[], fps: number, brightness: number, onProgress?: (done: number, total: number) => void) {
  stopLive(d);
  // Bluetooth writes aren't acknowledged, so a light that has drifted out of range would silently ignore a long upload. Check it answers first.
  await d.requestInfo(2500).catch(() => {
    throw new Error("isn't answering. It's probably at the edge of Bluetooth range: move the computer closer, then reconnect it in Settings.");
  });
  const still = frames.length === 1;
  await sendBuilt(
    d,
    (max) => [
      { data: power(true), delayMs: 80 },
      // PBESL14 (8D1A) ignores D0 uploads while in solid colour mode; leave solid mode first.
      { data: scene(1, brightness, 50, 'wide'), delayMs: 120 },
      ...uploadSequence(frames, { speed: still ? 50 : storedSpeedFor(fps), direction: Direction.Static, brightness, maxPacket: max, pixelDelayMs: STAR_PIXEL_DELAY_MS, hueModeStep: false }),
    ],
    { replace: true, onProgress },
  );
  storedNow.set((s) => ({ ...s, [d.name]: { id, fps } }));
}

/** Changes the speed of the animation already stored on the light. */
export function setStoredSpeed(d: FairyDevice, fps: number, brightness: number) {
  const cur = storedNow.get()[d.name];
  if (!cur) return;
  storedNow.set((s) => ({ ...s, [d.name]: { ...cur, fps } }));
  return d.send(runStored(storedSpeedFor(fps), brightness), { replace: true }).catch(() => undefined);
}

/** Converts a design's stored frames into LED order for the given device. */
export function designFrames(design: Design, d: FairyDevice): Uint8Array[] {
  const prof = profileFor(d.name, d.info?.model);
  const frames = design.frames.map(decodeFrame);
  if (design.kind === 'pattern') {
    // Star patterns are stored with the star on top; they're fitted to this light's tree and only the strands are sent.
    const t = prof.tree;
    const from = design.tree ?? inferTree(design.width);
    if (t && from && treeCount(from) === design.width) return frames.map((f) => toStrandOrder(t, fitTree(from, t, f)));
    return t && design.width === treeCount(t) ? frames.map((f) => toStrandOrder(t, f)) : frames;
  }
  const l = prof.layout;
  if (design.width !== l.width || design.height !== l.height) {
    throw new Error(`This design is ${design.width}×${design.height} but the light is set up as ${l.width}×${l.height}`);
  }
  return frames.map((f) => toLedOrder(l, f));
}

export async function runAction(d: FairyDevice, a: LightAction) {
  switch (a.type) {
    case 'off':
      return sendBuilt(d, () => [{ data: power(false), delayMs: 50 }], { replace: true });
    case 'colour':
      return sendBuilt(
        d,
        () => [
          { data: power(true), delayMs: 80 },
          { data: solidHsv(a.hue, a.saturation * 10, a.brightness * 10), delayMs: 50 },
        ],
        { replace: true },
      );
    case 'builtin':
      return sendBuilt(
        d,
        () => [
          { data: power(true), delayMs: 80 },
          { data: scene(a.scene, a.brightness, a.speed, 'wide'), delayMs: 80 },
          { data: sceneSpeed(a.speed), delayMs: 50 },
        ],
        { replace: true },
      );
    case 'text':
      return sendBuilt(
        d,
        (max) => [{ data: power(true), delayMs: 80 }, ...textSequence(a.text, { ...a, maxPacket: max })],
        { replace: true },
      );
    case 'design': {
      const design = library.get().designs.find((x) => x.id === a.designId);
      if (!design) throw new Error('That design has been deleted');
      const frames = designFrames(design, d);
      // Star patterns always play from the light's memory: it keeps exact time, unlike streaming.
      if (design.kind === 'pattern') return storeOnLight(d, `design:${design.id}`, frames, design.fps, a.brightness);
      if (a.play === 'live' && frames.length > 1) {
        await d.send([{ data: power(true), delayMs: 80 }], { replace: true });
        void playLive(d, frames, design.fps, a.brightness);
        return;
      }
      await uploadCurtain(d, frames, { speed: a.speed, direction: a.direction, brightness: a.brightness });
      return;
    }
  }
}
