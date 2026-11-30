import { Design, decodeFrame, deleteDesign, exportAll, importAll, library, useStore } from '../store/store';
import { editor } from './editor';
import { Card, Preview } from './common';
import { CurtainExamples, StarExamples } from './Examples';
import { openInStarEditor } from './StarEditor';
import { OFF } from '../protocol/colour';

function thumbFrames(d: Design) {
  const frames = d.frames.map(decodeFrame);
  if (d.kind !== 'pattern') return { frames, w: d.width, h: d.height };
  const w = Math.min(d.width, 25), h = Math.ceil(d.width / w);
  return {
    frames: frames.map((f) => {
      const o = new Uint8Array(w * h).fill(OFF);
      o.set(f);
      return o;
    }),
    w,
    h,
  };
}

export function Library(p: { openCurtain: () => void; openStars: () => void }) {
  const { designs } = useStore(library);

  const download = () => {
    const blob = new Blob([exportAll()], { type: 'application/json' });
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = `fairy-studio-${new Date().toISOString().slice(0, 10)}.json`;
    a.click();
  };
  const upload = async (f?: File) => {
    if (!f) return;
    try {
      importAll(await f.text());
    } catch (e) {
      alert((e as Error).message);
    }
  };

  return (
    <div class="studio">
      <Card
        title="Library"
        actions={
          <>
            <button onClick={download}>⬇ Export everything</button>
            <label class="button">
              ⬆ Import
              <input type="file" accept="application/json" hidden onChange={(e) => upload((e.target as HTMLInputElement).files?.[0])} />
            </label>
          </>
        }
      >
        <p class="hint">Designs are saved in this browser. Export to back them up or move them to another device.</p>
        <div class="library">
          {designs.map((d) => {
            const t = thumbFrames(d);
            return (
              <div class="design">
                <Preview frames={t.frames} width={t.w} height={t.h} fps={d.fps} />
                <b>{d.name}</b>
                <small>
                  {d.kind} · {d.kind === 'pattern' ? `${d.width} lights` : `${d.width}×${d.height}`} · {d.frames.length} frame{d.frames.length > 1 ? 's' : ''}
                </small>
                <div class="row">
                  {d.kind === 'pattern' && (
                    <button
                      class="small"
                      onClick={() => {
                        openInStarEditor(d.frames.map(decodeFrame), d.fps, d.name, d.id);
                        p.openStars();
                      }}
                    >
                      Edit
                    </button>
                  )}
                  {d.kind !== 'pattern' && (
                    <button
                      class="small"
                      onClick={() => {
                        editor.set({ width: d.width, height: d.height, frames: d.frames.map(decodeFrame), current: 0, fps: d.fps, name: d.name, designId: d.id });
                        p.openCurtain();
                      }}
                    >
                      Open
                    </button>
                  )}
                  <button class="small danger" onClick={() => confirm(`Delete “${d.name}”?`) && deleteDesign(d.id)}>
                    Delete
                  </button>
                </div>
              </div>
            );
          })}
          {!designs.length && <p class="hint">Nothing saved yet. Use 💾 Save in the curtain editor or the pattern designer.</p>}
        </div>
      </Card>
      <CurtainExamples openCurtain={p.openCurtain} />
      <StarExamples onEdit={p.openStars} />
    </div>
  );
}
