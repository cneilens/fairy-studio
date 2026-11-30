import { useEffect, useMemo, useRef, useState } from 'preact/hooks';
import { OFF, WHITE, byteToCss } from '../protocol/colour';
import { Direction, TopperMode, power, sceneSpeed, topperMode, uploadSequence } from '../protocol/commands';
import { DEFAULT_PATTERN, PATTERN_KINDS, PatternKind, PatternSpec, TREE_KINDS, generatePattern } from '../image/patterns';
import { DEFAULT_TREE, toStrandOrder, treeCount } from '../protocol/tree';
import { playLive, runAction, sendBuilt, stopLive } from '../ble/lights';
import { STAR_EFFECT_NAMES, encodeFrame, profileFor, profiles, saveDesign, updateProfile, useStore } from '../store/store';
import { StarExamples } from './Examples';
import { StarEditor, openInStarEditor } from './StarEditor';
import { Card, ColourList, ColourPicker, NotConnected, Preview, Select, Slider, Toggle, TreePreview, useAction, useDevice } from './common';

/** One-tap holiday colours: [label, hue byte]. */
const QUICK_COLOURS: [string, number][] = [
  ['🎄 Red', 0],
  ['🎄 Green', 60],
  ['✨ Gold', 22],
  ['❄️ White', WHITE],
  ['❄️ Icy blue', 105],
  ['🎆 Purple', 135],
  ['🎆 Magenta', 150],
  ['🎃 Orange', 12],
  ['🦃 Amber', 18],
];

function SolidColour() {
  const d = useDevice('star');
  const [colour, setColour] = useState(0);
  const [brightness, setBrightness] = useState(80);
  const act = useAction();
  const send = (c: number, b: number) =>
    d?.status === 'connected' &&
    act.run('Colour', () =>
      runAction(d, c === OFF ? { type: 'off' } : { type: 'colour', hue: c === WHITE ? 0 : c * 2, saturation: c === WHITE ? 0 : 100, brightness: b }),
    );
  const pick = (c: number) => {
    setColour(c);
    send(c, brightness);
  };
  return (
    <Card
      title="Power and solid colour"
      actions={
        <>
          <button disabled={!d} onClick={() => d && act.run('On', () => sendBuilt(d, () => [{ data: power(true), delayMs: 50 }], { replace: true }))}>
            On
          </button>
          <button disabled={!d} onClick={() => d && act.run('Off', () => runAction(d, { type: 'off' }))}>
            Off
          </button>
        </>
      }
    >
      {!d && <NotConnected role="star" />}
      <div class="row wrap">
        {QUICK_COLOURS.map(([label, c]) => (
          <button class={`small quick ${colour === c ? 'on' : ''}`} onClick={() => pick(c)}>
            <i style={{ background: byteToCss(c) }} /> {label}
          </button>
        ))}
      </div>
      <ColourPicker value={colour} onChange={pick} />
      <Slider
        label="Brightness"
        value={brightness}
        min={1}
        max={100}
        suffix="%"
        onInput={(b) => {
          setBrightness(b);
          send(colour, b);
        }}
      />
      {act.view}
    </Card>
  );
}

const TOPPER_LABELS: [TopperMode, string][] = [
  ['warm', '⭐ Warm white'],
  ['colour', '🌈 Colour'],
  ['off', '○ Off'],
];

function Topper() {
  const d = useDevice('star');
  const act = useAction();
  const current = d?.state?.topper;
  const set = (m: TopperMode) =>
    d && act.run('Star', () => sendBuilt(d, () => [{ data: topperMode(m), delayMs: 80 }], { replace: true }));
  return (
    <Card title="Star on top">
      <div class="row wrap">
        {TOPPER_LABELS.map(([m, label]) => (
          <button class={current === m ? 'primary' : ''} disabled={!d} onClick={() => set(m)}>
            {label}
          </button>
        ))}
      </div>
      {act.view}
      <p class="hint">The star on top has its own setting: warm white, colour (it follows the strands) or off.</p>
    </Card>
  );
}

/** Browses the light's built-in effects with brightness, speed, names, favourites and a hands-free tour. */
function BuiltIn() {
  const d = useDevice('star');
  useStore(profiles);
  const prof = d ? profileFor(d.name) : undefined;
  const [current, setCurrent] = useState(1);
  const [brightness, setBrightness] = useState(80);
  const [speed, setSpeed] = useState(50);
  const [onlyFav, setOnlyFav] = useState(false);
  const [tour, setTour] = useState(0);
  const act = useAction();
  const max = prof?.maxScene ?? 8;
  const names = prof?.sceneNames ?? STAR_EFFECT_NAMES;
  const favs = prof?.favourites ?? [];
  const list = Array.from({ length: max }, (_, i) => i + 1).filter((n) => !onlyFav || favs.includes(n));
  const connected = d?.status === 'connected';

  // Start from whatever the light is showing now.
  const synced = useRef<string | undefined>(undefined);
  useEffect(() => {
    const st = d?.state;
    if (!d || !st || synced.current === d.id) return;
    synced.current = d.id;
    if (st.mode === 2 && st.scene >= 1 && st.scene < 200) setCurrent(st.scene);
    if (st.brightness) setBrightness(Math.min(100, st.brightness));
    if (st.speed) setSpeed(st.speed);
  }, [d, d?.state]);

  const apply = (n: number, b = brightness, s = speed) => {
    setCurrent(n);
    if (connected) act.run(`Effect ${n}`, () => runAction(d!, { type: 'builtin', scene: n, brightness: b, speed: s }));
  };
  const changeSpeed = (v: number) => {
    setSpeed(v);
    if (connected) act.run('Speed', () => sendBuilt(d!, () => [{ data: sceneSpeed(v), delayMs: 40 }], { replace: true }));
  };
  const step = (delta: number) => {
    const i = list.indexOf(current);
    apply(list[(i + delta + list.length) % list.length] ?? 1);
  };

  const stepRef = useRef(step);
  stepRef.current = step;
  useEffect(() => {
    if (!tour) return;
    const t = setInterval(() => stepRef.current(1), tour * 1000);
    return () => clearInterval(t);
  }, [tour]);

  return (
    <Card
      title="Built-in effects"
      actions={
        <>
          <button onClick={() => step(-1)}>◀ Prev</button>
          <button onClick={() => step(1)}>Next ▶</button>
        </>
      }
    >
      <div class="row wrap">
        <Slider
          label="Brightness"
          value={brightness}
          min={5}
          max={100}
          suffix="%"
          onInput={(v) => {
            setBrightness(v);
            apply(current, v, speed);
          }}
        />
        <Slider label="Speed" value={speed} min={1} max={100} onInput={changeSpeed} />
      </div>
      <div class="row wrap">
        <label class="field">
          <span>Name effect {current}</span>
          <input
            value={names[current] ?? ''}
            placeholder="e.g. slow red and green fade"
            disabled={!d}
            onInput={(e) => d && updateProfile(d.name, { sceneNames: { ...names, [current]: (e.target as HTMLInputElement).value } })}
          />
        </label>
        <button
          disabled={!d}
          onClick={() => d && updateProfile(d.name, { favourites: favs.includes(current) ? favs.filter((x) => x !== current) : [...favs, current] })}
        >
          {favs.includes(current) ? '★ Favourite' : '☆ Add to favourites'}
        </button>
        <Toggle label="Favourites only" checked={onlyFav} onChange={setOnlyFav} />
        <Select
          label="Tour"
          value={String(tour)}
          options={[
            ['0', 'Off'],
            ['5', 'Every 5 s'],
            ['10', 'Every 10 s'],
            ['30', 'Every 30 s'],
          ]}
          onChange={(v) => setTour(Number(v))}
        />
      </div>
      <div class="scene-grid">
        {list.map((n) => (
          <button class={`scene ${n === current ? 'on' : ''}`} onClick={() => apply(n)} title={names[n] || `Effect ${n}`}>
            <b>{n}</b>
            {favs.includes(n) && <i>★</i>}
            <small>{names[n] ?? ''}</small>
          </button>
        ))}
      </div>
      {act.view}
      <p class="hint">
        The star light has 8 built-in modes, named here in the usual order for these lights. If a name doesn't match what you see, rename it. Use Tour to step through them
        hands-free.
      </p>
    </Card>
  );
}

/** Draws a string of LEDs wrapped onto rows. */
function StripPreview(p: { frames: Uint8Array[]; fps: number }) {
  const count = p.frames[0]?.length ?? 0;
  const w = Math.min(count, 50);
  const h = Math.ceil(count / w);
  const padded = useMemo(
    () =>
      p.frames.map((f) => {
        const out = new Uint8Array(w * h).fill(OFF);
        out.set(f);
        return out;
      }),
    [p.frames, w, h],
  );
  return <Preview frames={padded} width={w} height={h} fps={p.fps} class="strip" />;
}

function CustomPattern() {
  const d = useDevice('star');
  useStore(profiles);
  const prof = d ? profileFor(d.name) : undefined;
  const tree = d ? prof?.tree : DEFAULT_TREE;
  const count = tree ? treeCount(tree) : (prof?.ledCount ?? 100);
  const [spec, setSpec] = useState<PatternSpec>({ ...DEFAULT_PATTERN, kind: 'cascade', colours: [WHITE, 120, 150, 0], size: 6 });
  const [fps, setFps] = useState(6);
  const [brightness, setBrightness] = useState(80);
  const [name, setName] = useState('My pattern');
  const [saved, setSaved] = useState('');
  const act = useAction();
  const frames = useMemo(() => generatePattern(spec, count, tree), [spec, count, tree]);
  // Only the strands are programmable; the star on top has its own warm/colour setting.
  const toLight = (fs: Uint8Array[]) => (tree && d ? fs.map((f) => toStrandOrder(tree, f)) : fs);
  const set = <K extends keyof PatternSpec>(k: K) => (v: PatternSpec[K]) => setSpec((s) => ({ ...s, [k]: v }));
  const usesSize = ['chase', 'stripes', 'rainbow', 'alternate', 'comet', 'fill', 'cascade', 'rise', 'starburst'].includes(spec.kind);
  const isTree = TREE_KINDS.includes(spec.kind);
  const usesFrames = ['rainbow', 'twinkle'].includes(spec.kind);

  return (
    <Card title="Design your own pattern">
      <div class="split">
        <div class="main">
          <Select label="Style" value={spec.kind} options={(Object.keys(PATTERN_KINDS) as PatternKind[]).map((k) => [k, PATTERN_KINDS[k]])} onChange={set('kind')} />
          {spec.kind !== 'rainbow' && (
            <>
              <h4>Colours</h4>
              <ColourList value={spec.colours} onChange={set('colours')} />
            </>
          )}
          <div class="row wrap">
            {usesSize && <Slider label={spec.kind === 'comet' ? 'Tail length' : 'Block size'} value={spec.size} min={1} max={20} onInput={set('size')} />}
            {spec.kind === 'twinkle' && <Slider label="How many lit" value={Math.round(spec.density * 100)} min={5} max={100} suffix="%" onInput={(v) => set('density')(v / 100)} />}
            {usesFrames && <Slider label="Frames per loop" value={spec.frames} min={2} max={60} onInput={set('frames')} />}
            {spec.kind === 'twinkle' && (
              <button class="small" onClick={() => set('seed')(Math.floor(Math.random() * 1e6))}>
                🎲 Shuffle
              </button>
            )}
            <Toggle label="Reverse direction" checked={spec.reverse} onChange={set('reverse')} />
          </div>
          <Slider label="Speed (frames per second)" value={fps} min={1} max={30} onInput={setFps} />
        </div>
        <div class="side">
          {tree ? <TreePreview frames={frames} tree={tree} fps={fps} /> : <StripPreview frames={frames} fps={fps} />}
          <p class="hint">
            {tree ? `Star of ${tree.topper} + ${tree.strands} strands × ${tree.perStrand}` : `${count} lights`}, {frames.length} frames per loop. Change the shape in
            Settings.{isTree && ' The first colour shows the star in the preview; on the light the star uses its own warm white or colour setting.'}
          </p>
          {!d && <NotConnected role="star" />}
          <Slider label="Brightness" value={brightness} min={5} max={100} suffix="%" onInput={setBrightness} />
          <div class="row wrap">
            <button
              class="primary"
              disabled={!d || act.busy}
              onClick={() =>
                act.run('Playing', async () => {
                  await d!.send([{ data: power(true), delayMs: 80 }], { replace: true });
                  void playLive(d!, toLight(frames), fps, brightness);
                })
              }
            >
              ▶ Play live
            </button>
            <button
              disabled={!d || act.busy}
              title="Store the pattern on the controller (if it supports custom frames)"
              onClick={() =>
                act.run('Uploading', (progress) =>
                  sendBuilt(
                    d!,
                    (max) => [
                      { data: power(true), delayMs: 80 },
                      ...uploadSequence(toLight(frames), { speed: Math.min(100, fps * 4), direction: Direction.Static, brightness, maxPacket: max }),
                    ],
                    { replace: true, onProgress: progress },
                  ),
                )
              }
            >
              ⬆ Upload
            </button>
            <button disabled={!d} onClick={() => d && (stopLive(d), d.cancel())}>
              ■ Stop
            </button>
          </div>
          {act.view}
          <div class="row">
            <input class="name" value={name} onInput={(e) => setName((e.target as HTMLInputElement).value)} />
            <button
              onClick={() => {
                saveDesign({ name, kind: 'pattern', width: count, height: 1, fps, pattern: spec, frames: frames.map(encodeFrame) });
                setSaved('Saved');
                setTimeout(() => setSaved(''), 1500);
              }}
            >
              💾 Save
            </button>
            <button title="Open these frames in the star pattern editor" onClick={() => openInStarEditor(frames, fps, name)}>
              ✏️ Edit frames
            </button>
            {saved && <span class="status">{saved}</span>}
          </div>
        </div>
      </div>
    </Card>
  );
}

export function StarStudio() {
  return (
    <div class="studio">
      <SolidColour />
      <Topper />
      <StarExamples />
      <StarEditor />
      <CustomPattern />
      <BuiltIn />
    </div>
  );
}
