import { useState } from 'preact/hooks';
import { FairyDevice } from '../ble/device';
import { devices, deviceTick, removeDevice, stopLive, uploadCurtain } from '../ble/lights';
import { DEFAULT_MAX_UPLOAD_FRAMES, enterLive, livePixels, power, storedSpeedFor } from '../protocol/commands';
import { frame, fromHex } from '../protocol/frame';
import { GRID_PRESETS, ledIndex } from '../protocol/layout';
import { DEFAULT_TREE, TreeLayout, strandIndex, topperIndex, treeCount } from '../protocol/tree';
import { WHITE } from '../protocol/colour';
import { Role, STAR_EFFECT_NAMES, profileFor, profiles, updateProfile, useStore } from '../store/store';
import { Card, Select, Slider, Toggle, useAction } from './common';

function DeviceSettings({ d }: { d: FairyDevice }) {
  useStore(profiles);
  const prof = profileFor(d.name, d.info?.model);
  const l = prof.layout;
  const set = (patch: Partial<typeof prof>) => updateProfile(d.name, patch);
  const setLayout = (patch: Partial<typeof l>) => set({ layout: { ...l, ...patch } });
  const act = useAction();
  const [testFrames, setTestFrames] = useState(8);
  const preset = GRID_PRESETS.find((g) => g.width === l.width && g.height === l.height);

  const setTree = (patch: Partial<TreeLayout>) => {
    const tree = { ...(prof.tree ?? DEFAULT_TREE), ...patch };
    set({ tree, ledCount: treeCount(tree) });
  };
  const treeTest = () =>
    act.run('Lighting the tree', async () => {
      const t = prof.tree!;
      stopLive(d);
      const ups = [
        ...Array.from({ length: t.topper }, (_, i) => ({ index: topperIndex(t, i), colour: 0 })),
        ...Array.from({ length: t.perStrand }, (_, k) => ({ index: strandIndex(t, 0, k), colour: 60 })),
        ...Array.from({ length: t.perStrand }, (_, k) => ({ index: strandIndex(t, 1, k), colour: 120 })),
        ...Array.from({ length: t.strands }, (_, s) => ({ index: strandIndex(t, s, 0), colour: WHITE })),
      ];
      await d.send([{ data: power(true), delayMs: 80 }, ...enterLive(), ...livePixels(ups, 20).map((data) => ({ data, delayMs: 20 }))], { replace: true });
    });
  const countTest = () =>
    act.run('Marking every 10th light', async () => {
      stopLive(d);
      const marks = Array.from({ length: Math.ceil(prof.ledCount / 10) + 1 }, (_, i) => ({ index: i * 10, colour: i % 5 === 0 ? 0 : WHITE }));
      await d.send([{ data: power(true), delayMs: 80 }, ...enterLive(), ...livePixels(marks, 20).map((data) => ({ data, delayMs: 20 }))], { replace: true });
    });

  const gridTest = () =>
    act.run('Lighting corners', async () => {
      stopLive(d);
      const corners = [
        { index: ledIndex(l, 0, 0), colour: 0 },
        { index: ledIndex(l, l.width - 1, 0), colour: 60 },
        { index: ledIndex(l, 0, l.height - 1), colour: 120 },
        { index: ledIndex(l, l.width - 1, l.height - 1), colour: WHITE },
      ];
      const arrow = Array.from({ length: Math.min(l.width, l.height) - 2 }, (_, i) => ({ index: ledIndex(l, i + 1, i + 1), colour: 30 }));
      await d.send([{ data: power(true), delayMs: 80 }, ...enterLive(), ...livePixels([...corners, ...arrow], 20).map((data) => ({ data, delayMs: 20 }))], {
        replace: true,
      });
    });

  const frameLimitTest = () =>
    act.run(`Testing ${testFrames} frames`, (progress) => {
      const n = l.width * l.height;
      const palette = [0, 60, 120, 30, 90, 150];
      const frames = Array.from({ length: testFrames }, (_, i) => new Uint8Array(n).fill(i === testFrames - 1 ? WHITE : palette[i % palette.length]));
      return uploadCurtain(d, frames, { speed: storedSpeedFor(1), brightness: 80, maxFrames: testFrames, onProgress: progress });
    });
  return (
    <Card
      title={d.name}
      actions={
        <>
          <span class={`dot ${d.status}`} /> {d.status}
          {d.status === 'disconnected' ? (
            <button onClick={() => d.connect().catch(() => undefined)}>Reconnect</button>
          ) : (
            <button onClick={() => d.requestInfo().catch(() => undefined)}>Read info</button>
          )}
          <button class="danger" onClick={() => removeDevice(d)}>
            Forget
          </button>
        </>
      }
    >
      <p class="hint">
        {d.info ? `Model ${d.info.model ?? '?'} · firmware ${d.info.firmware ?? '?'}` : 'No device info yet'} · writes up to {d.maxPacket} bytes
      </p>
      <div class="row wrap top">
        <div class="col">
          <Select
            label="This light is"
            value={prof.role}
            options={[
              ['curtain', 'Curtain (picture grid)'],
              ['star', 'Stars / string'],
            ]}
            onChange={(v) =>
              set(v === 'star' && !prof.tree ? { role: 'star', tree: { ...DEFAULT_TREE }, ledCount: treeCount(DEFAULT_TREE), maxScene: 8, sceneNames: { ...STAR_EFFECT_NAMES, ...prof.sceneNames } } : { role: v as Role })
            }
          />
          <Select
            label="Packet size"
            value={prof.packet}
            options={[
              ['auto', 'Automatic (20 bytes)'],
              ['large', 'Large (242 bytes, only for controllers that support it)'],
              ['small', 'Small (20 bytes)'],
            ]}
            onChange={(v) => set({ packet: v })}
          />
        </div>
        {prof.role === 'curtain' ? (
          <div class="col">
            <Select
              label="Grid size"
              value={preset ? `${l.width}x${l.height}` : 'custom'}
              options={[...GRID_PRESETS.map((g) => [`${g.width}x${g.height}`, g.label] as [string, string]), ['custom', 'Custom…']]}
              onChange={(v) => {
                if (v === 'custom') return;
                const [w, h] = v.split('x').map(Number);
                setLayout({ width: w, height: h });
              }}
            />
            <div class="row">
              <label class="field">
                <span>Columns</span>
                <input type="number" min={1} max={200} value={l.width} onChange={(e) => setLayout({ width: Number((e.target as HTMLInputElement).value) })} />
              </label>
              <label class="field">
                <span>Rows</span>
                <input type="number" min={1} max={100} value={l.height} onChange={(e) => setLayout({ height: Number((e.target as HTMLInputElement).value) })} />
              </label>
            </div>
            <Select
              label="Wiring"
              value={l.order}
              options={[
                ['column', 'Down each column'],
                ['row', 'Along each row'],
              ]}
              onChange={(v) => setLayout({ order: v })}
            />
            <Toggle label="Zig-zag wiring" checked={l.serpentine} onChange={(v) => setLayout({ serpentine: v })} />
            <Toggle label="Mirror left-right" checked={l.flipX} onChange={(v) => setLayout({ flipX: v })} />
            <Toggle label="Mirror top-bottom" checked={l.flipY} onChange={(v) => setLayout({ flipY: v })} />
            <button disabled={d.status !== 'connected'} onClick={gridTest}>
              Test layout
            </button>
            <p class="hint">
              Expect red top-left, yellow-green top-right, blue bottom-left, white bottom-right and an orange diagonal from the top-left. If not, change the settings above and test
              again.
            </p>
            <div class="row wrap">
              <label class="field">
                <span>Max frames to upload</span>
                <input
                  type="number"
                  min={1}
                  max={50}
                  value={prof.maxUploadFrames ?? DEFAULT_MAX_UPLOAD_FRAMES}
                  onChange={(e) => set({ maxUploadFrames: Math.max(1, Number((e.target as HTMLInputElement).value) || DEFAULT_MAX_UPLOAD_FRAMES) })}
                />
              </label>
              <label class="field">
                <span>Test frame count</span>
                <input type="number" min={2} max={30} value={testFrames} onChange={(e) => setTestFrames(Math.max(2, Number((e.target as HTMLInputElement).value) || 2))} />
              </label>
              <button disabled={d.status !== 'connected' || act.busy} onClick={frameLimitTest}>
                Test {testFrames} frames
              </button>
            </div>
            <p class="hint">
              The Hello Fairy app stops at 5 frames. Use Test to upload {testFrames} solid colours ending in white (~1 s each). If white appears with no blank or mixed frames,
              you can raise Max frames to upload.
            </p>
          </div>
        ) : (
          <div class="col">
            <Toggle
              label="Star topper with hanging strands"
              checked={!!prof.tree}
              onChange={(v) => set(v ? { tree: { ...DEFAULT_TREE }, ledCount: treeCount(DEFAULT_TREE) } : { tree: undefined })}
            />
            {prof.tree ? (
              <>
                <div class="row">
                  <label class="field">
                    <span>Star LEDs</span>
                    <input type="number" min={0} max={200} value={prof.tree.topper} onChange={(e) => setTree({ topper: Number((e.target as HTMLInputElement).value) })} />
                  </label>
                  <label class="field">
                    <span>Strands</span>
                    <input type="number" min={1} max={40} value={prof.tree.strands} onChange={(e) => setTree({ strands: Number((e.target as HTMLInputElement).value) })} />
                  </label>
                  <label class="field">
                    <span>LEDs per strand</span>
                    <input type="number" min={1} max={300} value={prof.tree.perStrand} onChange={(e) => setTree({ perStrand: Number((e.target as HTMLInputElement).value) })} />
                  </label>
                </div>
                <Select
                  label="Star is wired"
                  value={prof.tree.topperFirst ? 'first' : 'last'}
                  options={[
                    ['first', 'Before the strands'],
                    ['last', 'After the strands'],
                  ]}
                  onChange={(v) => setTree({ topperFirst: v === 'first' })}
                />
                <Select
                  label="Strands are wired"
                  value={prof.tree.strandOrder}
                  options={[
                    ['down', 'Top to bottom'],
                    ['up', 'Bottom to top'],
                    ['zigzag', 'Zig-zag (down, up, down…)'],
                  ]}
                  onChange={(v) => setTree({ strandOrder: v })}
                />
                <p class="hint">Total {treeCount(prof.tree)} LEDs.</p>
                <button disabled={d.status !== 'connected'} onClick={treeTest}>
                  Test tree wiring
                </button>
                <p class="hint">
                  Expect a red star, a green first strand, a blue second strand, and a white light at the top of every strand. If the star stays dark or the white lights are
                  at the bottom, change the two settings above.
                </p>
              </>
            ) : (
              <>
                <Slider label="Number of lights" value={prof.ledCount} min={5} max={1000} onInput={(v) => set({ ledCount: v })} />
                <button disabled={d.status !== 'connected'} onClick={countTest}>
                  Mark every 10th light
                </button>
                <p class="hint">Lights 0, 50, 100… turn red and every other 10th turns white, so you can count the string.</p>
              </>
            )}
            <Slider label="Number of built-in effects to show" value={prof.maxScene} min={5} max={120} onInput={(v) => set({ maxScene: v })} />
          </div>
        )}
      </div>
      {act.view}
    </Card>
  );
}

function Console() {
  const list = useStore(devices);
  useStore(deviceTick);
  const [id, setId] = useState('');
  const [hex, setHex] = useState('AA0000AA');
  const [wrap, setWrap] = useState(false);
  const act = useAction();
  const d = list.find((x) => x.id === id) ?? list[0];
  return (
    <Card title="Protocol console">
      <p class="hint">For experimenting with commands. With “Add header and checksum” on, type only TYPE and payload, e.g. 0201 for power on.</p>
      <div class="row wrap">
        <Select label="Light" value={d?.id ?? ''} options={list.map((x) => [x.id, x.name] as [string, string])} onChange={setId} />
        <input class="mono" value={hex} onInput={(e) => setHex((e.target as HTMLInputElement).value)} />
        <Toggle label="Add header and checksum" checked={wrap} onChange={setWrap} />
        <button
          disabled={!d}
          onClick={() =>
            act.run('Sending', async () => {
              const bytes = fromHex(hex);
              const data = wrap ? frame(bytes[0], bytes.slice(1)) : bytes;
              await d!.send([{ data, delayMs: 0 }]);
            })
          }
        >
          Send
        </button>
      </div>
      {act.view}
      <pre class="log">
        {(d?.log ?? [])
          .slice(-80)
          .map((e) => `${new Date(e.at).toLocaleTimeString()} ${e.dir.padEnd(5)} ${e.text}`)
          .join('\n')}
      </pre>
    </Card>
  );
}

export function Settings() {
  const list = useStore(devices);
  useStore(deviceTick);
  return (
    <div class="studio">
      {list.map((d) => (
        <DeviceSettings d={d} />
      ))}
      {!list.length && <p class="hint">Connect a light to change its settings.</p>}
      <Console />
    </div>
  );
}
