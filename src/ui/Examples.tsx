import { useMemo, useState } from 'preact/hooks';
import { CURTAIN_EXAMPLES, THEMES, Theme } from '../examples';
import { ART_W, ART_H } from '../examples/curtain';
import { STAR_EXAMPLES } from '../examples';
import { asTree } from '../examples/star';
import { DEFAULT_MAX_UPLOAD_FRAMES, power, storedFps, storedSpeedFor, uploadSeconds } from '../protocol/commands';
import { toLedOrder } from '../protocol/layout';
import { DEFAULT_TREE, toStrandOrder, treeCount } from '../protocol/tree';
import { FairyDevice } from '../ble/device';
import { forStars, liveFps, packetTiming, playLive, setStoredSpeed, stopLive, storeOnLight, storedNow, uploadCurtain } from '../ble/lights';
import { encodeFrame, profileFor, profiles, saveDesign, useStore } from '../store/store';
import { editor, fitFrame, loadFrames } from './editor';
import { Card, Preview, Slider, TreePreview, useAction, useDevice } from './common';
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
  useStore(packetTiming);
  const [theme, setTheme] = useState<Filter>('christmas');
  const [filter, setFilter] = useState<'all' | 'still' | 'store' | 'stream'>('all');
  const [speed, setSpeed] = useState(40);
  const act = useAction();
  const fpsOf = (fps: number) => storedFps(storedSpeedFor((fps * speed) / 100));
  const fmtSec = (fps: number) => {
    const sec = 1 / Math.max(0.1, fps);
    return sec >= 0.95 ? `${sec.toFixed(1)}s/frame` : `${sec.toFixed(2)}s/frame`;
  };
  const built = useMemo(
    () => CURTAIN_EXAMPLES.map((e) => ({ ...e, built: e.frames().map((f) => fitFrame(f, ART_W, ART_H, s.width, s.height)) })),
    [s.width, s.height],
  );
  const maxFrames = d ? (profileFor(d.name, d.info?.model).maxUploadFrames ?? DEFAULT_MAX_UPLOAD_FRAMES) : DEFAULT_MAX_UPLOAD_FRAMES;
  const send = (frames: Uint8Array[], fps: number, live: boolean) => {
    const stream = live && frames.length > 1;
    const fitted = !stream && frames.length > maxFrames;
    const label = stream ? 'Playing' : fitted ? `Uploading (${frames.length} → ${maxFrames} frames)` : 'Uploading';
    return act.run(label, async (progress) => {
      if (!d || d.status !== 'connected') throw new Error('Connect the curtain first');
      const l = profileFor(d.name).layout;
      const led = frames.map((f) => toLedOrder(l, fitFrame(f, s.width, s.height, l.width, l.height)));
      if (stream) {
        await d.send([{ data: power(true), delayMs: 80 }], { replace: true });
        void playLive(d, led, fps, profileFor(d.name).brightness, true, (e) => act.fail(e.message));
      } else {
        await uploadCurtain(d, led, { fps, brightness: profileFor(d.name).brightness, onProgress: progress });
      }
    });
  };
  return (
    <Card
      title="Example curtain designs"
      actions={
        d && (
          <button class="small" onClick={() => (stopLive(d), d.cancel())}>
            ■ Stop
          </button>
        )
      }
    >
      <div class="row wrap">
        {(['all', ...Object.keys(THEMES)] as Filter[]).map((t) => (
          <button class={`small ${theme === t ? 'primary' : ''}`} onClick={() => setTheme(t)}>
            {t === 'all' ? 'All' : THEMES[t]}
          </button>
        ))}
      </div>
      <div class="row wrap">
        {(
          [
            ['all', 'All'],
            ['still', 'Still'],
            ['store', 'Animations (store on light)'],
            ['stream', 'Animations (stream live)'],
          ] as const
        ).map(([k, l]) => (
          <button class={`small ${filter === k ? 'primary' : ''}`} onClick={() => setFilter(k)}>
            {l}
          </button>
        ))}
      </div>
      <Slider label="Animation speed" value={speed} min={10} max={150} step={5} suffix="%" onInput={setSpeed} />
      {act.view}
      <div class="library examples">
        {built
          .filter((e) => {
            if (theme !== 'all' && e.theme !== theme) return false;
            const liveOnly = e.animated && e.built.length > maxFrames;
            if (filter === 'still') return !e.animated;
            if (filter === 'store') return e.animated && !liveOnly;
            if (filter === 'stream') return liveOnly;
            return true;
          })
          .map((e) => {
            const liveOnly = e.animated && e.built.length > maxFrames;
            const targetFps = e.animated ? fpsOf(e.fps) : e.fps;
            const streamFps = e.animated ? liveFps(e.built, targetFps, d?.name) : e.fps;
            return (
              <div class="design">
                <Preview frames={e.built} width={s.width} height={s.height} fps={liveOnly ? streamFps : targetFps} />
                <b>{e.name}</b>
                <small>
                  {THEMES[e.theme]} ·{' '}
                  {e.animated ? `${e.built.length} frames · ${fmtSec(liveOnly ? streamFps : targetFps)}${liveOnly ? ' · live only' : ''}` : 'still'}
                </small>
                <div class="row wrap">
                  <button
                    class="small"
                    onClick={() => {
                      loadFrames(e.built, { fps: targetFps, name: e.name });
                      p.openCurtain();
                    }}
                  >
                    Edit
                  </button>
                  {e.animated && (
                    <button
                      class="small"
                      disabled={!d || act.busy}
                      title={liveOnly ? 'Long animation: streams live from Chrome while this tab stays open' : 'Stream live from Chrome'}
                      onClick={() => send(e.built, targetFps, true)}
                    >
                      {liveOnly ? '▶ Play live' : '▶ Play'}
                    </button>
                  )}
                  {!liveOnly && (
                    <button class="small" disabled={!d || act.busy} title="Store on the curtain" onClick={() => send(e.built, targetFps, false)}>
                      ⬆ Upload
                    </button>
                  )}
                </div>
              </div>
            );
          })}
      </div>
      <p class="hint">
        Designs up to {maxFrames} frames can be <b>⬆ Uploaded</b> to the curtain (adjust the limit in Settings after testing). Longer animations are{' '}
        <b>live only</b>: Chrome streams them over Bluetooth and keeps the screen awake while playing.
      </p>
    </Card>
  );
}

export function StarExamples(p: { onEdit?: () => void }) {
  const d = useDevice('star');
  useStore(profiles);
  const playing = useStore(storedNow);
  const prof = d ? profileFor(d.name) : undefined;
  const tree = d ? asTree(prof?.tree, prof?.ledCount ?? 100) : DEFAULT_TREE;
  const [theme, setTheme] = useState<Filter>('christmas');
  const [kind, setKind] = useState('all');
  const [saved, setSaved] = useState('');
  const [speed, setSpeed] = useState(40);
  const act = useAction();
  const brightness = prof?.brightness ?? 80;
  // The light plays stored animations at exact speeds in fixed steps, so the preview shows the speed it will really use.
  const fpsOf = (fps: number) => storedFps(storedSpeedFor((fps * speed) / 100));
  const built = useMemo(() => STAR_EXAMPLES.map((e) => ({ ...e, built: e.frames(tree) })), [JSON.stringify(tree)]);
  // Only the strands are programmable; the star on top has its own warm/colour setting.
  /** Builds an example for one light's own shape, keeping only the strands. */
  const framesFor = (x: FairyDevice, e: (typeof STAR_EXAMPLES)[number]) => {
    const p = profileFor(x.name, x.info?.model);
    const t = asTree(p.tree, p.ledCount);
    const fr = e.frames(t);
    return p.tree ? fr.map((f) => toStrandOrder(t, f)) : fr;
  };
  const strandCount = prof?.tree ? tree.strands * tree.perStrand : treeCount(tree);
  const onLight = d ? playing[d.name]?.id : undefined;
  const changeSpeed = (v: number) => {
    setSpeed(v);
    const ex = built.find((e) => `example:${e.id}` === onLight);
    if (d && ex?.animated) void forStars((x) => setStoredSpeed(x, storedFps(storedSpeedFor((ex.fps * v) / 100)), brightness)).catch(() => undefined);
  };
  return (
    <Card title="Example star patterns">
      <ThemeFilter value={theme} onChange={setTheme} kind={kind} setKind={setKind} />
      <Slider label="Animation speed" value={speed} min={10} max={150} step={5} suffix="%" onInput={changeSpeed} />
      {act.view}
      <div class="library examples">
        {built
          .filter((e) => matches(e, theme, kind))
          .map((e) => (
            <div class={`design ${onLight === `example:${e.id}` ? 'playing' : ''}`}>
              <TreePreview frames={e.built} tree={tree} fps={fpsOf(e.fps)} />
              <b>{e.name}</b>
              <small>
                {THEMES[e.theme]} · {e.animated ? `${e.built.length} frames · ${(1 / Math.max(0.1, fpsOf(e.fps))).toFixed(1)}s/frame` : 'still'}
                {onLight === `example:${e.id}` && ' · on the light'}
              </small>
              <div class="row wrap">
                <button
                  class="small"
                  disabled={!d || act.busy}
                  title={`Sends it to the light, which then plays it by itself (about ${Math.ceil(uploadSeconds(e.built.length, strandCount))} s to send)`}
                  onClick={() => act.run(`Sending “${e.name}” to the light`, (progress) => forStars((x, first) => storeOnLight(x, `example:${e.id}`, framesFor(x, e), fpsOf(e.fps), brightness, first ? progress : undefined)))}
                >
                  ▶ Play
                </button>
                <button
                  class="small"
                  onClick={() => {
                    saveDesign({ name: e.name, kind: 'pattern', width: treeCount(tree), height: 1, fps: fpsOf(e.fps), tree, frames: e.built.map(encodeFrame) });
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
              </div>
            </div>
          ))}
      </div>
      <p class="hint">
        ▶ Play sends the pattern to the light, which then plays it by itself at a steady speed, even with this page closed. Sending takes about 4 seconds per frame; after
        that, the speed slider changes it instantly. Only the strands are sent: the star on top has its own setting (warm white or colour) above.
      </p>
    </Card>
  );
}
