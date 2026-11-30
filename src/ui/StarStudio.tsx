import { useEffect, useRef, useState } from 'preact/hooks';
import { OFF, WHITE, byteToCss } from '../protocol/colour';
import { TopperMode, power, sceneSpeed, topperMode } from '../protocol/commands';
import { runAction, sendBuilt } from '../ble/lights';
import { profileFor, profiles, updateProfile, useStore } from '../store/store';
import { Card, ColourPicker, NotConnected, Select, Slider, Toggle, useAction, useDevice } from './common';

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
  const max = prof?.maxScene ?? 30;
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
        The light doesn't report effect names or how many it has, so name the ones you like as you find them; use Tour to step through them hands-free. Change the number of
        effects shown in Settings.
      </p>
    </Card>
  );
}

export function StarStudio() {
  return (
    <div class="studio">
      <SolidColour />
      <Topper />
      <BuiltIn />
      <p class="hint">
        This light can show solid colours and its own built-in effects, but it can't display custom pictures or patterns, so there are no star designs to choose from.
      </p>
    </div>
  );
}
