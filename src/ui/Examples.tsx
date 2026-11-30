import { useMemo, useState } from 'preact/hooks';
import { CURTAIN_EXAMPLES, THEMES, Theme } from '../examples';
import { ART_W, ART_H } from '../examples/curtain';
import { Direction, power, uploadSequence } from '../protocol/commands';
import { toLedOrder } from '../protocol/layout';
import { playLive, sendBuilt } from '../ble/lights';
import { profileFor, profiles, useStore } from '../store/store';
import { editor, fitFrame, loadFrames } from './editor';
import { Card, Preview, useAction, useDevice } from './common';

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
