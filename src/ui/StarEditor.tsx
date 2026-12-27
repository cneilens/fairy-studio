import { useEffect, useRef, useState } from 'preact/hooks';
import { OFF } from '../protocol/colour';
import { storedFps, storedSpeedFor, uploadSeconds } from '../protocol/commands';
import { DEFAULT_TREE, fitTree, inferTree, rotate, slide, treeCount, treePositions } from '../protocol/tree';
import { forStars, setStoredSpeed, starFrames, storeOnLight, storedNow } from '../ble/lights';
import { Store, decodeFrame, encodeFrame, profileFor, profiles, saveDesign, useStore } from '../store/store';
import { Card, ColourPicker, Slider, Toggle, TreePreview, TREE_H, TREE_W, drawTree, treeGeometry, useAction, useDevice } from './common';

export interface StarEditorState {
  frames: Uint8Array[];
  current: number;
  fps: number;
  name: string;
  designId?: string;
}

const blank = (n: number) => new Uint8Array(n).fill(OFF);

function loadDraft(): StarEditorState {
  try {
    const d = JSON.parse(localStorage.getItem('fairy.starDraft') ?? '');
    return { ...d, frames: d.frames.map(decodeFrame) };
  } catch {
    return { frames: [blank(treeCount(DEFAULT_TREE))], current: 0, fps: 6, name: 'My star pattern' };
  }
}

export const starEditor = new Store<StarEditorState>(loadDraft());

let saveTimer: ReturnType<typeof setTimeout> | undefined;
starEditor.subscribe(() => {
  clearTimeout(saveTimer);
  saveTimer = setTimeout(() => {
    const s = starEditor.get();
    try {
      localStorage.setItem('fairy.starDraft', JSON.stringify({ ...s, frames: s.frames.map(encodeFrame) }));
    } catch {
      /* ignore */
    }
  }, 500);
});

/** Opens frames (built for the current tree shape) in the editor. */
export function openInStarEditor(frames: Uint8Array[], fps: number, name: string, designId?: string) {
  checkpoint();
  starEditor.set({ frames: frames.map((f) => f.slice()), current: 0, fps, name, designId });
  document.getElementById('star-editor')?.scrollIntoView({ behavior: 'smooth' });
}

const undoStack: Uint8Array[][] = [];
const redoStack: Uint8Array[][] = [];
function checkpoint() {
  undoStack.push(starEditor.get().frames.map((f) => f.slice()));
  if (undoStack.length > 100) undoStack.shift();
  redoStack.length = 0;
}
function undo() {
  const prev = undoStack.pop();
  if (!prev) return;
  redoStack.push(starEditor.get().frames);
  starEditor.set((s) => ({ ...s, frames: prev, current: Math.min(s.current, prev.length - 1) }));
}
function redo() {
  const next = redoStack.pop();
  if (!next) return;
  undoStack.push(starEditor.get().frames);
  starEditor.set((s) => ({ ...s, frames: next, current: Math.min(s.current, next.length - 1) }));
}

function updateFrame(fn: (f: Uint8Array) => void) {
  starEditor.set((s) => {
    const frames = s.frames.slice();
    const f = frames[s.current].slice();
    fn(f);
    frames[s.current] = f;
    return { ...s, frames };
  });
}

type Tool = 'light' | 'strand' | 'ring' | 'picker';
const TOOLS: [Tool, string, string][] = [
  ['light', '✏️', 'Paint single lights'],
  ['strand', '│', 'Paint a whole strand'],
  ['ring', '◯', 'Paint a ring (the same height on every strand)'],
  ['picker', '💧', 'Pick a colour from the tree'],
];

const len0 = (fs: Uint8Array[]) => fs[0]?.length ?? 0;

export function StarEditor() {
  const d = useDevice('star');
  useStore(profiles);
  const prof = d ? profileFor(d.name) : undefined;
  const tree = (d ? prof?.tree : undefined) ?? DEFAULT_TREE;
  const count = treeCount(tree);
  const s = useStore(starEditor);
  const [tool, setTool] = useState<Tool>('light');
  const [colour, setColour] = useState(0);
  const [onion, setOnion] = useState(true);
  const [playing, setPlaying] = useState(false);
  const [brightness, setBrightness] = useState(80);
  const [saved, setSaved] = useState('');
  const act = useAction();
  const ref = useRef<HTMLCanvasElement>(null);
  const drag = useRef<{ erase: boolean } | null>(null);
  const xy = treeGeometry(tree);
  const pos = treePositions(tree);

  // Frames made for a different tree shape are fitted to this one when their shape can be worked out.
  useEffect(() => {
    const len = s.frames[0]?.length;
    if (len === count) return;
    const from = len ? inferTree(len) : undefined;
    starEditor.set(from ? { ...s, frames: s.frames.map((f) => fitTree(from, tree, f)) } : { ...s, frames: [blank(count)], current: 0, designId: undefined });
  }, [count, len0(s.frames)]);

  const frame = s.frames[s.current] ?? blank(count);
  // The light plays stored animations at exact speeds in fixed steps; preview at the speed it will use.
  const lightFps = storedFps(storedSpeedFor(s.fps));
  const onLight = useStore(storedNow)[d?.name ?? '']?.id === 'editor';
  const strandCount = prof?.tree ? tree.strands * tree.perStrand : count;
  const changeSpeed = (v: number) => {
    starEditor.set((x) => ({ ...x, fps: v }));
    if (d && onLight) void forStars((x) => setStoredSpeed(x, storedFps(storedSpeedFor(v)), brightness)).catch(() => undefined);
  };
  useEffect(() => {
    if (!playing && ref.current) drawTree(ref.current, xy, frame, onion ? s.frames[s.current - 1] : undefined, true);
  }, [frame, onion, s.current, playing, JSON.stringify(tree)]);

  const nearest = (e: PointerEvent) => {
    const r = ref.current!.getBoundingClientRect();
    const x = ((e.clientX - r.left) / r.width) * TREE_W, y = ((e.clientY - r.top) / r.height) * TREE_H;
    let best = -1, bestD = 14;
    xy.forEach(([px, py], i) => {
      if (pos[i].part !== 'strand') return;
      const dd = Math.hypot(px - x, py - y);
      if (dd < bestD) (best = i), (bestD = dd);
    });
    return best;
  };
  const paint = (i: number, erase: boolean) => {
    if (i < 0) return;
    const c = erase ? OFF : colour;
    const p = pos[i];
    if (p.part !== 'strand') return;
    updateFrame((f) =>
      pos.forEach((q, k) => {
        if (q.part !== 'strand') return;
        if (k === i || (tool === 'strand' && q.strand === p.strand) || (tool === 'ring' && q.depth === p.depth)) f[k] = c;
      }),
    );
  };
  const down = (e: PointerEvent) => {
    e.preventDefault();
    (e.target as Element).setPointerCapture?.(e.pointerId);
    const i = nearest(e);
    if (tool === 'picker') {
      if (i >= 0) setColour(frame[i]);
      return;
    }
    checkpoint();
    drag.current = { erase: e.button === 2 };
    paint(i, drag.current.erase);
  };
  const move = (e: PointerEvent) => drag.current && tool !== 'picker' && paint(nearest(e), drag.current.erase);

  const frameOp = (fn: (f: Uint8Array) => void) => {
    checkpoint();
    updateFrame(fn);
  };
  const addFrame = (copy: boolean) => {
    checkpoint();
    starEditor.set((st) => {
      const frames = st.frames.slice();
      frames.splice(st.current + 1, 0, copy ? st.frames[st.current].slice() : blank(count));
      return { ...st, frames, current: st.current + 1 };
    });
  };
  const deleteFrame = () => {
    checkpoint();
    starEditor.set((st) => {
      if (st.frames.length === 1) return { ...st, frames: [blank(count)] };
      const frames = st.frames.filter((_, i) => i !== st.current);
      return { ...st, frames, current: Math.min(st.current, frames.length - 1) };
    });
  };
  const moveFrame = (delta: number) => {
    checkpoint();
    starEditor.set((st) => {
      const to = st.current + delta;
      if (to < 0 || to >= st.frames.length) return st;
      const frames = st.frames.slice();
      [frames[st.current], frames[to]] = [frames[to], frames[st.current]];
      return { ...st, frames, current: to };
    });
  };
  /** Makes an animation by copying the current frame, rotated or slid one step each time. */
  const generate = (kind: 'rotate' | 'slide', steps: number) => {
    checkpoint();
    starEditor.set((st) => {
      const out = [st.frames[st.current].slice()];
      for (let k = 1; k < steps; k++) {
        const f = out[k - 1].slice();
        kind === 'rotate' ? rotate(tree, f, 1) : slide(tree, f, 1);
        out.push(f);
      }
      return { ...st, frames: out, current: 0 };
    });
  };


  return (
    <Card
      title={`Star pattern editor · frame ${s.current + 1} of ${s.frames.length}`}
      actions={
        <>
          <input class="name" value={s.name} onInput={(e) => starEditor.set((x) => ({ ...x, name: (e.target as HTMLInputElement).value }))} />
          <button
            onClick={() => {
              const design = saveDesign({ id: s.designId, name: s.name || 'My star pattern', kind: 'pattern', width: count, height: 1, fps: s.fps, tree, frames: s.frames.map(encodeFrame) });
              starEditor.set((x) => ({ ...x, designId: design.id }));
              setSaved('Saved');
              setTimeout(() => setSaved(''), 1500);
            }}
          >
            💾 Save
          </button>
          {saved && <span class="status">{saved}</span>}
        </>
      }
    >
      <div id="star-editor" class="split">
        <div class="main">
          <div class="toolbar">
            {TOOLS.map(([t, icon, label]) => (
              <button class={`tool ${tool === t ? 'on' : ''}`} title={label} onClick={() => setTool(t)}>
                {icon}
              </button>
            ))}
            <span class="sep" />
            <button class="tool" title="Undo" onClick={undo}>↶</button>
            <button class="tool" title="Redo" onClick={redo}>↷</button>
            <span class="sep" />
            <button class="tool" title="Rotate left (strand to strand)" onClick={() => frameOp((f) => rotate(tree, f, -1))}>⟲</button>
            <button class="tool" title="Rotate right (strand to strand)" onClick={() => frameOp((f) => rotate(tree, f, 1))}>⟳</button>
            <button class="tool" title="Slide up the strands" onClick={() => frameOp((f) => slide(tree, f, -1))}>⇡</button>
            <button class="tool" title="Slide down the strands" onClick={() => frameOp((f) => slide(tree, f, 1))}>⇣</button>
            <button class="tool" title="Fill every strand light with the colour" onClick={() => frameOp((f) => pos.forEach((p, i) => p.part === 'strand' && (f[i] = colour)))}>▦</button>
            <button class="tool" title="Clear frame" onClick={() => frameOp((f) => f.fill(OFF))}>⌫</button>
          </div>
          {playing ? (
            <TreePreview frames={s.frames} tree={tree} fps={lightFps} class="editor" />
          ) : (
            <canvas ref={ref} class="preview tree editor" onPointerDown={down} onPointerMove={move} onPointerUp={() => (drag.current = null)} onContextMenu={(e) => e.preventDefault()} />
          )}
          <p class="hint">Click or drag on the strands to paint; right-click to turn lights off. The star on top uses its own warm white or colour setting.</p>
          <div class="timeline">
            {s.frames.map((f, i) => (
              <button class={`thumb ${i === s.current ? 'on' : ''}`} onClick={() => starEditor.set((st) => ({ ...st, current: i }))} title={`Frame ${i + 1}`}>
                <TreePreview frames={[f]} tree={tree} fps={1} class="mini" />
                <span>{i + 1}</span>
              </button>
            ))}
            <div class="col">
              <button class="small" onClick={() => addFrame(true)}>⧉ Copy</button>
              <button class="small" onClick={() => addFrame(false)}>＋ New</button>
            </div>
            <div class="col">
              <button class="small" onClick={() => moveFrame(-1)}>◀</button>
              <button class="small" onClick={() => moveFrame(1)}>▶</button>
            </div>
            <button class="small danger" onClick={deleteFrame} title="Delete this frame">🗑</button>
          </div>
          <div class="row wrap">
            <button onClick={() => setPlaying(!playing)}>{playing ? '■ Stop preview' : '▶ Preview'}</button>
            <Toggle label="Show previous frame faintly" checked={onion} onChange={setOnion} />
          </div>
          <div class="row wrap">
            <span class="hint">Make an animation from this frame:</span>
            <button class="small" title="Each frame rotates one strand further round the tree" onClick={() => generate('rotate', tree.strands)}>
              ⟳ Spin round the tree
            </button>
            <button class="small" title="Each frame slides one light further down the strands" onClick={() => generate('slide', tree.perStrand)}>
              ⇣ Fall down the strands
            </button>
          </div>
        </div>
        <div class="side">
          <ColourPicker value={colour} onChange={setColour} />
          <Slider
            label="Frame duration"
            value={Math.min(3.8, Math.max(0.2, Math.round((10 / Math.max(0.1, s.fps))) / 10))}
            min={0.2}
            max={3.8}
            step={0.1}
            suffix="s"
            onInput={(sec) => changeSpeed(1 / Math.max(0.2, sec))}
          />
          {s.frames.length > 1 && (
            <small class="hint">
              The light plays {(1 / Math.max(0.1, lightFps)).toFixed(2)}s per frame. Sending takes about {Math.ceil(uploadSeconds(s.frames.length, strandCount))} s
              {onLight ? '; the speed changes on the light straight away.' : '.'}
            </small>
          )}
          <Slider label="Brightness" value={brightness} min={5} max={100} suffix="%" onInput={setBrightness} />
          <div class="row wrap">
            <button
              class="primary"
              disabled={!d || act.busy}
              title="Sends the pattern to the light, which then plays it by itself"
              onClick={() => act.run('Sending to the light', (progress) => forStars((x, first) => storeOnLight(x, 'editor', starFrames(x, s.frames, tree), lightFps, brightness, first ? progress : undefined)))}
            >
              ▶ Play on light
            </button>
            <button disabled={!d || !act.busy} onClick={() => d?.cancel()}>
              ■ Cancel sending
            </button>
          </div>
          {act.view}
        </div>
      </div>
    </Card>
  );
}
