import { useEffect, useRef, useState } from 'preact/hooks';
import { OFF } from '../protocol/colour';
import { DEFAULT_MAX_UPLOAD_FRAMES, Direction, diff, enterLive, livePixels, power } from '../protocol/commands';
import { toLedOrder } from '../protocol/layout';
import { liveFps, packetSize, packetTiming, playLive, stopLive, uploadCurtain } from '../ble/lights';
import { FairyDevice } from '../ble/device';
import { encodeFrame, profileFor, profiles, saveDesign, useStore } from '../store/store';
import {
  Card,
  ColourPicker,
  NotConnected,
  Preview,
  Select,
  Slider,
  Toggle,
  drawGrid,
  useAction,
  useDevice,
} from './common';
import {
  addFrame,
  checkpoint,
  deleteFrame,
  editor,
  fillFrame,
  flipFrame,
  floodFill,
  linePoints,
  moveFrame,
  rectPoints,
  redo,
  resizeEditor,
  setPixels,
  shiftFrame,
  swapColour,
  undo,
} from './editor';
import { ImageImport } from './ImageImport';
import { TextPanel } from './TextPanel';
import { CurtainExamples } from './Examples';

type Tool = 'brush' | 'eraser' | 'fill' | 'picker' | 'line' | 'rect' | 'rectFill';
const TOOLS: [Tool, string, string][] = [
  ['brush', '✏️', 'Brush (B)'],
  ['eraser', '🧽', 'Eraser (E)'],
  ['fill', '🪣', 'Fill area (F)'],
  ['picker', '💧', 'Pick colour (I)'],
  ['line', '╱', 'Line (L)'],
  ['rect', '▭', 'Rectangle (R)'],
  ['rectFill', '■', 'Filled rectangle'],
];

/** Keeps the light showing exactly what is on the canvas, sending only changed pixels. */
function useLiveMirror(d: FairyDevice | undefined, on: boolean, frame: Uint8Array, brightness: number) {
  const sent = useRef<Uint8Array | undefined>(undefined);
  const busy = useRef(false);
  const latest = useRef(frame);
  latest.current = frame;
  const layout = d ? profileFor(d.name).layout : undefined;

  const pump = async () => {
    if (!d || busy.current || !layout) return;
    busy.current = true;
    try {
      while (true) {
        const target = toLedOrder(layout, latest.current);
        const changes = diff(sent.current, target);
        if (!changes.length) break;
        await d.send(livePixels(changes, packetSize(d)).map((data) => ({ data, delayMs: 0 })));
        sent.current = target;
      }
    } catch {
      sent.current = undefined;
    } finally {
      busy.current = false;
    }
  };

  useEffect(() => {
    if (!on || !d || d.status !== 'connected') {
      sent.current = undefined;
      return;
    }
    stopLive(d);
    d.send([{ data: power(true), delayMs: 80 }, ...enterLive(brightness)], { replace: true }).then(pump, () => undefined);
  }, [on, d, d?.status, brightness]);

  useEffect(() => {
    if (on && d?.status === 'connected' && sent.current) void pump();
  }, [frame]);
}

function PixelCanvas(p: { tool: Tool; colour: number; setColour: (b: number) => void; brush: number; onion: boolean }) {
  const s = useStore(editor);
  const ref = useRef<HTMLCanvasElement>(null);
  const cellRef = useRef(10);
  const drag = useRef<{ x: number; y: number; base?: Uint8Array; erase: boolean } | null>(null);
  const frame = s.frames[s.current];

  useEffect(() => {
    const draw = () => (cellRef.current = drawGrid(ref.current!, frame, s.width, s.height, p.onion ? s.frames[s.current - 1] : undefined));
    draw();
    window.addEventListener('resize', draw);
    return () => window.removeEventListener('resize', draw);
  }, [frame, s.width, s.height, p.onion, s.current]);

  const at = (e: PointerEvent): [number, number] => {
    const r = ref.current!.getBoundingClientRect();
    const x = Math.floor(((e.clientX - r.left) / r.width) * s.width);
    const y = Math.floor(((e.clientY - r.top) / r.height) * s.height);
    return [Math.max(0, Math.min(s.width - 1, x)), Math.max(0, Math.min(s.height - 1, y))];
  };
  const stamp = (pts: [number, number][]): [number, number][] => {
    if (p.brush === 1) return pts;
    const out: [number, number][] = [];
    const r = p.brush - 1;
    for (const [x, y] of pts) for (let dy = -r; dy <= r; dy++) for (let dx = -r; dx <= r; dx++) if (dx * dx + dy * dy <= r * r + 1) out.push([x + dx, y + dy]);
    return out;
  };

  const down = (e: PointerEvent) => {
    e.preventDefault();
    (e.target as Element).setPointerCapture(e.pointerId);
    const [x, y] = at(e);
    const erase = p.tool === 'eraser' || e.button === 2;
    if (p.tool === 'picker') {
      p.setColour(frame[y * s.width + x]);
      return;
    }
    checkpoint();
    if (p.tool === 'fill') {
      floodFill(x, y, erase ? OFF : p.colour);
      return;
    }
    drag.current = { x, y, base: frame.slice(), erase };
    if (p.tool === 'brush' || p.tool === 'eraser') setPixels(stamp([[x, y]]), erase ? OFF : p.colour);
  };
  const move = (e: PointerEvent) => {
    const d = drag.current;
    if (!d) return;
    const [x, y] = at(e);
    const c = d.erase ? OFF : p.colour;
    if (p.tool === 'brush' || p.tool === 'eraser') {
      setPixels(stamp(linePoints(d.x, d.y, x, y)), c);
      d.x = x;
      d.y = y;
    } else {
      // Shape tools redraw from the frame as it was when the drag started.
      editor.set((st) => {
        const frames = st.frames.slice();
        frames[st.current] = d.base!.slice();
        return { ...st, frames };
      });
      const pts = p.tool === 'line' ? linePoints(d.x, d.y, x, y) : rectPoints(d.x, d.y, x, y, p.tool === 'rectFill');
      setPixels(stamp(pts), c);
    }
  };
  return (
    <canvas
      ref={ref}
      class="pixel-canvas"
      onPointerDown={down}
      onPointerMove={move}
      onPointerUp={() => (drag.current = null)}
      onContextMenu={(e) => e.preventDefault()}
    />
  );
}

function Timeline() {
  const s = useStore(editor);
  return (
    <div class="timeline">
      {s.frames.map((f, i) => (
        <button class={`thumb ${i === s.current ? 'on' : ''}`} onClick={() => editor.set((st) => ({ ...st, current: i }))} title={`Frame ${i + 1}`}>
          <Preview frames={[f]} width={s.width} height={s.height} fps={1} class="mini" />
          <span>{i + 1}</span>
        </button>
      ))}
      <div class="col">
        <button class="small" onClick={() => addFrame(true)} title="Copy this frame">⧉ Copy</button>
        <button class="small" onClick={() => addFrame(false)} title="Add an empty frame">＋ New</button>
      </div>
      <div class="col">
        <button class="small" onClick={() => moveFrame(-1)} title="Move earlier">◀</button>
        <button class="small" onClick={() => moveFrame(1)} title="Move later">▶</button>
      </div>
      <button class="small danger" onClick={deleteFrame} title="Delete this frame">🗑</button>
    </div>
  );
}

function SendPanel() {
  const d = useDevice('curtain');
  const s = useStore(editor);
  useStore(profiles);
  useStore(packetTiming);
  const prof = d ? profileFor(d.name) : undefined;
  const [brightness, setBrightness] = useState(prof?.brightness ?? 80);
  const [speed, setSpeed] = useState(50);
  const [direction, setDirection] = useState<Direction>(Direction.Static);
  const act = useAction();
  const connected = d?.status === 'connected';
  const ready = () => {
    if (!d || !connected) throw new Error('Connect the curtain first');
    const l = profileFor(d.name).layout;
    if (l.width !== s.width || l.height !== s.height) throw new Error(`The design is ${s.width}×${s.height} but the curtain is set to ${l.width}×${l.height}`);
    return { d, frames: s.frames.map((f) => toLedOrder(l, f)) };
  };
  const still = s.frames.length === 1;
  const maxFrames = prof?.maxUploadFrames ?? DEFAULT_MAX_UPLOAD_FRAMES;
  const willFit = s.frames.length > maxFrames;
  const streamFps = still ? s.fps : liveFps(s.frames, s.fps, d?.name);
  return (
    <Card title="Send to curtain">
      {!d && <NotConnected role="curtain" />}
      <Slider label="Brightness" value={brightness} min={5} max={100} onInput={setBrightness} suffix="%" />
      <Slider label={still ? 'Effect speed' : 'Animation speed'} value={speed} min={1} max={100} onInput={setSpeed} />
      {still && (
        <Select
          label="Effect"
          value={String(direction)}
          options={[
            ['0', 'Still'],
            ['1', 'Scroll up'],
            ['2', 'Scroll down'],
            ['3', 'Scroll left'],
            ['4', 'Scroll right'],
            ['5', 'Flash'],
            ['6', 'Breathe'],
          ]}
          onChange={(v) => setDirection(Number(v))}
        />
      )}
      <div class="row wrap">
        <button
          class={willFit ? '' : 'primary'}
          disabled={act.busy}
          title="Stores the design on the curtain so it keeps playing after you disconnect"
          onClick={() =>
            act.run(willFit ? `Uploading (${s.frames.length} → ${maxFrames} frames)` : 'Uploading', async (progress) => {
              const { d, frames } = ready();
              await uploadCurtain(d, frames, { speed, direction, brightness, onProgress: progress });
            })
          }
        >
          {willFit ? `⬆ Upload (${maxFrames} frames)` : '⬆ Upload to curtain'}
        </button>
        {!still && (
          <button
            class={willFit ? 'primary' : ''}
            disabled={act.busy}
            title={`Streams from this device at ~${streamFps.toFixed(1)} fps; any number of frames; stops when you disconnect`}
            onClick={() =>
              act.run('Streaming', async () => {
                const { d, frames } = ready();
                await d.send([{ data: power(true), delayMs: 80 }], { replace: true });
                void playLive(d, frames, s.fps, brightness, true, (e) => act.fail(e.message));
              })
            }
          >
            ▶ Play live
          </button>
        )}
        <button disabled={!d} onClick={() => d && (stopLive(d), d.cancel())}>
          ■ Stop
        </button>
      </div>
      {act.view}
      <p class="hint">
        Upload keeps it on the light (up to {maxFrames} frames; change in Settings). Play live streams all frames (~{streamFps.toFixed(1)}/s over Bluetooth) while this tab stays
        open.
        {willFit && ` This animation has ${s.frames.length} frames, so Play live is recommended (Upload will sample ${maxFrames} frames).`}
      </p>
    </Card>
  );
}

export function CurtainStudio() {
  const d = useDevice('curtain');
  useStore(profiles);
  const s = useStore(editor);
  const [tab, setTab] = useState<'draw' | 'image' | 'text' | 'examples'>('draw');
  const [tool, setTool] = useState<Tool>('brush');
  const [colour, setColour] = useState(0);
  const [brush, setBrush] = useState(1);
  const [onion, setOnion] = useState(true);
  const [live, setLive] = useState(false);
  const [playing, setPlaying] = useState(false);
  const [recolour, setRecolour] = useState<number | null>(null);
  const layout = d ? profileFor(d.name).layout : undefined;

  useEffect(() => {
    if (layout) resizeEditor(layout.width, layout.height);
  }, [layout?.width, layout?.height]);

  useLiveMirror(d, live && !playing, s.frames[s.current], d ? profileFor(d.name).brightness : 80);

  useEffect(() => {
    const key = (e: KeyboardEvent) => {
      if ((e.target as HTMLElement).closest('input,textarea,select')) return;
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'z') {
        e.preventDefault();
        e.shiftKey ? redo() : undo();
        return;
      }
      const map: Record<string, Tool> = { b: 'brush', e: 'eraser', f: 'fill', i: 'picker', l: 'line', r: 'rect' };
      if (map[e.key]) setTool(map[e.key]);
      if (e.key === 'ArrowRight') editor.set((st) => ({ ...st, current: Math.min(st.frames.length - 1, st.current + 1) }));
      if (e.key === 'ArrowLeft') editor.set((st) => ({ ...st, current: Math.max(0, st.current - 1) }));
    };
    window.addEventListener('keydown', key);
    return () => window.removeEventListener('keydown', key);
  }, []);

  const [saved, setSaved] = useState('');
  const save = () => {
    const st = editor.get();
    const design = saveDesign({
      id: st.designId,
      name: st.name || 'Untitled',
      kind: st.frames.length > 1 ? 'animation' : 'picture',
      width: st.width,
      height: st.height,
      fps: st.fps,
      frames: st.frames.map(encodeFrame),
    });
    editor.set((x) => ({ ...x, designId: design.id }));
    setSaved('Saved to library');
    setTimeout(() => setSaved(''), 1500);
  };

  return (
    <div class="studio">
      <nav class="subtabs">
        {(
          [
            ['draw', '🎨 Draw & animate'],
            ['image', '🖼 Picture or GIF'],
            ['text', '🔤 Text'],
            ['examples', '🎁 Examples'],
          ] as const
        ).map(([k, l]) => (
          <button class={tab === k ? 'on' : ''} onClick={() => setTab(k)}>
            {l}
          </button>
        ))}
      </nav>
      {tab === 'image' && <ImageImport onDone={() => setTab('draw')} />}
      {tab === 'text' && <TextPanel onDone={() => setTab('draw')} />}
      {tab === 'examples' && <CurtainExamples openCurtain={() => setTab('draw')} />}
      {tab === 'draw' && (
        <div class="split">
          <div class="main">
            <Card
              title={`Frame ${s.current + 1} of ${s.frames.length} · ${s.width}×${s.height}`}
              actions={
                <>
                  <input class="name" value={s.name} onInput={(e) => editor.set((x) => ({ ...x, name: (e.target as HTMLInputElement).value }))} />
                  <button onClick={save}>💾 Save</button>
                  {saved && <span class="status">{saved}</span>}
                </>
              }
            >
              <div class="toolbar">
                {TOOLS.map(([t, icon, label]) => (
                  <button class={`tool ${tool === t ? 'on' : ''}`} title={label} onClick={() => setTool(t)}>
                    {icon}
                  </button>
                ))}
                <span class="sep" />
                {[1, 2, 3].map((b) => (
                  <button class={`tool ${brush === b ? 'on' : ''}`} title={`Brush size ${b}`} onClick={() => setBrush(b)}>
                    {['·', '●', '⬤'][b - 1]}
                  </button>
                ))}
                <span class="sep" />
                <button class="tool" title="Undo (⌘Z)" onClick={undo}>↶</button>
                <button class="tool" title="Redo (⇧⌘Z)" onClick={redo}>↷</button>
                <span class="sep" />
                <button class="tool" title="Shift left" onClick={() => shiftFrame(-1, 0)}>⇠</button>
                <button class="tool" title="Shift right" onClick={() => shiftFrame(1, 0)}>⇢</button>
                <button class="tool" title="Shift up" onClick={() => shiftFrame(0, -1)}>⇡</button>
                <button class="tool" title="Shift down" onClick={() => shiftFrame(0, 1)}>⇣</button>
                <button class="tool" title="Mirror left-right" onClick={() => flipFrame(true)}>⇋</button>
                <button class="tool" title="Mirror top-bottom" onClick={() => flipFrame(false)}>⇵</button>
                <button class="tool" title="Fill whole frame with colour" onClick={() => fillFrame(colour)}>▦</button>
                <button class="tool" title="Clear frame" onClick={() => fillFrame(OFF)}>⌫</button>
              </div>
              {playing ? (
                <Preview frames={s.frames} width={s.width} height={s.height} fps={s.fps} class="pixel-canvas" />
              ) : (
                <PixelCanvas tool={tool} colour={colour} setColour={setColour} brush={brush} onion={onion} />
              )}
              <p class="hint">Right-click or use the eraser to turn pixels off. Arrow keys change frame.</p>
              <Timeline />
              <div class="row wrap">
                <button onClick={() => setPlaying(!playing)}>{playing ? '■ Stop preview' : '▶ Preview animation'}</button>
                <Slider
                  label="Frame duration"
                  value={Math.min(3.8, Math.max(0.2, Math.round((10 / Math.max(0.1, s.fps))) / 10))}
                  min={0.2}
                  max={3.8}
                  step={0.1}
                  suffix="s"
                  onInput={(sec) => editor.set((x) => ({ ...x, fps: 1 / Math.max(0.2, sec) }))}
                />
                <Toggle label="Show previous frame faintly" checked={onion} onChange={setOnion} />
              </div>
            </Card>
          </div>
          <div class="side">
            <Card title="Colour">
              <ColourPicker value={colour} onChange={setColour} />
              {recolour === null ? (
                <button class="small" title="Change one colour to another in every frame" onClick={() => setRecolour(colour)}>
                  Recolour everywhere…
                </button>
              ) : (
                <div class="row wrap">
                  <span class="hint">Now pick the new colour, then</span>
                  <button class="small primary" onClick={() => (swapColour(recolour, colour), setRecolour(null))}>
                    Apply
                  </button>
                  <button class="small" onClick={() => setRecolour(null)}>
                    Cancel
                  </button>
                </div>
              )}
            </Card>
            <Card title="Live">
              <Toggle label="Paint directly on the curtain" checked={live} onChange={setLive} />
              <p class="hint">Every stroke appears on the lights as you draw.</p>
            </Card>
            <SendPanel />
          </div>
        </div>
      )}
    </div>
  );
}
