import { useEffect, useMemo, useRef, useState } from 'preact/hooks';
import { OFF, WHITE } from '../protocol/colour';
import { Direction, power, sceneSpeed, uploadSequence } from '../protocol/commands';
import { DEFAULT_PATTERN, PATTERN_KINDS, PatternKind, PatternSpec, TREE_KINDS, generatePattern } from '../image/patterns';
import { DEFAULT_TREE, treeCount } from '../protocol/tree';
import { playLive, runAction, sendBuilt, stopLive } from '../ble/lights';
import { Role, encodeFrame, profileFor, profiles, saveDesign, updateProfile, useStore } from '../store/store';
import { StarExamples } from './Examples';
import { Card, ColourList, ColourPicker, NotConnected, Preview, Select, Slider, Toggle, TreePreview, useAction, useDevice } from './common';

/** Browses the controller's built-in patterns; used for both the curtain and the stars. */
export function BuiltIn({ role }: { role: Role }) {
  const d = useDevice(role);
  useStore(profiles);
  const prof = d ? profileFor(d.name) : undefined;
  const [current, setCurrent] = useState(1);
  const [brightness, setBrightness] = useState(prof?.brightness ?? 80);
  const [speed, setSpeed] = useState(prof?.speed ?? 50);
  const [onlyFav, setOnlyFav] = useState(false);
  const [tour, setTour] = useState(0);
  const act = useAction();
  const max = prof?.maxScene ?? 60;
  const names = prof?.sceneNames ?? {};
  const favs = prof?.favourites ?? [];
  const list = Array.from({ length: max }, (_, i) => i + 1).filter((n) => !onlyFav || favs.includes(n));
  const connected = d?.status === 'connected';

  // Start from whatever the light is showing now.
  const synced = useRef<string | undefined>(undefined);
  useEffect(() => {
    const st = d?.state;
    if (!d || !st || synced.current === d.id) return;
    synced.current = d.id;
    if (st.mode === 2 && st.scene >= 1 && st.scene <= 255 && st.scene !== 201) setCurrent(st.scene);
    if (st.brightness) setBrightness(Math.min(100, st.brightness));
    if (st.speed) setSpeed(st.speed);
  }, [d, d?.state]);

  const apply = (n: number, b = brightness, s = speed) => {
    setCurrent(n);
    if (connected) act.run(`Pattern ${n}`, () => runAction(d!, { type: 'builtin', scene: n, brightness: b, speed: s }));
  };
  const changeSpeed = (v: number) => {
    setSpeed(v);
    if (!connected) return;
    if (profileFor(d!.name).sceneEncoding === 'wide') act.run('Speed', () => sendBuilt(d!, () => [{ data: sceneSpeed(v), delayMs: 40 }], { replace: true }));
    else apply(current, brightness, v);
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
      title="Built-in patterns"
      actions={
        <>
          <button onClick={() => step(-1)}>◀ Prev</button>
          <button onClick={() => step(1)}>Next ▶</button>
        </>
      }
    >
      {!d && <NotConnected role={role} />}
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
          <span>Name pattern {current}</span>
          <input
            value={names[current] ?? ''}
            placeholder="e.g. slow blue twinkle"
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
            ['3', 'Every 3 s'],
            ['6', 'Every 6 s'],
            ['10', 'Every 10 s'],
          ]}
          onChange={(v) => setTour(Number(v))}
        />
      </div>
      <div class="scene-grid">
        {list.map((n) => (
          <button class={`scene ${n === current ? 'on' : ''}`} onClick={() => apply(n)} title={names[n] || `Pattern ${n}`}>
            <b>{n}</b>
            {favs.includes(n) && <i>★</i>}
            <small>{names[n] ?? ''}</small>
          </button>
        ))}
      </div>
      {act.view}
      <p class="hint">
        The lights don't report pattern names, so name the ones you like as you find them. Use Tour to step through them hands-free. The number of patterns varies by model; change
        it in Settings.
      </p>
    </Card>
  );
}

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
      <ColourPicker
        value={colour}
        onChange={(c) => {
          setColour(c);
          send(c, brightness);
        }}
      />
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
            Settings.{isTree && ' The first colour is the star; the rest go to the strands.'}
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
                  void playLive(d!, frames, fps, brightness);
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
                      ...uploadSequence(frames, { speed: Math.min(100, fps * 4), direction: Direction.Static, brightness, maxPacket: max }),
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
      <StarExamples />
      <BuiltIn role="star" />
      <CustomPattern />
    </div>
  );
}
