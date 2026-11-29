import { OFF, WHITE } from '../protocol/colour';
import { TreeLayout, TreePos, topperIndex, treePositions } from '../protocol/tree';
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

// ---------------------------------------------------------------- star topper animations
/** Colour for star LED `i` (0 to t.topper - 1, around the outline) in frame `f`. */
type TopperFx = (i: number, f: number, t: TreeLayout) => number;

const mod = (a: number, n: number) => ((a % n) + n) % n;
/** Deterministic 0-1 noise for twinkles. */
const hash = (i: number, f: number, seed: number) => {
  let h = (i * 374761393 + f * 668265263 + seed * 1274126177) >>> 0;
  h = Math.imul(h ^ (h >>> 13), 1274126177) >>> 0;
  return ((h ^ (h >>> 16)) >>> 0) / 0xffffffff;
};

const top = {
  solid: (c: number): TopperFx => () => c,
  /** Blocks of colour rotate around the star. */
  spin: (cols: Cols, size = 3, dir = 1): TopperFx => (i, f) => cols[Math.floor(mod(i - dir * f, size * cols.length) / size)],
  /** A bright head with a short tail races around the outline. */
  chase: (base: number, head: number, len = 4): TopperFx => (i, f, t) => {
    const d = mod(f - i, Math.max(1, t.topper));
    return d === 0 ? WHITE : d < len ? head : base;
  },
  /** Random sparkles over a base colour. */
  twinkle: (base: number, sparkle: Cols, density = 0.25, seed = 1): TopperFx => (i, f) =>
    hash(i, f, seed) < density ? sparkle[Math.floor(hash(i, f, seed + 7) * sparkle.length)] : base,
  /** The whole star steps through colours. */
  pulse: (cols: Cols, hold = 2): TopperFx => (_i, f) => cols[Math.floor(f / hold) % cols.length],
  /** The outline fills up LED by LED, then empties. */
  fill: (on: number, off: number): TopperFx => (i, f, t) => {
    const n = Math.max(1, t.topper), k = mod(f, 2 * n);
    return k < n ? (i <= k ? on : off) : i <= k - n ? off : on;
  },
  /** Left and right halves swap colours. */
  halves: (a: number, b: number): TopperFx => (i, f, t) => ((i < t.topper / 2) !== (f % 2 === 1) ? a : b),
};

/** Repeats a strand pattern for `frames` frames, drawing the star with its own animation on top. */
const withTop = (strands: (t: TreeLayout) => Uint8Array[], star: TopperFx, frames: number) => (t: TreeLayout) => {
  const base = strands(t);
  return Array.from({ length: frames }, (_, f) => {
    const fr = base[f % base.length].slice();
    for (let i = 0; i < t.topper; i++) fr[topperIndex(t, i)] = star(i, f, t);
    return fr;
  });
};

/** Every strand lights one more random LED each frame until the tree is full, then it clears. */
const accumulate = (cols: Cols, seed = 3) => (t: TreeLayout) => {
  const r = rng(seed);
  const order = treePositions(t)
    .map((p, i) => ({ p, i, k: r() }))
    .filter((x) => x.p.part === 'strand')
    .sort((a, b) => a.k - b.k);
  const steps = 24, per = Math.ceil(order.length / steps);
  return Array.from({ length: steps + 4 }, (_, f) => {
    const fr = new Uint8Array(treePositions(t).length).fill(OFF);
    order.slice(0, Math.min(order.length, f * per)).forEach((x, n) => (fr[x.i] = cols[n % cols.length]));
    return fr;
  });
};

/** The left half of the tree in one colour, the right half in another. */
const halvesStill = (star: Cols, a: number, b: number) => (t: TreeLayout) =>
  render(t, 1, (p) => (p.part === 'topper' ? (p.i < t.topper / 2 ? star[0] : star[star.length - 1]) : p.strand < t.strands / 2 ? a : b));

const R_ = RED, G_ = GREEN, W_ = WHITE, Y_ = GOLD;

const CHRISTMAS_STAR_EXAMPLES: StarExample[] = [
  ex('christmas', 's-xmas-gold-red', 'Red strands with gold bulbs', false, 1, fx.bulbs([Y_], R_, [Y_], 3)),
  ex('christmas', 's-xmas-icy', 'Icy white and blue', false, 1, fx.bulbs([W_], W_, [BLUE, CYAN], 4)),
  ex('christmas', 's-xmas-silver-bells', 'Silver and gold bands', false, 1, fx.bands([W_, Y_], [W_, Y_], 3)),
  ex('christmas', 's-xmas-holly', 'Holly green with red berries', false, 1, fx.bulbs([R_], G_, [R_], 3)),
  ex('christmas', 's-xmas-poinsettia', 'Poinsettia red with white', false, 1, fx.bulbs([Y_], R_, [W_], 4)),
  ex('christmas', 's-xmas-multi-strands', 'Multicolour strands', false, 1, fx.strands([Y_, W_], [R_, G_, BLUE, Y_, MAGENTA, CYAN, ORANGE, PURPLE, LIME])),
  ex('christmas', 's-xmas-multi-bulbs', 'Multicolour bulbs on white', false, 1, fx.bulbs([Y_], W_, [R_, G_, BLUE, Y_, MAGENTA], 3)),
  ex('christmas', 's-xmas-mint', 'Mint stripes', false, 1, fx.bands([R_], [G_, W_], 3)),
  ex('christmas', 's-xmas-red-spiral', 'Red and white spiral', false, 1, fx.spiral([G_], [R_, W_], 3)),
  ex('christmas', 's-xmas-snowflake', 'Snowflake spiral', false, 1, fx.spiral([W_, CYAN], [BLUE, W_, CYAN], 3)),
  ex('christmas', 's-xmas-gold-fade', 'Gold fading to red', false, 1, fx.gradient([Y_], [Y_, AMBER, ORANGE, R_])),
  ex('christmas', 's-xmas-garland-tiers', 'Green tiers with gold garland', false, 1, fx.bands([Y_], [G_, G_, G_, Y_], 3)),
  ex('christmas', 's-xmas-halves', 'Half red, half green', false, 1, halvesStill([R_, G_], R_, G_)),
  ex('christmas', 's-xmas-peppermint', 'Peppermint strands', false, 1, fx.strands([R_, W_], [R_, W_])),
  ex('christmas', 's-xmas-tinsel', 'Tinsel sparkle', false, 1, fx.mix([Y_, W_], [Y_, W_, G_, Y_], 12)),
  ex('christmas', 's-xmas-nordic', 'Nordic red and white', false, 1, fx.bands([W_], [R_, R_, W_], 2)),

  ex('christmas', 's-xmas-star-spin', 'Spinning gold star over holly', true, 8, withTop(fx.bulbs([Y_], G_, [R_], 3), top.spin([Y_, W_], 3), 24)),
  ex('christmas', 's-xmas-star-twinkle', 'Twinkling star and coloured bulbs', true, 6, withTop(fx.twinkle([Y_], W_, [R_, G_, BLUE, Y_], 0.12, 31), top.twinkle(Y_, [W_], 0.3, 4), 16)),
  ex('christmas', 's-xmas-chase-down', 'Red, green and white chase', true, 8, withTop(fx.chase([Y_], [R_, G_, W_], 3), top.chase(Y_, R_), 24)),
  ex('christmas', 's-xmas-grow', 'Tree grows, then the star lights', true, 10, (t) => {
    const fill = fx.rise([OFF], [G_], 2)(t);
    const grown = fill.length;
    return withTop((tt) => [...fill, ...Array.from({ length: tt.topper + 6 }, () => fill[grown - 1])], (i, f) => (f < grown ? OFF : i <= f - grown ? Y_ : OFF), grown + t.topper + 6)(t);
  }),
  ex('christmas', 's-xmas-shooting', 'Shooting stars and a pulsing star', true, 14, withTop(fx.meteor([W_], [W_, CYAN, Y_], 41), top.pulse([Y_, W_], 3), 60)),
  ex('christmas', 's-xmas-barber', 'Candy cane barber pole', true, 8, withTop(fx.spiralSpin([R_], [R_, W_], 3), top.halves(R_, W_), 6)),
  ex('christmas', 's-xmas-waves', 'Christmas colour waves', true, 8, withTop(fx.chase([Y_], [R_, G_, Y_], 6), top.spin([R_, G_, Y_], 4), 18)),
  ex('christmas', 's-xmas-tinsel-drip', 'Gold tinsel dripping on green', true, 10, withTop(fx.drip([Y_], G_, [Y_, W_], 3, 51), top.twinkle(Y_, [W_, AMBER], 0.3, 8), 40)),
  ex('christmas', 's-xmas-decorate', 'Decorating the tree', true, 6, withTop(accumulate([R_, G_, Y_, BLUE, W_, MAGENTA], 61), top.fill(Y_, OFF), 28)),
  ex('christmas', 's-xmas-rainbow-spin', 'Rainbow spin', true, 5, withTop(fx.spin([Y_], [R_, ORANGE, Y_, G_, CYAN, BLUE, PURPLE, MAGENTA, W_]), top.spin([R_, Y_, G_, BLUE, MAGENTA], 2), 9)),
  ex('christmas', 's-xmas-flash', 'Red and green flashing', true, 2, withTop((t) => render(t, 2, (p, f) => (p.part === 'topper' ? Y_ : (p.strand + f) % 2 ? R_ : G_)), top.halves(R_, G_), 2)),
  ex('christmas', 's-xmas-snowstorm', 'Snowstorm on blue', true, 10, withTop(fx.drip([W_], BLUE, [W_], 2, 71), top.twinkle(W_, [CYAN, BLUE], 0.3, 9), 40)),
  ex('christmas', 's-xmas-santa', "Santa's red and white chase", true, 10, withTop(fx.chase([W_], [R_, R_, W_], 2), top.chase(R_, W_, 5), 24)),
  ex('christmas', 's-xmas-holly-twinkle', 'Twinkling holly and a glowing star', true, 6, withTop(fx.twinkle([R_], G_, [R_, R_, W_], 0.1, 81), top.pulse([R_, Y_], 2), 16)),
  ex('christmas', 's-xmas-aurora', 'Northern lights', true, 8, withTop(fx.chase([CYAN], [G_, G_, CYAN, BLUE, PURPLE, BLUE, CYAN], 3), top.spin([G_, CYAN, BLUE, PURPLE], 3), 21)),
  ex('christmas', 's-xmas-comet', 'Comet round the star, spinning strands', true, 8, withTop(fx.spin([Y_], [R_, R_, R_, G_, G_, G_, W_, W_, W_]), top.chase(OFF, Y_, 8), 24)),
];

/** Older animations whose star stood still now animate it too. */
const STAR_MOTION: Record<string, TopperFx> = {
  's-xmas-snow': top.twinkle(WHITE, [CYAN, GOLD], 0.3, 21),
  's-xmas-spin': top.spin([GOLD, WHITE], 3),
  's-xmas-garland': top.chase(GOLD, WHITE, 6),
  's-ny-meteors': top.twinkle(WHITE, [CYAN, MAGENTA, GOLD], 0.4, 22),
  's-hw-bats': top.pulse([ORANGE, OFF, ORANGE, ORANGE], 2),
  's-hw-chase': top.spin([ORANGE, PURPLE, GREEN], 3),
  's-tg-spin': top.spin([GOLD, ORANGE], 3),
  's-tg-chase': top.chase(GOLD, RED, 5),
  's-tg-drift': top.fill(GOLD, ORANGE),
};

const animateStar = (e: StarExample): StarExample => {
  const fxTop = STAR_MOTION[e.id];
  if (!fxTop) return e;
  return {
    ...e,
    frames: (t) => {
      const base = e.frames(t);
      const frames = Math.ceil(Math.max(base.length, 2 * t.topper) / base.length) * base.length;
      return withTop(() => base, fxTop, frames)(t);
    },
  };
};

export const STAR_EXAMPLES: StarExample[] = [...BASE_STAR_EXAMPLES, ...MORE_STAR_EXAMPLES, ...CHRISTMAS_STAR_EXAMPLES].map(animateStar);
