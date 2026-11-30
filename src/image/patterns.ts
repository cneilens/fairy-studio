import { OFF, WHITE } from '../protocol/colour';
import { TreeLayout, treeCount, treePositions } from '../protocol/tree';

export const PATTERN_KINDS = {
  chase: 'Chase – blocks of colour run along the string',
  stripes: 'Stripes – repeating bands that scroll',
  rainbow: 'Rainbow – a moving hue gradient',
  twinkle: 'Twinkle – random lights blink on and off',
  alternate: 'Alternate – two sets of lights swap',
  cycle: 'Colour cycle – the whole string steps through colours',
  comet: 'Comet – a bright head with a shifting tail',
  fill: 'Fill – colours pour in, then drain',
  cascade: 'Cascade – drops fall down every strand (tree)',
  spin: 'Spin – colours rotate around the strands (tree)',
  rise: 'Rise – the tree fills from the bottom up (tree)',
  starburst: 'Starburst – the star spins while the strands glow (tree)',
} as const;
export const TREE_KINDS: PatternKind[] = ['cascade', 'spin', 'rise', 'starburst'];
export type PatternKind = keyof typeof PATTERN_KINDS;

export interface PatternSpec {
  kind: PatternKind;
  /** Hue bytes to use, in order. */
  colours: number[];
  /** Band, block or tail length in LEDs. */
  size: number;
  /** Twinkle: share of LEDs lit (0-1). */
  density: number;
  /** Number of frames in one loop (some kinds derive their own). */
  frames: number;
  reverse: boolean;
  seed: number;
}

export const DEFAULT_PATTERN: PatternSpec = {
  kind: 'chase',
  colours: [0, 60, 120, WHITE],
  size: 3,
  density: 0.3,
  frames: 24,
  reverse: false,
  seed: 1,
};

function rng(seed: number) {
  let s = seed >>> 0 || 1;
  return () => {
    s ^= s << 13;
    s ^= s >>> 17;
    s ^= s << 5;
    return (s >>> 0) / 0xffffffff;
  };
}

const mod = (a: number, n: number) => ((a % n) + n) % n;

/** Builds one loop of a pattern for a string of `count` LEDs. */
export function generatePattern(spec: PatternSpec, count: number, tree?: TreeLayout): Uint8Array[] {
  if ((TREE_KINDS as string[]).includes(spec.kind)) {
    // Without a tree shape, treat the whole string as one strand hanging from a star of zero LEDs.
    const t = tree && treeCount(tree) === count ? tree : { topper: 0, strands: 1, perStrand: count, topperFirst: true, strandOrder: 'down' as const };
    return generateTree(spec, t);
  }
  const cols = spec.colours.length ? spec.colours : [0];
  const size = Math.max(1, Math.round(spec.size));
  const dir = spec.reverse ? -1 : 1;
  const frames: Uint8Array[] = [];
  const blank = () => new Uint8Array(count).fill(OFF);
  const n = Math.max(1, Math.round(spec.frames));

  switch (spec.kind) {
    case 'stripes': {
      const period = size * cols.length;
      for (let f = 0; f < period; f++) {
        const fr = blank();
        for (let i = 0; i < count; i++) fr[i] = cols[Math.floor(mod(i - dir * f, period) / size)];
        frames.push(fr);
      }
      break;
    }
    case 'chase': {
      const period = size * 2 * cols.length;
      for (let f = 0; f < period; f++) {
        const fr = blank();
        for (let i = 0; i < count; i++) {
          const p = mod(i - dir * f, period);
          if (p % (size * 2) < size) fr[i] = cols[Math.floor(p / (size * 2))];
        }
        frames.push(fr);
      }
      break;
    }
    case 'rainbow': {
      for (let f = 0; f < n; f++) {
        const fr = blank();
        for (let i = 0; i < count; i++) fr[i] = Math.floor(mod((i * 180) / Math.max(size * 6, 1) - (dir * f * 180) / n, 180));
        frames.push(fr);
      }
      break;
    }
    case 'twinkle': {
      const r = rng(spec.seed);
      for (let f = 0; f < n; f++) {
        const fr = blank();
        for (let i = 0; i < count; i++) if (r() < spec.density) fr[i] = cols[Math.floor(r() * cols.length)];
        frames.push(fr);
      }
      break;
    }
    case 'alternate': {
      const a = cols[0], b = cols[1 % cols.length];
      for (let f = 0; f < 2; f++) {
        const fr = blank();
        for (let i = 0; i < count; i++) fr[i] = (Math.floor(i / size) + f) % 2 ? b : a;
        frames.push(fr);
      }
      break;
    }
    case 'cycle': {
      for (const c of cols) frames.push(new Uint8Array(count).fill(c));
      break;
    }
    case 'comet': {
      const head = cols[0];
      const tail = cols.slice(1).length ? cols.slice(1) : [head];
      const len = size + 1;
      for (let f = 0; f < count + len; f++) {
        const fr = blank();
        for (let t = 0; t < len; t++) {
          const pos = f - t;
          if (pos < 0 || pos >= count) continue;
          const idx = spec.reverse ? count - 1 - pos : pos;
          fr[idx] = t === 0 ? head : tail[Math.min(tail.length - 1, Math.floor(((t - 1) * tail.length) / size))];
        }
        frames.push(fr);
      }
      break;
    }
    case 'fill': {
      const steps = Math.ceil(count / size);
      for (const c of cols) {
        for (let s = 0; s <= steps; s++) {
          const fr = blank();
          for (let i = 0; i < Math.min(count, s * size); i++) fr[spec.reverse ? count - 1 - i : i] = c;
          frames.push(fr);
        }
      }
      break;
    }
  }
  return frames;
}

function generateTree(spec: PatternSpec, t: TreeLayout): Uint8Array[] {
  const cols = spec.colours.length ? spec.colours : [0];
  const pos = treePositions(t);
  const n = pos.length;
  const size = Math.max(1, Math.round(spec.size));
  const frames: Uint8Array[] = [];
  const dir = spec.reverse ? -1 : 1;
  const topperCol = cols[0];
  const strandCols = cols.length > 1 ? cols.slice(1) : cols;

  switch (spec.kind) {
    case 'cascade': {
      // Each strand gets a drop (with a tail) offset in time so they don't fall in step.
      const loop = t.perStrand + size;
      const r = rng(spec.seed);
      const offsets = Array.from({ length: t.strands }, () => Math.floor(r() * loop));
      for (let f = 0; f < loop; f++) {
        const fr = new Uint8Array(n).fill(OFF);
        pos.forEach((p, i) => {
          if (p.part === 'topper') fr[i] = topperCol;
          else {
            const head = (f + offsets[p.strand]) % loop;
            const behind = head - p.depth;
            if (behind >= 0 && behind < size) fr[i] = strandCols[p.strand % strandCols.length];
          }
        });
        frames.push(fr);
      }
      break;
    }
    case 'spin': {
      for (let f = 0; f < t.strands; f++) {
        const fr = new Uint8Array(n).fill(OFF);
        pos.forEach((p, i) => {
          if (p.part === 'topper') fr[i] = cols[Math.floor((((p.i * t.strands) / Math.max(1, t.topper) + dir * f + t.strands) % t.strands) / Math.max(1, Math.ceil(t.strands / cols.length)))] ?? topperCol;
          else fr[i] = cols[Math.floor(((p.strand + dir * f + t.strands) % t.strands) / Math.max(1, Math.ceil(t.strands / cols.length)))] ?? cols[0];
        });
        frames.push(fr);
      }
      break;
    }
    case 'rise': {
      for (const c of strandCols) {
        for (let level = 0; level <= t.perStrand; level += Math.max(1, Math.floor(size / 2) || 1)) {
          const fr = new Uint8Array(n).fill(OFF);
          pos.forEach((p, i) => {
            if (p.part === 'topper') fr[i] = level >= t.perStrand ? topperCol : OFF;
            else if (t.perStrand - 1 - p.depth < level) fr[i] = c;
          });
          frames.push(fr);
        }
      }
      break;
    }
    case 'starburst': {
      const loop = Math.max(2, t.topper || 2);
      for (let f = 0; f < loop; f++) {
        const fr = new Uint8Array(n).fill(OFF);
        pos.forEach((p, i) => {
          if (p.part === 'topper') fr[i] = (p.i - dir * f + loop * 4) % Math.max(2, size + 1) === 0 ? WHITE : topperCol;
          else fr[i] = strandCols[(p.strand + Math.floor((p.depth + f) / Math.max(1, size * 2))) % strandCols.length];
        });
        frames.push(fr);
      }
      break;
    }
  }
  return frames;
}
