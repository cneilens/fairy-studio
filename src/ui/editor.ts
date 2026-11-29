import { OFF } from '../protocol/colour';
import { Store, decodeFrame, encodeFrame } from '../store/store';

export interface EditorState {
  width: number;
  height: number;
  frames: Uint8Array[];
  current: number;
  fps: number;
  name: string;
  designId?: string;
}

const blankFrame = (w: number, h: number) => new Uint8Array(w * h).fill(OFF);

function loadDraft(): EditorState {
  try {
    const d = JSON.parse(localStorage.getItem('fairy.draft') ?? '');
    return { ...d, frames: d.frames.map(decodeFrame) };
  } catch {
    return { width: 20, height: 20, frames: [blankFrame(20, 20)], current: 0, fps: 4, name: 'Untitled' };
  }
}

export const editor = new Store<EditorState>(loadDraft());

let saveTimer: ReturnType<typeof setTimeout> | undefined;
editor.subscribe(() => {
  clearTimeout(saveTimer);
  saveTimer = setTimeout(() => {
    const s = editor.get();
    try {
      localStorage.setItem('fairy.draft', JSON.stringify({ ...s, frames: s.frames.map(encodeFrame) }));
    } catch {
      /* ignore */
    }
  }, 500);
});

const undoStack: Uint8Array[][] = [];
const redoStack: Uint8Array[][] = [];

/** Call before a user edit so it can be undone. */
export function checkpoint() {
  undoStack.push(editor.get().frames.map((f) => f.slice()));
  if (undoStack.length > 100) undoStack.shift();
  redoStack.length = 0;
}

export function undo() {
  const prev = undoStack.pop();
  if (!prev) return;
  redoStack.push(editor.get().frames);
  editor.set((s) => ({ ...s, frames: prev, current: Math.min(s.current, prev.length - 1) }));
}

export function redo() {
  const next = redoStack.pop();
  if (!next) return;
  undoStack.push(editor.get().frames);
  editor.set((s) => ({ ...s, frames: next, current: Math.min(s.current, next.length - 1) }));
}

function updateFrame(fn: (f: Uint8Array, w: number, h: number) => void) {
  editor.set((s) => {
    const frames = s.frames.slice();
    const f = frames[s.current].slice();
    fn(f, s.width, s.height);
    frames[s.current] = f;
    return { ...s, frames };
  });
}

export function setPixels(points: [number, number][], colour: number) {
  updateFrame((f, w, h) => {
    for (const [x, y] of points) if (x >= 0 && y >= 0 && x < w && y < h) f[y * w + x] = colour;
  });
}

export function floodFill(x: number, y: number, colour: number) {
  updateFrame((f, w, h) => {
    const target = f[y * w + x];
    if (target === colour) return;
    const stack = [[x, y]];
    while (stack.length) {
      const [cx, cy] = stack.pop()!;
      if (cx < 0 || cy < 0 || cx >= w || cy >= h || f[cy * w + cx] !== target) continue;
      f[cy * w + cx] = colour;
      stack.push([cx + 1, cy], [cx - 1, cy], [cx, cy + 1], [cx, cy - 1]);
    }
  });
}

export function fillFrame(colour: number) {
  checkpoint();
  updateFrame((f) => f.fill(colour));
}

export function shiftFrame(dx: number, dy: number) {
  checkpoint();
  updateFrame((f, w, h) => {
    const src = f.slice();
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) f[y * w + x] = src[((y - dy + h) % h) * w + ((x - dx + w) % w)];
  });
}

export function flipFrame(horizontal: boolean) {
  checkpoint();
  updateFrame((f, w, h) => {
    const src = f.slice();
    for (let y = 0; y < h; y++)
      for (let x = 0; x < w; x++) f[y * w + x] = horizontal ? src[y * w + (w - 1 - x)] : src[(h - 1 - y) * w + x];
  });
}

/** Replaces one colour with another in every frame. */
export function swapColour(from: number, to: number) {
  checkpoint();
  editor.set((s) => ({ ...s, frames: s.frames.map((f) => f.map((b) => (b === from ? to : b))) }));
}

export function addFrame(duplicate: boolean) {
  checkpoint();
  editor.set((s) => {
    const frames = s.frames.slice();
    frames.splice(s.current + 1, 0, duplicate ? s.frames[s.current].slice() : blankFrame(s.width, s.height));
    return { ...s, frames, current: s.current + 1 };
  });
}

export function deleteFrame() {
  checkpoint();
  editor.set((s) => {
    if (s.frames.length === 1) return { ...s, frames: [blankFrame(s.width, s.height)] };
    const frames = s.frames.filter((_, i) => i !== s.current);
    return { ...s, frames, current: Math.min(s.current, frames.length - 1) };
  });
}

export function moveFrame(delta: number) {
  checkpoint();
  editor.set((s) => {
    const to = s.current + delta;
    if (to < 0 || to >= s.frames.length) return s;
    const frames = s.frames.slice();
    [frames[s.current], frames[to]] = [frames[to], frames[s.current]];
    return { ...s, frames, current: to };
  });
}

/** Loads new content, e.g. a converted image or GIF. */
export function loadFrames(frames: Uint8Array[], opts: { append?: boolean; fps?: number; name?: string } = {}) {
  checkpoint();
  editor.set((s) => {
    const all = opts.append ? [...s.frames, ...frames] : frames;
    return {
      ...s,
      frames: all,
      current: opts.append ? s.frames.length : 0,
      fps: opts.fps ?? s.fps,
      name: opts.name ?? s.name,
      designId: opts.append ? s.designId : undefined,
    };
  });
}

/** Matches the editor grid to the curtain size; existing pixels stay anchored top-left. */
export function resizeEditor(width: number, height: number) {
  const s = editor.get();
  if (s.width === width && s.height === height) return;
  editor.set({
    ...s,
    width,
    height,
    frames: s.frames.map((f) => {
      const n = blankFrame(width, height);
      for (let y = 0; y < Math.min(height, s.height); y++)
        for (let x = 0; x < Math.min(width, s.width); x++) n[y * width + x] = f[y * s.width + x];
      return n;
    }),
  });
}

/** Points on a straight line, for smooth brush strokes and the line tool. */
export function linePoints(x0: number, y0: number, x1: number, y1: number): [number, number][] {
  const pts: [number, number][] = [];
  const dx = Math.abs(x1 - x0), dy = -Math.abs(y1 - y0);
  const sx = x0 < x1 ? 1 : -1, sy = y0 < y1 ? 1 : -1;
  let err = dx + dy;
  for (;;) {
    pts.push([x0, y0]);
    if (x0 === x1 && y0 === y1) break;
    const e2 = 2 * err;
    if (e2 >= dy) (err += dy), (x0 += sx);
    if (e2 <= dx) (err += dx), (y0 += sy);
  }
  return pts;
}

export function rectPoints(x0: number, y0: number, x1: number, y1: number, filled: boolean): [number, number][] {
  const pts: [number, number][] = [];
  for (let y = Math.min(y0, y1); y <= Math.max(y0, y1); y++)
    for (let x = Math.min(x0, x1); x <= Math.max(x0, x1); x++)
      if (filled || x === x0 || x === x1 || y === y0 || y === y1) pts.push([x, y]);
  return pts;
}

/** Centres a picture of any size on the editor grid, cropping edges that don't fit. */
export function fitFrame(src: ArrayLike<number>, sw: number, sh: number, w: number, h: number): Uint8Array {
  const out = blankFrame(w, h);
  const ox = Math.floor((w - sw) / 2), oy = Math.floor((h - sh) / 2);
  for (let y = 0; y < h; y++)
    for (let x = 0; x < w; x++) {
      const sx = x - ox, sy = y - oy;
      if (sx >= 0 && sy >= 0 && sx < sw && sy < sh) out[y * w + x] = src[sy * sw + sx];
    }
  return out;
}
