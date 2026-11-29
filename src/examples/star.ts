import { OFF, WHITE } from '../protocol/colour';
import { TreeLayout, TreePos, treePositions } from '../protocol/tree';
import { Theme, rng } from './curtain';

const RED = 0, ORANGE = 12, AMBER = 20, GOLD = 28, GREEN = 60, BLUE = 120, PURPLE = 135, MAGENTA = 150, CYAN = 90, LIME = 45;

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

const BASE_STAR_EXAMPLES: StarExample[] = [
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

// ---------------------------------------------------------------- reusable effects
// Each takes the star colour (or colours, cycled around the star) and the strand colours.
type Cols = number[];
const starAt = (star: Cols, i: number) => star[i % star.length];

const fx = {
  /** Strands alternate between the colours. */
  strands: (star: Cols, cols: Cols) => (t: TreeLayout) => render(t, 1, (p) => (p.part === 'topper' ? starAt(star, p.i) : cols[p.strand % cols.length])),
  /** Horizontal bands of `size` LEDs down the tree. */
  bands: (star: Cols, cols: Cols, size = 5) => (t: TreeLayout) =>
    render(t, 1, (p) => (p.part === 'topper' ? starAt(star, p.i) : cols[Math.floor(p.depth / size) % cols.length])),
  /** A base colour with bulbs of other colours every `gap` LEDs. */
  bulbs: (star: Cols, base: number, bulbs: Cols, gap = 4) => (t: TreeLayout) =>
    render(t, 1, (p) => (p.part === 'topper' ? starAt(star, p.i) : (p.depth + p.strand * 2) % gap === 0 ? bulbs[(Math.floor(p.depth / gap) + p.strand) % bulbs.length] : base)),
  /** Diagonal bands that wind around the tree. */
  spiral: (star: Cols, cols: Cols, size = 4) => (t: TreeLayout) =>
    render(t, 1, (p) => (p.part === 'topper' ? starAt(star, p.i) : cols[Math.floor((p.depth + p.strand * 3) / size) % cols.length])),
  /** Colours blend from the top of each strand to the bottom. */
  gradient: (star: Cols, cols: Cols) => (t: TreeLayout) =>
    render(t, 1, (p) => (p.part === 'topper' ? starAt(star, p.i) : cols[Math.min(cols.length - 1, Math.floor((p.depth * cols.length) / t.perStrand))])),
  /** A random mix of the colours on every LED. */
  mix: (star: Cols, cols: Cols, seed = 1) => (t: TreeLayout) => {
    const r = rng(seed);
    return [Uint8Array.from(treePositions(t), (p) => (p.part === 'topper' ? starAt(star, p.i) : cols[Math.floor(r() * cols.length)]))];
  },

  /** The diagonal bands rotate around the tree. */
  spiralSpin: (star: Cols, cols: Cols, size = 4) => (t: TreeLayout) => {
    const loop = size * cols.length;
    return render(t, loop, (p, f) => (p.part === 'topper' ? starAt(star, p.i + f) : cols[Math.floor((((p.depth + p.strand * 3 + f) % loop) + loop) % loop / size) % cols.length]));
  },
  /** Each strand steps to the next colour, so colour sweeps around the tree. */
  spin: (star: Cols, cols: Cols) => (t: TreeLayout) =>
    render(t, t.strands, (p, f) => (p.part === 'topper' ? starAt(star, p.i + f) : cols[(p.strand + f) % cols.length])),
  /** Bands slide down the strands. */
  chase: (star: Cols, cols: Cols, size = 4) => (t: TreeLayout) => {
    const loop = size * cols.length;
    return render(t, loop, (p, f) => (p.part === 'topper' ? starAt(star, f) : cols[Math.floor((((p.depth - f) % loop) + loop) % loop / size)]));
  },
  /** Classic blinking bulbs: alternate LEDs swap colours. */
  blink: (star: Cols, cols: Cols) => (t: TreeLayout) =>
    render(t, 2, (p, f) => (p.part === 'topper' ? starAt(star, p.i + f) : cols[(p.depth + p.strand + f) % cols.length])),
  /** Random sparkles over a base colour. */
  twinkle: (star: Cols, base: number, sparkle: Cols, density = 0.08, seed = 2) => (t: TreeLayout) => {
    const r = rng(seed);
    return render(t, 16, (p) => (p.part === 'topper' ? (r() < 0.25 ? WHITE : starAt(star, p.i)) : r() < density ? sparkle[Math.floor(r() * sparkle.length)] : base));
  },
  /** Short drops with tails fall down each strand over a base colour. */
  drip: (star: Cols, base: number, drops: Cols, tail = 3, seed = 4) => (t: TreeLayout) => {
    const r = rng(seed);
    const offs = Array.from({ length: t.strands * 2 }, () => Math.floor(r() * t.perStrand));
    return render(t, t.perStrand, (p, f) => {
      if (p.part === 'topper') return starAt(star, p.i + Math.floor(f / 4));
      for (let k = 0; k < 2; k++) {
        const head = (f + offs[p.strand * 2 + k]) % t.perStrand;
        const d = head - p.depth;
        if (d >= 0 && d < tail) return drops[(p.strand + k) % drops.length];
      }
      return base;
    });
  },
  /** Bright meteors with long tails race down the strands on a dark tree. */
  meteor: (star: Cols, cols: Cols, seed = 6) => (t: TreeLayout) => {
    const r = rng(seed);
    const offs = Array.from({ length: t.strands }, () => Math.floor(r() * t.perStrand * 1.5));
    const loop = Math.round(t.perStrand * 1.5);
    return render(t, loop, (p, f) => {
      if (p.part === 'topper') return starAt(star, p.i);
      const d = ((f + offs[p.strand]) % loop) - p.depth;
      return d === 0 ? WHITE : d > 0 && d < 7 ? cols[p.strand % cols.length] : OFF;
    });
  },
  /** Colour fills the tree from the bottom up, then the next colour follows. */
  rise: (star: Cols, cols: Cols, step = 2) => (t: TreeLayout) => {
    const per = Math.ceil(t.perStrand / step);
    return render(t, per * cols.length, (p, f) => {
      const c = Math.floor(f / per), level = (f % per) * step;
      if (p.part === 'topper') return level >= t.perStrand - step ? cols[c] : starAt(star, p.i);
      return t.perStrand - 1 - p.depth < level ? cols[c] : cols[(c + cols.length - 1) % cols.length];
    });
  },
};

const ex = (theme: Theme, id: string, name: string, animated: boolean, fps: number, frames: (t: TreeLayout) => Uint8Array[]): StarExample => ({ id, theme, name, animated, fps, frames });

const MORE_STAR_EXAMPLES: StarExample[] = [
  ex('christmas', 's-xmas-classic', 'Classic red and green strands', false, 1, fx.strands([GOLD], [RED, GREEN])),
  ex('christmas', 's-xmas-bands', 'Candy cane bands', false, 1, fx.bands([WHITE, RED], [RED, WHITE], 4)),
  ex('christmas', 's-xmas-warm', 'Warm white with gold bulbs', false, 1, fx.bulbs([GOLD], WHITE, [GOLD], 3)),
  ex('christmas', 's-xmas-baubles', 'Green tree with coloured baubles', false, 1, fx.bulbs([GOLD], GREEN, [RED, BLUE, GOLD, WHITE, MAGENTA], 4)),
  ex('christmas', 's-xmas-blink', 'Old-fashioned blinking bulbs', true, 2, fx.blink([GOLD, WHITE], [RED, GREEN, BLUE, GOLD])),
  ex('christmas', 's-xmas-snow', 'Snow falling on a green tree', true, 8, fx.drip([WHITE], GREEN, [WHITE], 2, 8)),
  ex('christmas', 's-xmas-spin', 'Spinning red and green', true, 4, fx.spin([GOLD], [RED, RED, GREEN, GREEN, WHITE])),
  ex('christmas', 's-xmas-twinkle', 'Twinkling green tree', true, 6, fx.twinkle([GOLD], GREEN, [WHITE, RED, GOLD])),
  ex('christmas', 's-xmas-garland', 'Gold garland spiral', true, 6, fx.spiralSpin([GOLD], [GOLD, GOLD, RED, GREEN, GREEN, GREEN], 3)),

  ex('newyear', 's-ny-midnight', 'Midnight blue and silver', false, 1, fx.bands([WHITE], [BLUE, WHITE], 3)),
  ex('newyear', 's-ny-confetti', 'Confetti mix', false, 1, fx.mix([GOLD], [RED, GOLD, GREEN, CYAN, BLUE, MAGENTA, WHITE], 9)),
  ex('newyear', 's-ny-spiral', 'Gold and white spiral', false, 1, fx.spiral([GOLD, WHITE], [GOLD, WHITE], 3)),
  ex('newyear', 's-ny-champagne', 'Champagne gradient', false, 1, fx.gradient([WHITE], [WHITE, GOLD, GOLD, AMBER])),
  ex('newyear', 's-ny-sparkle', 'Sparkling gold', true, 8, fx.twinkle([WHITE, GOLD], GOLD, [WHITE], 0.12, 5)),
  ex('newyear', 's-ny-meteors', 'Meteor shower', true, 14, fx.meteor([WHITE], [CYAN, MAGENTA, GOLD, BLUE, GREEN])),
  ex('newyear', 's-ny-disco', 'Disco spin', true, 5, fx.spin([MAGENTA, CYAN, GOLD], [CYAN, MAGENTA, GOLD, BLUE])),
  ex('newyear', 's-ny-countdown', 'Countdown fill', true, 10, fx.rise([WHITE], [BLUE, MAGENTA, GOLD, WHITE], 2)),
  ex('newyear', 's-ny-party', 'Party chase', true, 8, fx.chase([GOLD, WHITE], [CYAN, MAGENTA, GOLD, GREEN, BLUE], 3)),

  ex('halloween', 's-hw-pumpkin', 'Pumpkin orange with purple bulbs', false, 1, fx.bulbs([ORANGE], ORANGE, [PURPLE, GREEN], 4)),
  ex('halloween', 's-hw-stripes', 'Witch stripes', false, 1, fx.bands([GREEN], [PURPLE, GREEN], 4)),
  ex('halloween', 's-hw-spiral', 'Spooky spiral', false, 1, fx.spiral([ORANGE], [ORANGE, PURPLE, GREEN], 4)),
  ex('halloween', 's-hw-potion', 'Potion gradient', false, 1, fx.gradient([GREEN], [GREEN, LIME, PURPLE, MAGENTA])),
  ex('halloween', 's-hw-haunted', 'Haunted flicker', true, 6, fx.twinkle([ORANGE], PURPLE, [ORANGE, GREEN, OFF], 0.15, 13)),
  ex('halloween', 's-hw-spin', 'Orange and purple spin', true, 4, fx.spin([ORANGE, PURPLE], [ORANGE, ORANGE, PURPLE, PURPLE])),
  ex('halloween', 's-hw-bats', 'Bats in the dark', true, 12, fx.meteor([ORANGE], [PURPLE, PURPLE, GREEN], 17)),
  ex('halloween', 's-hw-poison', 'Poison rising', true, 10, fx.rise([GREEN], [GREEN, PURPLE, ORANGE], 2)),
  ex('halloween', 's-hw-chase', 'Creepy chase', true, 8, fx.chase([ORANGE], [ORANGE, PURPLE, GREEN], 4)),

  ex('thanksgiving', 's-tg-bands', 'Harvest bands', false, 1, fx.bands([GOLD], [RED, ORANGE, GOLD], 5)),
  ex('thanksgiving', 's-tg-wheat', 'Golden wheat', false, 1, fx.bulbs([GOLD], AMBER, [GOLD, ORANGE], 3)),
  ex('thanksgiving', 's-tg-spiral', 'Autumn spiral', false, 1, fx.spiral([ORANGE], [RED, ORANGE, GOLD, AMBER], 3)),
  ex('thanksgiving', 's-tg-cranberry', 'Cranberry and gold', false, 1, fx.strands([GOLD], [RED, GOLD])),
  ex('thanksgiving', 's-tg-hearth', 'Flickering hearth', true, 6, fx.twinkle([ORANGE, GOLD], ORANGE, [RED, GOLD, AMBER], 0.25, 19)),
  ex('thanksgiving', 's-tg-spin', 'Harvest spin', true, 4, fx.spin([GOLD], [RED, ORANGE, GOLD])),
  ex('thanksgiving', 's-tg-glow', 'Warm glow rising', true, 10, fx.rise([GOLD], [RED, ORANGE, GOLD], 2)),
  ex('thanksgiving', 's-tg-chase', 'Autumn chase', true, 8, fx.chase([GOLD], [RED, ORANGE, AMBER, GOLD], 4)),
  ex('thanksgiving', 's-tg-drift', 'Leaves drifting down', true, 10, fx.drip([GOLD], OFF, [RED, ORANGE, GOLD, AMBER], 2, 27)),
];

export const STAR_EXAMPLES: StarExample[] = [...BASE_STAR_EXAMPLES, ...MORE_STAR_EXAMPLES];
