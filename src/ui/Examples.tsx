import { useMemo, useState } from 'preact/hooks';
import { CURTAIN_EXAMPLES, THEMES, Theme } from '../examples';
import { ART_W, ART_H } from '../examples/curtain';
import { STAR_EXAMPLES } from '../examples';
import { asTree } from '../examples/star';
import { Direction, power, uploadSequence } from '../protocol/commands';
import { toLedOrder } from '../protocol/layout';
import { DEFAULT_TREE, toStrandOrder, treeCount } from '../protocol/tree';
import { playLive, sendBuilt, stopLive } from '../ble/lights';
import { encodeFrame, profileFor, profiles, saveDesign, useStore } from '../store/store';
import { editor, fitFrame, loadFrames } from './editor';
import { Card, LightSpeed, Preview, Slider, TreePreview, useAction, useDevice, useLightFps } from './common';
import { TreeLayout } from '../protocol/tree';
import { openInStarEditor } from './StarEditor';

type Filter = 'all' | Theme;

function ThemeFilter(p: { value: Filter; onChange: (f: Filter) => void; kind: string; setKind: (k: string) => void }) {
  return (
    <div class="row wrap">
      {(['all', ...Object.keys(THEMES)] as Filter[]).map((t) => (
        <button class={`small ${p.value === t ? 'primary' : ''}`} onClick={() => p.onChange(t)}>
          {t === 'all' ? 'All' : THEMES[t]}
        </button>
      ))}
      <span class="sep" />
      {[
        ['all', 'Still and animated'],
        ['still', 'Still'],
        ['anim', 'Animated'],
      ].map(([k, l]) => (
        <button class={`small ${p.kind === k ? 'primary' : ''}`} onClick={() => p.setKind(k)}>
          {l}
        </button>
      ))}
    </div>
  );
}

const matches = (e: { theme: Theme; animated: boolean }, theme: Filter, kind: string) =>
  (theme === 'all' || e.theme === theme) && (kind === 'all' || (kind === 'anim') === e.animated);

export function CurtainExamples(p: { openCurtain: () => void }) {
  const s = useStore(editor);
  const d = useDevice('curtain');
  useStore(profiles);
  const [theme, setTheme] = useState<Filter>('christmas');
  const [kind, setKind] = useState('all');
  const act = useAction();
  const built = useMemo(
    () => CURTAIN_EXAMPLES.map((e) => ({ ...e, built: e.frames().map((f) => fitFrame(f, ART_W, ART_H, s.width, s.height)) })),
    [s.width, s.height],
  );
  const send = (frames: Uint8Array[], fps: number, live: boolean) =>
    act.run(live ? 'Playing' : 'Uploading', async (progress) => {
      if (!d || d.status !== 'connected') throw new Error('Connect the curtain first');
      const l = profileFor(d.name).layout;
      const led = frames.map((f) => toLedOrder(l, fitFrame(f, s.width, s.height, l.width, l.height)));
      if (live) {
        await d.send([{ data: power(true), delayMs: 80 }], { replace: true });
        void playLive(d, led, fps, profileFor(d.name).brightness);
      } else {
        await sendBuilt(
          d,
          (max) => [{ data: power(true), delayMs: 80 }, ...uploadSequence(led, { speed: Math.min(100, fps * 12), direction: Direction.Static, brightness: 100, maxPacket: max })],
          { replace: true, onProgress: progress },
        );
      }
    });
  return (
    <Card title="Example curtain designs">
      <ThemeFilter value={theme} onChange={setTheme} kind={kind} setKind={setKind} />
      {act.view}
      <div class="library examples">
        {built
          .filter((e) => matches(e, theme, kind))
          .map((e) => (
            <div class="design">
              <Preview frames={e.built} width={s.width} height={s.height} fps={e.fps} />
              <b>{e.name}</b>
              <small>
                {THEMES[e.theme]} · {e.animated ? `${e.built.length} frames` : 'still'}
              </small>
              <div class="row wrap">
                <button
                  class="small"
                  onClick={() => {
                    loadFrames(e.built, { fps: e.fps, name: e.name });
                    p.openCurtain();
                  }}
                >
                  Edit
                </button>
                <button class="small" disabled={!d || act.busy} onClick={() => send(e.built, e.fps, true)}>
                  ▶ Play
                </button>
                <button class="small" disabled={!d || act.busy} title="Store on the curtain" onClick={() => send(e.built, e.fps, false)}>
                  ⬆ Upload
                </button>
              </div>
            </div>
          ))}
      </div>
      <p class="hint">Uploading an animation stores every frame on the curtain and can take a while; Play streams it from here instantly.</p>
    </Card>
  );
}

export function StarExamples(p: { onEdit?: () => void }) {
  const d = useDevice('star');
  useStore(profiles);
  const prof = d ? profileFor(d.name) : undefined;
  const tree = d ? asTree(prof?.tree, prof?.ledCount ?? 100) : DEFAULT_TREE;
  const [theme, setTheme] = useState<Filter>('christmas');
  const [kind, setKind] = useState('all');
  const [saved, setSaved] = useState('');
  const [speed, setSpeed] = useState(100);
  const act = useAction();
  const fpsOf = (fps: number) => Math.max(1, Math.round((fps * speed) / 100));
  const built = useMemo(() => STAR_EXAMPLES.map((e) => ({ ...e, built: e.frames(tree) })), [JSON.stringify(tree)]);
  // Only the strands are programmable; the star on top has its own warm/colour setting.
  const toLight = (frames: Uint8Array[]) => (prof?.tree ? frames.map((f) => toStrandOrder(tree, f)) : frames);
  return (
    <Card title="Example star patterns">
      <ThemeFilter value={theme} onChange={setTheme} kind={kind} setKind={setKind} />
      <Slider label="Animation speed" value={speed} min={25} max={300} step={25} suffix="%" onInput={setSpeed} />
      {act.view}
      <div class="library examples">
        {built
          .filter((e) => matches(e, theme, kind))
          .map((e) => (
            <div class="design">
              <StarCardPreview frames={e.built} tree={tree} fps={fpsOf(e.fps)} deviceName={d?.name} animated={e.animated} />
              <b>{e.name}</b>
              <small>
                {THEMES[e.theme]} · {e.animated ? `${e.built.length} frames` : 'still'}
              </small>
              <div class="row wrap">
                <button
                  class="small"
                  disabled={!d || act.busy}
                  onClick={() =>
                    act.run('Playing', async () => {
                      await d!.send([{ data: power(true), delayMs: 80 }], { replace: true });
                      void playLive(d!, toLight(e.built), fpsOf(e.fps), prof?.brightness ?? 80);
                    })
                  }
                >
                  ▶ Play
                </button>
                {!e.animated && (
                  <button
                    class="small"
                    disabled={!d || act.busy}
                    title="Store on the light"
                    onClick={() =>
                      act.run('Uploading', (progress) =>
                        sendBuilt(
                          d!,
                          (max) => [{ data: power(true), delayMs: 80 }, ...uploadSequence(toLight(e.built), { speed: 50, direction: Direction.Static, brightness: 100, maxPacket: max })],
                          { replace: true, onProgress: progress },
                        ),
                      )
                    }
                  >
                    ⬆ Upload
                  </button>
                )}
                <button
                  class="small"
                  onClick={() => {
                    saveDesign({ name: e.name, kind: 'pattern', width: treeCount(tree), height: 1, fps: e.fps, frames: e.built.map(encodeFrame) });
                    setSaved(e.id);
                    setTimeout(() => setSaved(''), 1500);
                  }}
                >
                  {saved === e.id ? 'Saved' : '💾 Save'}
                </button>
                <button
                  class="small"
                  title="Open in the star pattern editor"
                  onClick={() => {
                    openInStarEditor(e.built, fpsOf(e.fps), e.name);
                    p.onEdit?.();
                  }}
                >
                  ✏️ Edit
                </button>
                <button class="small" disabled={!d} onClick={() => d && (stopLive(d), d.cancel())}>
                  ■
                </button>
              </div>
            </div>
          ))}
      </div>
      <p class="hint">Patterns play on the strands, following the wiring set in Settings. The star on top has its own setting (warm white or colour) above.</p>
    </Card>
  );
}

/** Shows a star example at the speed the light will really manage. */
function StarCardPreview(p: { frames: Uint8Array[]; tree: TreeLayout; fps: number; deviceName?: string; animated: boolean }) {
  const real = useLightFps(p.frames, p.fps, p.tree, p.deviceName);
  return (
    <>
      <TreePreview frames={p.frames} tree={p.tree} fps={real} />
      {p.animated && <LightSpeed wanted={p.fps} real={real} />}
    </>
  );
}
