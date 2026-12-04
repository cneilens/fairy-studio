import { useState } from 'preact/hooks';
import { OFF } from '../protocol/colour';
import { Direction, TEXT_MODES, TextMode, TopperMode, power, topperMode } from '../protocol/commands';
import { deviceFor, devices, runAction, sendBuilt, starLights } from '../ble/lights';
import { LightAction, Role, Scene, library, scenes, useStore } from '../store/store';
import { Card, ColourPicker, Select, Slider, useAction } from './common';

const DEFAULTS: Record<LightAction['type'], LightAction> = {
  off: { type: 'off' },
  colour: { type: 'colour', hue: 0, saturation: 100, brightness: 80 },
  builtin: { type: 'builtin', scene: 1, brightness: 80, speed: 50 },
  design: { type: 'design', designId: '', play: 'upload', speed: 50, direction: Direction.Static, brightness: 80 },
  text: { type: 'text', text: 'HELLO', mode: 'left-loop', colours: [0], speed: 50, brightness: 80 },
};

function describe(a?: LightAction) {
  if (!a) return 'unchanged';
  switch (a.type) {
    case 'off':
      return 'off';
    case 'colour':
      return a.saturation ? `colour ${a.hue}°` : 'white';
    case 'builtin':
      return `built-in effect ${a.scene}`;
    case 'design':
      return `${library.get().designs.find((d) => d.id === a.designId)?.name ?? 'missing design'} (${a.play})`;
    case 'text':
      return `text “${a.text}”`;
  }
}

function ActionEditor(p: { role: Role; value?: LightAction; onChange: (a?: LightAction) => void }) {
  const lib = useStore(library);
  const a = p.value;
  const designs = lib.designs.filter((d) => (p.role === 'star' ? d.kind === 'pattern' : d.kind !== 'pattern'));
  const patch = (x: Partial<LightAction>) => p.onChange({ ...a!, ...x } as LightAction);
  return (
    <div class="action-editor">
      <Select
        label={p.role === 'curtain' ? 'Curtain' : 'Stars'}
        value={a?.type ?? 'none'}
        options={[
          ['none', 'Leave as is'],
          ['off', 'Turn off'],
          ['colour', 'Solid colour'],
          ...(p.role === 'curtain'
            ? ([
                ['design', 'Saved picture / animation'],
                ['text', 'Text'],
              ] as [string, string][])
            : ([
                ['builtin', 'Built-in effect'],
                ['design', 'Saved custom pattern'],
              ] as [string, string][])),
        ]}
        onChange={(t) => p.onChange(t === 'none' ? undefined : { ...DEFAULTS[t as LightAction['type']] })}
      />
      {a?.type === 'colour' && (
        <>
          <ColourPicker
            value={a.saturation ? Math.round(a.hue / 2) : 0xff}
            onChange={(b) => patch(b === OFF ? { brightness: 0 } : b === 0xff ? { saturation: 0 } : { hue: b * 2, saturation: 100 })}
          />
          <Slider label="Brightness" value={a.brightness} min={1} max={100} onInput={(v) => patch({ brightness: v })} />
        </>
      )}
      {a?.type === 'builtin' && (
        <>
          <Slider label="Effect" value={a.scene} min={1} max={120} onInput={(v) => patch({ scene: v })} />
          <Slider label="Brightness" value={a.brightness} min={5} max={100} onInput={(v) => patch({ brightness: v })} />
          <Slider label="Speed" value={a.speed} min={1} max={100} onInput={(v) => patch({ speed: v })} />
        </>
      )}
      {a?.type === 'design' && (
        <>
          <Select
            label="Design"
            value={a.designId}
            options={[['', 'Choose…'], ...designs.map((d) => [d.id, d.name] as [string, string])]}
            onChange={(v) => patch({ designId: v })}
          />
          <Select
            label="How"
            value={a.play}
            options={[
              ['upload', 'Upload (keeps playing)'],
              ['live', 'Play live from this device'],
            ]}
            onChange={(v) => patch({ play: v })}
          />
          <Slider label="Brightness" value={a.brightness} min={5} max={100} onInput={(v) => patch({ brightness: v })} />
        </>
      )}
      {a?.type === 'text' && (
        <>
          <input value={a.text} maxLength={40} onInput={(e) => patch({ text: (e.target as HTMLInputElement).value })} />
          <Select label="Movement" value={a.mode} options={(Object.keys(TEXT_MODES) as TextMode[]).map((m) => [m, m])} onChange={(v) => patch({ mode: v })} />
          <ColourPicker value={a.colours[0]} onChange={(b) => patch({ colours: [b] })} />
        </>
      )}
    </div>
  );
}

export function Scenes() {
  const list = useStore(scenes).scenes;
  useStore(devices);
  const [editing, setEditing] = useState<Scene | null>(null);
  const act = useAction();

  const apply = (s: Scene) =>
    act.run(`Applying ${s.name}`, async () => {
      const jobs: Promise<unknown>[] = [];
      const curtain = deviceFor('curtain');
      if (s.curtain && curtain?.status === 'connected') jobs.push(runAction(curtain, s.curtain));
      // Scenes set every star light, whichever one the Stars tab is showing.
      for (const star of starLights().filter((d) => d.status === 'connected')) {
        if (s.star) jobs.push(runAction(star, s.star));
        if (s.starTopper) jobs.push(sendBuilt(star, () => [{ data: topperMode(s.starTopper!), delayMs: 80 }], { stopLive: false }));
      }
      if (!jobs.length) throw new Error('No connected lights for this scene');
      await Promise.all(jobs);
    });
  const all = (on: boolean) =>
    act.run(on ? 'All on' : 'All off', () =>
      Promise.all(devices.get().filter((d) => d.status === 'connected').map((d) => sendBuilt(d, () => [{ data: power(on), delayMs: 50 }], { replace: true }))),
    );

  return (
    <div class="studio">
      <Card
        title="Scenes"
        actions={
          <>
            <button onClick={() => all(true)}>All on</button>
            <button onClick={() => all(false)}>All off</button>
            <button class="primary" onClick={() => setEditing({ id: crypto.randomUUID(), name: 'New scene' })}>
              ＋ New scene
            </button>
          </>
        }
      >
        <p class="hint">A scene sets both lights at once, for example a snowman on the curtain with the star light in icy blue and a warm white star on top.</p>
        {act.view}
        <div class="scene-list">
          {list.map((s) => (
            <div class="scene-card">
              <button class="primary big" onClick={() => apply(s)}>
                {s.name}
              </button>
              <small>
                Curtain: {describe(s.curtain)} · Stars: {describe(s.star)}
                {s.starTopper ? ` · star on top: ${s.starTopper}` : ''}
              </small>
              <div class="row">
                <button class="small" onClick={() => setEditing(s)}>
                  Edit
                </button>
                <button class="small danger" onClick={() => scenes.set((x) => ({ scenes: x.scenes.filter((y) => y.id !== s.id) }))}>
                  Delete
                </button>
              </div>
            </div>
          ))}
          {!list.length && <p class="hint">No scenes yet.</p>}
        </div>
      </Card>
      {editing && (
        <Card title="Edit scene">
          <label class="field">
            <span>Name</span>
            <input value={editing.name} onInput={(e) => setEditing({ ...editing, name: (e.target as HTMLInputElement).value })} />
          </label>
          <div class="row wrap top">
            <ActionEditor role="curtain" value={editing.curtain} onChange={(a) => setEditing({ ...editing, curtain: a })} />
            <div class="col">
              <ActionEditor role="star" value={editing.star} onChange={(a) => setEditing({ ...editing, star: a })} />
              <Select
                label="Star on top"
                value={editing.starTopper ?? 'leave'}
                options={[
                  ['leave', 'Leave as is'],
                  ['warm', 'Warm white'],
                  ['colour', 'Colour'],
                  ['off', 'Off'],
                ]}
                onChange={(v) => setEditing({ ...editing, starTopper: v === 'leave' ? undefined : (v as TopperMode) })}
              />
            </div>
          </div>
          <div class="row">
            <button
              class="primary"
              onClick={() => {
                scenes.set((x) => ({ scenes: x.scenes.some((y) => y.id === editing.id) ? x.scenes.map((y) => (y.id === editing.id ? editing : y)) : [...x.scenes, editing] }));
                setEditing(null);
              }}
            >
              Save scene
            </button>
            <button onClick={() => apply(editing)}>Try it</button>
            <button onClick={() => setEditing(null)}>Cancel</button>
          </div>
        </Card>
      )}
    </div>
  );
}
