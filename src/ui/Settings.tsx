import { useState } from 'preact/hooks';
import { FairyDevice } from '../ble/device';
import { devices, deviceTick, removeDevice, stopLive } from '../ble/lights';
import { enterLive, livePixels, power } from '../protocol/commands';
import { frame, fromHex } from '../protocol/frame';
import { GRID_PRESETS, ledIndex } from '../protocol/layout';
import { WHITE } from '../protocol/colour';
import { Role, profileFor, profiles, updateProfile, useStore } from '../store/store';
import { Card, Select, Slider, Toggle, useAction } from './common';

function DeviceSettings({ d }: { d: FairyDevice }) {
  useStore(profiles);
  const prof = profileFor(d.name, d.info?.model);
  const l = prof.layout;
  const set = (patch: Partial<typeof prof>) => updateProfile(d.name, patch);
  const setLayout = (patch: Partial<typeof l>) => set({ layout: { ...l, ...patch } });
  const act = useAction();
  const preset = GRID_PRESETS.find((g) => g.width === l.width && g.height === l.height);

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
  const countTest = () =>
    act.run('Marking every 10th light', async () => {
      stopLive(d);
      const marks = Array.from({ length: Math.ceil(prof.ledCount / 10) + 1 }, (_, i) => ({ index: i * 10, colour: i % 5 === 0 ? 0 : WHITE }));
      await d.send([{ data: power(true), delayMs: 80 }, ...enterLive(), ...livePixels(marks, 20).map((data) => ({ data, delayMs: 20 }))], { replace: true });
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
            onChange={(v) => set({ role: v as Role })}
          />
          <Select
            label="Pattern command format"
            value={prof.sceneEncoding}
            options={[
              ['wide', 'Format A (brightness only)'],
              ['bytes', 'Format B (brightness + speed)'],
            ]}
            onChange={(v) => set({ sceneEncoding: v })}
          />
          <Slider label="Number of built-in patterns" value={prof.maxScene} min={10} max={255} onInput={(v) => set({ maxScene: v })} />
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
          </div>
        ) : (
          <div class="col">
            <Slider label="Number of lights" value={prof.ledCount} min={5} max={1000} onInput={(v) => set({ ledCount: v })} />
            <button disabled={d.status !== 'connected'} onClick={countTest}>
              Mark every 10th light
            </button>
            <p class="hint">Lights 0, 50, 100… turn red and every other 10th turns white, so you can count the string.</p>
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
