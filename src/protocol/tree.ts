/**
 * Shape of a "star topper + cascading strands" light, e.g. 24 topper LEDs and 9 strands of 40.
 * The wiring order isn't reported by the controller, so it is configurable and checked with a test pattern.
 */
export interface TreeLayout {
  topper: number;
  strands: number;
  perStrand: number;
  /** Whether the topper LEDs come before or after the strands on the wire. */
  topperFirst: boolean;
  /** `down`: each strand starts at the top. `zigzag`: alternate strands run back up. */
  strandOrder: 'down' | 'up' | 'zigzag';
}

/** The Hello Fairy star light: a star on top plus 9 strands, about 317 strand LEDs in total (≈35 each). */
export const DEFAULT_TREE: TreeLayout = { topper: 24, strands: 9, perStrand: 35, topperFirst: true, strandOrder: 'down' };

export const treeCount = (t: TreeLayout) => t.topper + t.strands * t.perStrand;

/** Where each LED sits: on the topper (index around the star) or on a strand (0 = top of the strand). */
export type TreePos = { part: 'topper'; i: number } | { part: 'strand'; strand: number; depth: number };

export function treePositions(t: TreeLayout): TreePos[] {
  const out: TreePos[] = [];
  const topper = () => {
    for (let i = 0; i < t.topper; i++) out.push({ part: 'topper', i });
  };
  if (t.topperFirst) topper();
  for (let s = 0; s < t.strands; s++) {
    for (let k = 0; k < t.perStrand; k++) {
      const down = t.strandOrder === 'down' || (t.strandOrder === 'zigzag' && s % 2 === 0);
      out.push({ part: 'strand', strand: s, depth: down ? k : t.perStrand - 1 - k });
    }
  }
  if (!t.topperFirst) topper();
  return out;
}

/** Wire index for a strand LED, the inverse of treePositions. */
export function strandIndex(t: TreeLayout, strand: number, depth: number): number {
  const down = t.strandOrder === 'down' || (t.strandOrder === 'zigzag' && strand % 2 === 0);
  const k = down ? depth : t.perStrand - 1 - depth;
  return (t.topperFirst ? t.topper : 0) + strand * t.perStrand + k;
}

export const topperIndex = (t: TreeLayout, i: number) => (t.topperFirst ? 0 : t.strands * t.perStrand) + i;

/**
 * Points spaced evenly around a five-pointed star outline (point up), for drawing the topper.
 * Returns [x, y] offsets for a star of outer radius 1.
 */
export function starOutline(count: number, inner = 0.42): [number, number][] {
  const verts: [number, number][] = Array.from({ length: 10 }, (_, k) => {
    const r = k % 2 ? inner : 1;
    const a = -Math.PI / 2 + (k * Math.PI) / 5;
    return [Math.cos(a) * r, Math.sin(a) * r];
  });
  const seg = verts.map((v, k) => Math.hypot(verts[(k + 1) % 10][0] - v[0], verts[(k + 1) % 10][1] - v[1]));
  const total = seg.reduce((a, b) => a + b, 0);
  return Array.from({ length: count }, (_, i) => {
    let d = (i / count) * total;
    let k = 0;
    while (d > seg[k]) d -= seg[k++];
    const [x0, y0] = verts[k], [x1, y1] = verts[(k + 1) % 10];
    const u = d / seg[k];
    return [x0 + (x1 - x0) * u, y0 + (y1 - y0) * u];
  });
}

/**
 * The star on top isn't individually controllable (only warm white or colour), so only the strands
 * are sent to the light. Frames are already in wiring order, so this just drops the star's entries.
 */
export function toStrandOrder(t: TreeLayout, frame: ArrayLike<number>): Uint8Array {
  const pos = treePositions(t);
  return Uint8Array.from(pos.flatMap((p, i) => (p.part === 'strand' ? [frame[i]] : [])));
}

/** Moves every strand's colours to the next strand (rotating the pattern around the tree). */
export function rotate(t: TreeLayout, f: Uint8Array, dir: number) {
  const pos = treePositions(t);
  const src = f.slice();
  const index = new Map<string, number>();
  pos.forEach((p, i) => p.part === 'strand' && index.set(`${p.strand}:${p.depth}`, i));
  pos.forEach((p, i) => {
    if (p.part !== 'strand') return;
    const from = index.get(`${(p.strand - dir + t.strands) % t.strands}:${p.depth}`);
    if (from !== undefined) f[i] = src[from];
  });
}

/** Moves colours down (or up) every strand, wrapping round. */
export function slide(t: TreeLayout, f: Uint8Array, dir: number) {
  const pos = treePositions(t);
  const src = f.slice();
  const index = new Map<string, number>();
  pos.forEach((p, i) => p.part === 'strand' && index.set(`${p.strand}:${p.depth}`, i));
  pos.forEach((p, i) => {
    if (p.part !== 'strand') return;
    const from = index.get(`${p.strand}:${(p.depth - dir + t.perStrand) % t.perStrand}`);
    if (from !== undefined) f[i] = src[from];
  });
}

const sameShape = (a: TreeLayout, b: TreeLayout) =>
  a.topper === b.topper && a.strands === b.strands && a.perStrand === b.perStrand && a.topperFirst === b.topperFirst && a.strandOrder === b.strandOrder;

/**
 * Fits a frame drawn for one tree onto a differently sized tree, matching strands and relative height,
 * so a pattern made for 9 strands of 35 also plays on 9 strands of 25.
 */
export function fitTree(from: TreeLayout, to: TreeLayout, f: ArrayLike<number>): Uint8Array {
  if (sameShape(from, to)) return Uint8Array.from(f);
  const out = new Uint8Array(treeCount(to)).fill(0xfe);
  treePositions(to).forEach((p, i) => {
    if (p.part === 'topper') {
      if (from.topper) out[i] = f[topperIndex(from, p.i % from.topper)];
      return;
    }
    const s = Math.min(from.strands - 1, Math.floor((p.strand * from.strands) / to.strands));
    const depth = Math.min(from.perStrand - 1, Math.floor(((p.depth + 0.5) * from.perStrand) / to.perStrand));
    out[i] = f[strandIndex(from, s, depth)];
  });
  return out;
}

/** Guesses the tree a saved pattern was drawn for from its LED count, assuming the usual star and strand count. */
export function inferTree(count: number): TreeLayout | undefined {
  const rest = count - DEFAULT_TREE.topper;
  return rest > 0 && rest % DEFAULT_TREE.strands === 0 ? { ...DEFAULT_TREE, perStrand: rest / DEFAULT_TREE.strands } : undefined;
}
