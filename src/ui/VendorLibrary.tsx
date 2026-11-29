import { useEffect, useMemo, useState } from 'preact/hooks';
import { fromHex } from '../protocol/frame';
import { useStore } from '../store/store';
import { editor, fitFrame, loadFrames } from './editor';
import { Card, Preview, Select } from './common';

interface VendorItem {
  id: string;
  name: string;
  product: string;
  category: string;
  w: number;
  h: number;
  frames: number;
  fps: number;
  thumb: string;
}

const PAGE = 48;
const label = (c: string) => c.replace(/([a-z])([A-Z])/g, '$1 $2').replace(/^./, (x) => x.toUpperCase());

/**
 * Pictures and animations extracted from the vendor app by tools/import_vendor.py.
 * They live in public/vendor/, which is git-ignored, so this only appears in a local copy.
 */
export function VendorLibrary(p: { openCurtain: () => void }) {
  const s = useStore(editor);
  const [items, setItems] = useState<VendorItem[] | null>(null);
  const [fit, setFit] = useState<'exact' | 'small' | 'all'>('exact');
  const [category, setCategory] = useState('all');
  const [page, setPage] = useState(0);
  const [busy, setBusy] = useState('');

  useEffect(() => {
    fetch('./vendor/index.json')
      .then((r) => (r.ok ? r.json() : null))
      .then(setItems)
      .catch(() => setItems(null));
  }, []);

  const sized = useMemo(
    () =>
      (items ?? []).filter((i) =>
        fit === 'exact' ? i.w === s.width && i.h === s.height : fit === 'small' ? i.w <= s.width && i.h <= s.height : true,
      ),
    [items, fit, s.width, s.height],
  );
  const categories = useMemo(() => [...new Set(sized.map((i) => i.category))].sort(), [sized]);
  const shown = sized.filter((i) => category === 'all' || i.category === category);
  const pageItems = shown.slice(page * PAGE, (page + 1) * PAGE);

  useEffect(() => setPage(0), [fit, category]);

  if (!items) {
    return (
      <Card title="Vendor pictures">
        <p class="hint">
          Not available here. In a local copy, run <code>python3 tools/import_vendor.py hellofairy.apk</code> to extract the Hello Fairy app's pictures, then{' '}
          <code>npm run dev</code>.
        </p>
      </Card>
    );
  }

  const open = async (item: VendorItem) => {
    setBusy(item.id);
    try {
      const data = await (await fetch(`./vendor/items/${item.id}.json`)).json();
      const frames = (data.frames as string[]).map((hex) => fitFrame(fromHex(hex), data.w, data.h, s.width, s.height));
      loadFrames(frames, { fps: data.fps, name: item.name });
      p.openCurtain();
    } finally {
      setBusy('');
    }
  };

  return (
    <Card title={`Vendor pictures (${shown.length})`}>
      <p class="hint">From the Hello Fairy app. Open one in the editor to change it, then upload or play it like your own designs.</p>
      <div class="row wrap">
        <Select
          label="Size"
          value={fit}
          options={[
            ['exact', `Made for ${s.width}×${s.height}`],
            ['small', `Fits ${s.width}×${s.height} (smaller ones centred)`],
            ['all', 'All sizes (larger ones cropped)'],
          ]}
          onChange={setFit}
        />
        <Select label="Category" value={category} options={[['all', 'All'], ...categories.map((c) => [c, label(c)] as [string, string])]} onChange={setCategory} />
        <button class="small" disabled={page === 0} onClick={() => setPage(page - 1)}>
          ◀
        </button>
        <span class="hint">
          Page {page + 1} of {Math.max(1, Math.ceil(shown.length / PAGE))}
        </span>
        <button class="small" disabled={(page + 1) * PAGE >= shown.length} onClick={() => setPage(page + 1)}>
          ▶
        </button>
      </div>
      <div class="library vendor">
        {pageItems.map((i) => (
          <button class="design" title={`${i.name} · ${i.w}×${i.h}`} disabled={!!busy} onClick={() => open(i)}>
            <Preview frames={[fromHex(i.thumb)]} width={i.w} height={i.h} fps={1} />
            <b>{i.name}</b>
            <small>
              {label(i.category)} · {i.w}×{i.h}
              {i.frames > 1 ? ` · ${i.frames} frames` : ''}
            </small>
            {busy === i.id && <small>Opening…</small>}
          </button>
        ))}
      </div>
    </Card>
  );
}
