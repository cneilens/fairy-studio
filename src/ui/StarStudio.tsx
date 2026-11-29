import { useMemo, useState } from 'preact/hooks';
import { OFF, WHITE } from '../protocol/colour';
import { Direction, power, uploadSequence } from '../protocol/commands';
import { DEFAULT_PATTERN, PATTERN_KINDS, PatternKind, PatternSpec, TREE_KINDS, generatePattern } from '../image/patterns';
import { DEFAULT_TREE, treeCount } from '../protocol/tree';
import { playLive, runAction, sendBuilt, stopLive } from '../ble/lights';
import { encodeFrame, profileFor, profiles, saveDesign, useStore } from '../store/store';
import { StarExamples } from './Examples';
import { Card, ColourList, ColourPicker, NotConnected, Preview, Select, Slider, Toggle, TreePreview, useAction, useDevice } from './common';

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
      <CustomPattern />
    </div>
  );
}
