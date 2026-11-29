import { useMemo, useState } from 'preact/hooks';
import { OFF } from '../protocol/colour';
import { TEXT_MODES, TextMode } from '../protocol/commands';
import { scrollingTextFrames } from '../image/text';
import { runAction } from '../ble/lights';
import { useStore } from '../store/store';
import { editor, loadFrames } from './editor';
import { Card, ColourList, ColourPicker, NotConnected, Preview, Select, Slider, Toggle, useAction, useDevice } from './common';

const FONTS: [string, string][] = [
  ['sans-serif', 'Sans'],
  ['monospace', 'Monospace'],
  ['serif', 'Serif'],
  ['"Comic Sans MS", cursive', 'Comic'],
  ['Impact, fantasy', 'Impact'],
  ['"Courier New", monospace', 'Courier'],
];

const MODE_LABELS: Record<TextMode, string> = {
  static: 'Still',
  up: 'Scroll up once',
  down: 'Scroll down once',
  left: 'Scroll left once',
  right: 'Scroll right once',
  flash: 'Flash',
  breath: 'Breathe',
  'up-loop': 'Scroll up, repeat',
  'down-loop': 'Scroll down, repeat',
  'left-loop': 'Scroll left, repeat',
  'right-loop': 'Scroll right, repeat',
  jump: 'Jump',
};

export function TextPanel(p: { onDone: () => void }) {
  const s = useStore(editor);
  const d = useDevice('curtain');
  const [text, setText] = useState('MERRY CHRISTMAS');
  const [colours, setColours] = useState([0, 60]);
  const [mode, setMode] = useState<TextMode>('left-loop');
  const [speed, setSpeed] = useState(60);
  const [brightness, setBrightness] = useState(80);
  const [font, setFont] = useState('sans-serif');
  const [bold, setBold] = useState(true);
  const [step, setStep] = useState(1);
  const [bg, setBg] = useState(OFF);
  const act = useAction();

  const frames = useMemo(
    () => (text ? scrollingTextFrames(text, { width: s.width, height: s.height, font, bold, colours, background: bg, step, threshold: 0.45 }) : []),
    [text, s.width, s.height, font, bold, colours, bg, step],
  );

  return (
    <div class="split">
      <div class="main">
        <Card title="Scrolling text">
          <input class="big-input" value={text} maxLength={200} onInput={(e) => setText((e.target as HTMLInputElement).value)} placeholder="Type your message" />
          <h4>Colours (one per letter, repeating)</h4>
          <ColourList value={colours} onChange={setColours} />
        </Card>
        <Card title="Option A · Use the light's own font">
          <p class="hint">Fast to send and keeps running after you disconnect. Letters A–Z, numbers and punctuation only, up to 40 characters.</p>
          {!d && <NotConnected role="curtain" />}
          <div class="row wrap">
            <Select label="Movement" value={mode} options={(Object.keys(TEXT_MODES) as TextMode[]).map((m) => [m, MODE_LABELS[m]])} onChange={setMode} />
            <Slider label="Speed" value={speed} min={1} max={100} onInput={setSpeed} />
            <Slider label="Brightness" value={brightness} min={5} max={100} onInput={setBrightness} suffix="%" />
          </div>
          <button
            class="primary"
            disabled={!d || act.busy}
            onClick={() => act.run('Sending text', () => runAction(d!, { type: 'text', text, mode, colours, speed, brightness }))}
          >
            Send text to curtain
          </button>
          {act.view}
        </Card>
        <Card title="Option B · Any font, as an animation">
          <p class="hint">Draws the text with a font from this device and turns it into frames you can edit, save and play live. Works with emoji and symbols too.</p>
          <div class="row wrap">
            <Select label="Font" value={font} options={FONTS} onChange={setFont} />
            <Toggle label="Bold" checked={bold} onChange={setBold} />
            <Slider label="Pixels per frame" value={step} min={1} max={4} onInput={setStep} />
          </div>
          <h4>Background</h4>
          <ColourPicker value={bg} onChange={setBg} compact />
          {frames.length > 0 && <Preview frames={frames} width={s.width} height={s.height} fps={12} />}
          <p class="hint">{frames.length} frames</p>
          <button
            onClick={() => {
              loadFrames(frames, { fps: Math.max(s.fps, 10), name: text.slice(0, 24) });
              p.onDone();
            }}
          >
            Open in editor
          </button>
        </Card>
      </div>
    </div>
  );
}
