import { ComponentChildren } from 'preact';
import { useEffect, useRef, useState } from 'preact/hooks';
import { OFF, PALETTE, WHITE, byteToCss, MAX_HUE_BYTE } from '../protocol/colour';
import { FairyDevice } from '../ble/device';
import { deviceFor, deviceTick, devices, liveFps, liveRate, packetTiming } from '../ble/lights';
import { Role, useStore, profileFor } from '../store/store';
import { TreeLayout, starOutline, treePositions } from '../protocol/tree';

export function useDevice(role: Role): FairyDevice | undefined {
  useStore(devices);
  useStore(deviceTick);
  return deviceFor(role);
}

/** Shows success or failure of an async action next to the control that started it. */
export function useAction() {
  const [state, setState] = useState<{ busy: boolean; msg?: string; error?: boolean; progress?: number }>({ busy: false });
  const run = async (label: string, fn: (progress: (done: number, total: number) => void) => Promise<unknown>) => {
    setState({ busy: true, msg: label, progress: 0 });
    try {
      await fn((d, t) => setState({ busy: true, msg: label, progress: d / t }));
      setState({ busy: false, msg: 'Done' });
      setTimeout(() => setState((s) => (s.msg === 'Done' ? { busy: false } : s)), 1500);
    } catch (e) {
      setState({ busy: false, msg: (e as Error).message, error: true });
    }
  };
  const view = state.msg ? (
    <span class={`status ${state.error ? 'error' : ''}`}>
      {state.msg}
      {state.busy && state.progress !== undefined && state.progress > 0 ? ` ${Math.round(state.progress * 100)}%` : ''}
    </span>
  ) : null;
  return { run, busy: state.busy, view };
}

export function Slider(p: { label: string; value: number; min: number; max: number; step?: number; onInput: (v: number) => void; suffix?: string }) {
  return (
    <label class="slider">
      <span>
        {p.label} <b>{p.value}{p.suffix ?? ''}</b>
      </span>
      <input type="range" min={p.min} max={p.max} step={p.step ?? 1} value={p.value} onInput={(e) => p.onInput(Number((e.target as HTMLInputElement).value))} />
    </label>
  );
}

export function Select<T extends string>(p: { label: string; value: T; options: [T, string][]; onChange: (v: T) => void }) {
  return (
    <label class="field">
      <span>{p.label}</span>
      <select value={p.value} onChange={(e) => p.onChange((e.target as HTMLSelectElement).value as T)}>
        {p.options.map(([v, l]) => (
          <option value={v}>{l}</option>
        ))}
      </select>
    </label>
  );
}

export function Toggle(p: { label: string; checked: boolean; onChange: (v: boolean) => void }) {
  return (
    <label class="toggle">
      <input type="checkbox" checked={p.checked} onChange={(e) => p.onChange((e.target as HTMLInputElement).checked)} />
      {p.label}
    </label>
  );
}

export function Card(p: { title?: string; children: ComponentChildren; actions?: ComponentChildren }) {
  return (
    <section class="card">
      {(p.title || p.actions) && (
        <header>
          <h3>{p.title}</h3>
          <div class="row">{p.actions}</div>
        </header>
      )}
      {p.children}
    </section>
  );
}

/** Picks a light colour: any hue byte, white or off. */
export function ColourPicker(p: { value: number; onChange: (b: number) => void; compact?: boolean }) {
  const bar = useRef<HTMLDivElement>(null);
  const pick = (e: PointerEvent) => {
    const r = bar.current!.getBoundingClientRect();
    const t = Math.max(0, Math.min(1, (e.clientX - r.left) / r.width));
    p.onChange(Math.round(t * MAX_HUE_BYTE));
  };
  return (
    <div class="colour-picker">
      <div
        class="hue-bar"
        ref={bar}
        onPointerDown={(e) => {
          (e.target as Element).setPointerCapture(e.pointerId);
          pick(e);
        }}
        onPointerMove={(e) => e.buttons && pick(e)}
      >
        {p.value <= MAX_HUE_BYTE && <i style={{ left: `${(p.value / MAX_HUE_BYTE) * 100}%` }} />}
      </div>
      <div class="swatches">
        {(p.compact ? [WHITE, OFF] : PALETTE).map((b) => (
          <button
            class={`swatch ${b === p.value ? 'on' : ''} ${b === OFF ? 'off' : ''}`}
            style={{ background: b === OFF ? undefined : byteToCss(b) }}
            title={b === OFF ? 'Off' : b === WHITE ? 'White' : `Hue ${b * 2}°`}
            onClick={() => p.onChange(b)}
          />
        ))}
        <span class="current" style={{ background: p.value === OFF ? '#111' : byteToCss(p.value) }} />
      </div>
    </div>
  );
}

/** Multi-colour list editor used by text and patterns. */
export function ColourList(p: { value: number[]; onChange: (v: number[]) => void; max?: number }) {
  const [sel, setSel] = useState(0);
  const i = Math.min(sel, p.value.length - 1);
  return (
    <div class="colour-list">
      <div class="row">
        {p.value.map((b, k) => (
          <button class={`swatch big ${k === i ? 'on' : ''} ${b === OFF ? 'off' : ''}`} style={{ background: b === OFF ? undefined : byteToCss(b) }} onClick={() => setSel(k)} />
        ))}
        {p.value.length < (p.max ?? 8) && (
          <button class="small" onClick={() => (p.onChange([...p.value, p.value[i] ?? 0]), setSel(p.value.length))}>
            + colour
          </button>
        )}
        {p.value.length > 1 && (
          <button class="small" onClick={() => p.onChange(p.value.filter((_, k) => k !== i))}>
            remove
          </button>
        )}
      </div>
      <ColourPicker value={p.value[i]} onChange={(b) => p.onChange(p.value.map((x, k) => (k === i ? b : x)))} />
    </div>
  );
}

/** Draws a row-major grid of hue bytes as glowing LEDs. */
export function drawGrid(c: HTMLCanvasElement, frame: ArrayLike<number>, w: number, h: number, ghost?: ArrayLike<number>, maxHeight = 640) {
  // Size from the space available, and set both CSS dimensions so the canvas is never stretched:
  // otherwise LEDs drawn on screen and the grid used for clicks drift apart.
  const parent = c.parentElement;
  const cs = parent ? getComputedStyle(parent) : undefined;
  const avail = parent ? parent.clientWidth - parseFloat(cs!.paddingLeft) - parseFloat(cs!.paddingRight) : c.clientWidth;
  const fixed = parseFloat(getComputedStyle(c).maxWidth);
  const width = Number.isFinite(fixed) ? Math.min(avail, fixed) : avail;
  const cell = Math.max(2, Math.min(width / w, maxHeight / h));
  const dpr = window.devicePixelRatio || 1;
  c.style.width = `${w * cell}px`;
  c.style.height = `${h * cell}px`;
  c.width = Math.round(w * cell * dpr);
  c.height = Math.round(h * cell * dpr);
  const ctx = c.getContext('2d')!;
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  ctx.fillStyle = '#07070c';
  ctx.fillRect(0, 0, w * cell, h * cell);
  const r = cell * 0.36;
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      const b = frame[y * w + x];
      const cx = x * cell + cell / 2, cy = y * cell + cell / 2;
      if (b === OFF || b === undefined) {
        const g = ghost?.[y * w + x];
        ctx.fillStyle = g !== undefined && g !== OFF ? byteToCss(g).replace('rgb', 'rgba').replace(')', ',0.22)') : '#1a1a24';
        ctx.beginPath();
        ctx.arc(cx, cy, r * 0.7, 0, Math.PI * 2);
        ctx.fill();
        continue;
      }
      const col = byteToCss(b);
      ctx.shadowColor = col;
      ctx.shadowBlur = cell * 0.6;
      ctx.fillStyle = col;
      ctx.beginPath();
      ctx.arc(cx, cy, r, 0, Math.PI * 2);
      ctx.fill();
      ctx.shadowBlur = 0;
    }
  }
  return cell;
}

/** Read-only animated preview of frames. */
export function Preview(p: { frames: ArrayLike<number>[]; width: number; height: number; fps: number; class?: string }) {
  const ref = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    let i = 0;
    const draw = () => p.frames.length && drawGrid(ref.current!, p.frames[i % p.frames.length], p.width, p.height);
    draw();
    if (p.frames.length < 2) return;
    const t = setInterval(() => {
      i++;
      draw();
    }, 1000 / Math.max(1, p.fps));
    return () => clearInterval(t);
  }, [p.frames, p.width, p.height, p.fps]);
  return <canvas ref={ref} class={`preview ${p.class ?? ''}`} />;
}

export function NotConnected(p: { role: Role }) {
  return (
    <p class="hint">
      No {p.role === 'curtain' ? 'curtain' : 'star'} light connected. You can still design; use <b>Connect a light</b> at the top to send it.
    </p>
  );
}

export function roleLabel(d: FairyDevice) {
  return profileFor(d.name, d.info?.model).role === 'curtain' ? 'Curtain' : 'Stars';
}

export const TREE_W = 360;
export const TREE_H = 400;

/** Screen positions (in a 360 × 400 box) of every LED: the star outline on top, strands fanning down like a cone. */
/** Screen positions for every LED; star-on-top LEDs are flagged because the light can't animate them. */
export function treeGeometry(t: TreeLayout): TreeXY[] {
  const W = TREE_W, H = TREE_H;
  const cx = W / 2, starR = 40, starY = starR + 6, top = starY + starR * 0.85, bottom = H - 16;
  const outline = starOutline(t.topper);
  return treePositions(t).map((q) => {
    if (q.part === 'topper') return [cx + outline[q.i][0] * starR, starY + outline[q.i][1] * starR, true];
    const spread = t.strands > 1 ? q.strand / (t.strands - 1) - 0.5 : 0;
    const d = (q.depth + 0.5) / t.perStrand;
    const width = starR * 1.2 + (W - 40 - starR * 1.2) * d;
    return [cx + spread * width, top + d * (bottom - top), false];
  });
}
export type TreeXY = [number, number, boolean];
const STAR_CSS = '#ffcf70';

/** Draws one frame of a tree onto a canvas sized for TREE_W × TREE_H. */
export function drawTree(c: HTMLCanvasElement, xy: TreeXY[], f: ArrayLike<number>, ghost?: ArrayLike<number>, big = false) {
  const dpr = window.devicePixelRatio || 1;
  if (c.width !== TREE_W * dpr) {
    c.width = TREE_W * dpr;
    c.height = TREE_H * dpr;
  }
  const ctx = c.getContext('2d')!;
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  ctx.fillStyle = '#07070c';
  ctx.fillRect(0, 0, TREE_W, TREE_H);
  xy.forEach(([x, y, isStar], k) => {
    // The star on top shows one steady colour of its own, whatever the frame holds.
    const b = isStar ? 0 : f[k];
    const lit = isStar || (b !== undefined && b !== OFF);
    const g = isStar ? undefined : ghost?.[k];
    const css = isStar ? STAR_CSS : lit ? byteToCss(b) : '';
    ctx.fillStyle = lit ? css : g !== undefined && g !== OFF ? byteToCss(g).replace('rgb', 'rgba').replace(')', ',0.3)') : '#1d1d28';
    ctx.shadowColor = lit ? css : 'transparent';
    ctx.shadowBlur = lit ? 6 : 0;
    ctx.beginPath();
    ctx.arc(x, y, lit ? (big ? 3.6 : 3) : big ? 2.6 : 2, 0, Math.PI * 2);
    ctx.fill();
  });
  ctx.shadowBlur = 0;
}

/** Animated preview of a star-topper tree. */
export function TreePreview(p: { frames: ArrayLike<number>[]; tree: TreeLayout; fps: number; class?: string }) {
  const ref = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    const xy = treeGeometry(p.tree);
    let i = 0;
    const draw = () => drawTree(ref.current!, xy, p.frames[i % Math.max(1, p.frames.length)] ?? []);
    draw();
    if (p.frames.length < 2) return;
    const timer = setInterval(() => {
      i++;
      draw();
    }, 1000 / Math.max(1, p.fps));
    return () => clearInterval(timer);
  }, [p.frames, p.tree, p.fps]);
  return <canvas ref={ref} class={`preview tree ${p.class ?? ''}`} />;
}

/**
 * The speed a star animation really runs at when played from the browser. Only the strands are sent
 * (the star on top isn't addressable), and Bluetooth limits how many lights can change per second.
 */
export function useLightFps(frames: ArrayLike<number>[], fps: number, tree: TreeLayout, deviceName?: string) {
  useStore(packetTiming);
  const pos = treePositions(tree);
  const skip = (i: number) => pos[i]?.part === 'topper';
  return liveFps(frames, fps, deviceName, skip);
}

/** Explains when Bluetooth slows an animation down, and shows the speed the light is managing while it plays. */
export function LightSpeed(p: { wanted: number; real: number; deviceName?: string }) {
  const rates = useStore(liveRate);
  const now = p.deviceName ? rates[p.deviceName] : undefined;
  const slowed = p.real < p.wanted - 0.05;
  return (
    <small class="hint">
      {slowed ? `On the light: ${p.real.toFixed(1)} frames/s (Bluetooth can't send it faster; ${p.wanted} asked for)` : `On the light: ${p.wanted} frames/s`}
      {now && ` · playing now at ${now.actual} frames/s`}
    </small>
  );
}
