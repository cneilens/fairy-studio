import { useEffect, useState } from 'preact/hooks';
import { ConvertOptions, DEFAULT_CONVERT, convertImage, loadImage } from '../image/convert';
import { DecodedFrame, decodeGif } from '../image/gif';
import { editor, loadFrames } from './editor';
import { useStore } from '../store/store';
import { Card, Preview, Select, Slider, Toggle } from './common';

type Source = { kind: 'image'; img: HTMLImageElement; url: string; name: string } | { kind: 'gif'; frames: DecodedFrame[]; url: string; name: string };

export function ImageImport(p: { onDone: () => void }) {
  const s = useStore(editor);
  const [src, setSrc] = useState<Source>();
  const [opts, setOpts] = useState(DEFAULT_CONVERT);
  const [error, setError] = useState('');
  const [result, setResult] = useState<Uint8Array[]>([]);
  const [every, setEvery] = useState(1);

  const open = async (file?: File | null) => {
    if (!file) return;
    setError('');
    try {
      const url = URL.createObjectURL(file);
      const name = file.name.replace(/\.[^.]+$/, '');
      if (file.type === 'image/gif') {
        const frames = await decodeGif(file);
        setSrc({ kind: 'gif', frames, url, name });
        setEvery(Math.max(1, Math.ceil(frames.length / 40)));
      } else setSrc({ kind: 'image', img: await loadImage(file), url, name });
    } catch (e) {
      setError((e as Error).message);
    }
  };

  useEffect(() => {
    const paste = (e: ClipboardEvent) => open(Array.from(e.clipboardData?.files ?? []).find((f) => f.type.startsWith('image/')));
    window.addEventListener('paste', paste);
    return () => window.removeEventListener('paste', paste);
  }, []);

  useEffect(() => {
    if (!src) return;
    const o: ConvertOptions = { ...opts, width: s.width, height: s.height };
    if (src.kind === 'image') setResult([convertImage(src.img, o)]);
    else setResult(src.frames.filter((_, i) => i % every === 0).map((f) => convertImage(f.canvas, o)));
  }, [src, opts, s.width, s.height, every]);

  const gifFps =
    src?.kind === 'gif' ? Math.max(1, Math.min(30, Math.round(1000 / ((src.frames.reduce((a, f) => a + f.delayMs, 0) / src.frames.length) * every)))) : s.fps;
  const set = <K extends keyof typeof opts>(k: K) => (v: (typeof opts)[K]) => setOpts((o) => ({ ...o, [k]: v }));

  return (
    <div class="split">
      <div class="main">
        <Card title="Picture or animated GIF">
          <label
            class="drop"
            onDragOver={(e) => e.preventDefault()}
            onDrop={(e) => {
              e.preventDefault();
              open(e.dataTransfer?.files[0]);
            }}
          >
            <input type="file" accept="image/*" onChange={(e) => open((e.target as HTMLInputElement).files?.[0])} />
            <span>Drop a photo, drawing or GIF here, click to choose one, or paste with ⌘V</span>
          </label>
          {error && <p class="status error">{error}</p>}
          {src && (
            <div class="compare">
              <figure>
                <img src={src.url} />
                <figcaption>Original</figcaption>
              </figure>
              <figure>
                <Preview frames={result} width={s.width} height={s.height} fps={gifFps} />
                <figcaption>
                  On the curtain ({s.width}×{s.height}
                  {result.length > 1 ? `, ${result.length} frames` : ''})
                </figcaption>
              </figure>
            </div>
          )}
          {src && (
            <div class="row wrap">
              <button
                class="primary"
                onClick={() => {
                  loadFrames(result, { fps: gifFps, name: src.name });
                  p.onDone();
                }}
              >
                Open in editor
              </button>
              <button
                onClick={() => {
                  loadFrames(result, { append: true });
                  p.onDone();
                }}
              >
                Add after current frames
              </button>
            </div>
          )}
        </Card>
      </div>
      <div class="side">
        <Card title="Conversion">
          <p class="hint">
            The lights show one colour per bulb with no dimming, so each pixel becomes a pure colour, white, or off. Tune these until the preview looks right.
          </p>
          <Select
            label="Framing"
            value={opts.fit}
            options={[
              ['cover', 'Fill (crop edges)'],
              ['contain', 'Fit whole picture'],
              ['stretch', 'Stretch'],
            ]}
            onChange={set('fit')}
          />
          <Slider label="Turn off below brightness" value={Math.round(opts.offBelow * 100)} min={0} max={90} suffix="%" onInput={(v) => set('offBelow')(v / 100)} />
          <Slider label="White below colourfulness" value={Math.round(opts.whiteBelow * 100)} min={0} max={90} suffix="%" onInput={(v) => set('whiteBelow')(v / 100)} />
          <Slider label="Contrast" value={Math.round(opts.contrast * 100)} min={-80} max={80} onInput={(v) => set('contrast')(v / 100)} />
          <Slider label="Colour boost" value={Math.round(opts.saturation * 100)} min={0} max={200} suffix="%" onInput={(v) => set('saturation')(v / 100)} />
          <Toggle label="Dither (shade with patterns of dots)" checked={opts.dither} onChange={set('dither')} />
          <Toggle label="Invert" checked={opts.invert} onChange={set('invert')} />
          {src?.kind === 'gif' && (
            <Slider label="Keep every Nth GIF frame" value={every} min={1} max={10} onInput={setEvery} />
          )}
          <button class="small" onClick={() => setOpts(DEFAULT_CONVERT)}>
            Reset
          </button>
        </Card>
      </div>
    </div>
  );
}
