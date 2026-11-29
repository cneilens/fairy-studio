import { OFF, WHITE } from '../protocol/colour';
import { TreeLayout, TreePos, treePositions } from '../protocol/tree';
import { Theme, rng } from './curtain';

const RED = 0, ORANGE = 12, AMBER = 20, GOLD = 28, GREEN = 60, BLUE = 120, PURPLE = 135, MAGENTA = 150, CYAN = 90;

type Paint = (p: TreePos, f: number, t: TreeLayout) => number;

function render(t: TreeLayout, frames: number, paint: Paint): Uint8Array[] {
  const pos = treePositions(t);
  return Array.from({ length: frames }, (_, f) => Uint8Array.from(pos, (p) => paint(p, f, t)));
}

/** A string with no star or strands set up is treated as one strand. */
export const asTree = (tree: TreeLayout | undefined, count: number): TreeLayout =>
  tree ?? { topper: 0, strands: 1, perStrand: count, topperFirst: true, strandOrder: 'down' };

export interface StarExample {
  id: string;
  theme: Theme;
  name: string;
  animated: boolean;
  fps: number;
  frames: (t: TreeLayout) => Uint8Array[];
}

export const STAR_EXAMPLES: StarExample[] = [
  {
    id: 's-xmas-still',
    theme: 'christmas',
    name: 'Red and green with white bulbs',
    animated: false,
    fps: 1,
    frames: (t) =>
      render(t, 1, (p) => (p.part === 'topper' ? GOLD : p.depth % 5 === 2 ? WHITE : p.strand % 2 ? GREEN : RED)),
  },
  {
    id: 's-xmas-anim',
    theme: 'christmas',
    name: 'Candy-cane spiral and twinkling star',
    animated: true,
    fps: 6,
    frames: (t) =>
      render(t, 6, (p, f) =>
        p.part === 'topper' ? ((p.i + f) % 3 === 0 ? WHITE : GOLD) : Math.floor((p.depth + p.strand * 2 + 6 - f) / 3) % 2 ? RED : WHITE,
      ),
  },
  {
    id: 's-ny-still',
    theme: 'newyear',
    name: 'Gold and silver',
    animated: false,
    fps: 1,
    frames: (t) => render(t, 1, (p) => (p.part === 'topper' ? WHITE : (p.depth + p.strand) % 3 === 0 ? WHITE : GOLD)),
  },
  {
    id: 's-ny-anim',
    theme: 'newyear',
    name: 'Rockets, a starburst and falling sparks',
    animated: true,
    fps: 10,
    frames: (t) => {
      const r = rng(3);
      const delay = Array.from({ length: t.strands }, () => Math.floor(r() * 8));
      const sparkCol = [RED, GOLD, GREEN, CYAN, BLUE, MAGENTA, WHITE];
      const climb = t.perStrand + 8;
      const burst = 12;
      const fall = t.perStrand;
      const spark = Array.from({ length: t.strands * 3 }, () => ({ off: Math.floor(r() * fall), c: sparkCol[Math.floor(r() * sparkCol.length)] }));
      return render(t, climb + burst + fall, (p, f) => {
        if (f < climb) {
          if (p.part === 'topper') return OFF;
          const h = f - delay[p.strand];
          return h >= 0 && t.perStrand - 1 - p.depth === h ? WHITE : OFF;
        }
        if (f < climb + burst) {
          if (p.part === 'topper') return sparkCol[(p.i + f) % sparkCol.length];
          return p.depth < f - climb ? sparkCol[(p.strand + f) % sparkCol.length] : OFF;
        }
        if (p.part === 'topper') return GOLD;
        const g = f - climb - burst;
        for (let k = 0; k < 3; k++) {
          const s = spark[p.strand * 3 + k];
          if ((g + s.off) % fall === p.depth) return s.c;
        }
        return OFF;
      });
    },
  },
  {
    id: 's-hw-still',
    theme: 'halloween',
    name: 'Orange and purple with green',
    animated: false,
    fps: 1,
    frames: (t) => render(t, 1, (p) => (p.part === 'topper' ? ORANGE : p.depth % 4 === 3 ? GREEN : p.strand % 2 ? PURPLE : ORANGE)),
  },
  {
    id: 's-hw-anim',
    theme: 'halloween',
    name: 'Green slime drips and a flickering star',
    animated: true,
    fps: 8,
    frames: (t) => {
      const r = rng(13);
      const offs = Array.from({ length: t.strands }, () => Math.floor(r() * t.perStrand));
      const flick = Array.from({ length: t.perStrand }, () => r());
      return render(t, t.perStrand, (p, f) => {
        if (p.part === 'topper') return flick[f] < 0.2 ? OFF : flick[f] < 0.5 ? AMBER : ORANGE;
        const head = (f + offs[p.strand]) % t.perStrand;
        return head - p.depth >= 0 && head - p.depth < 4 ? GREEN : PURPLE;
      });
    },
  },
  {
    id: 's-tg-still',
    theme: 'thanksgiving',
    name: 'Autumn gradient',
    animated: false,
    fps: 1,
    frames: (t) =>
      render(t, 1, (p, _f, tt) => (p.part === 'topper' ? GOLD : [RED, ORANGE, AMBER, GOLD][Math.min(3, Math.floor((p.depth * 4) / tt.perStrand))])),
  },
  {
    id: 's-tg-anim',
    theme: 'thanksgiving',
    name: 'Falling leaves and a warm spinning star',
    animated: true,
    fps: 8,
    frames: (t) => {
      const r = rng(21);
      const leaves = Array.from({ length: t.strands * 3 }, () => ({ off: Math.floor(r() * t.perStrand), c: [RED, ORANGE, AMBER, GOLD][Math.floor(r() * 4)] }));
      return render(t, t.perStrand, (p, f) => {
        if (p.part === 'topper') return (p.i + f) % 4 < 2 ? GOLD : ORANGE;
        for (let k = 0; k < 3; k++) {
          const l = leaves[p.strand * 3 + k];
          const y = (f + l.off) % t.perStrand;
          if (y === p.depth || y === p.depth + 1) return l.c;
        }
        return OFF;
      });
    },
  },
];
