import { OFF, WHITE } from '../protocol/colour';

/** Example curtain designs, drawn for a 20 × 20 grid. Frames are row-major hue bytes. */
export const ART_W = 20;
export const ART_H = 20;

/** Palette for the ASCII pixel art below. Hue bytes are hue ÷ 2. */
export const PALETTE: Record<string, number> = {
  '.': OFF,
  W: WHITE,
  R: 0, // red
  O: 12, // orange
  A: 20, // amber
  Y: 28, // yellow / gold
  L: 45, // lime
  G: 60, // green
  C: 90, // cyan
  B: 120, // blue
  P: 135, // purple
  M: 150, // magenta
  K: 168, // pink
  S: 24, // skin: warm yellow, because pink-red faces look too deep on the lights
};

export function parseArt(rows: string[]): Uint8Array {
  if (rows.length !== ART_H) throw new Error(`Art needs ${ART_H} rows, got ${rows.length}`);
  const out = new Uint8Array(ART_W * ART_H);
  rows.forEach((row, y) => {
    if (row.length !== ART_W) throw new Error(`Row ${y} is ${row.length} wide: "${row}"`);
    for (let x = 0; x < ART_W; x++) {
      const c = PALETTE[row[x]];
      if (c === undefined) throw new Error(`Unknown colour "${row[x]}" in row ${y}`);
      out[y * ART_W + x] = c;
    }
  });
  return out;
}

export function rng(seed: number) {
  let s = seed >>> 0 || 1;
  return () => {
    s ^= s << 13;
    s ^= s >>> 17;
    s ^= s << 5;
    return (s >>> 0) / 0xffffffff;
  };
}

const at = (x: number, y: number) => y * ART_W + x;

// ---------------------------------------------------------------- Christmas
export const CHRISTMAS_TREE = [
  '.........YY.........',
  '........YYYY........',
  '.........YY.........',
  '.........GG.........',
  '........GGGG........',
  '.......GGRGGG.......',
  '......GGGGGGBG......',
  '.......GGGGGG.......',
  '......GGYGGGGG......',
  '.....GGGGGGGRGG.....',
  '....GGBGGGGGGGGG....',
  '.....GGGGGGGGGG.....',
  '....GGGGRGGGGYGG....',
  '...GGYGGGGGGGGGGG...',
  '..GGGGGGGGGBGGGGRG..',
  '...GGGGGGGGGGGGGG...',
  '..GGRGGGGWGGGGGGGG..',
  '.GGGGGGGGGGGGGBGGGG.',
  '........OOOO........',
  '........OOOO........',
];

/** Baubles change colour, the star twinkles and snow falls around the tree. */
function christmasAnimated(): Uint8Array[] {
  const base = parseArt(CHRISTMAS_TREE);
  const baubleCols = [0, 120, 28, WHITE, 150];
  const baubles: number[] = [];
  const star: number[] = [];
  base.forEach((c, i) => {
    const y = Math.floor(i / ART_W);
    if (y <= 2 && c !== OFF) star.push(i);
    else if (c !== OFF && c !== 60 && c !== 12) baubles.push(i);
  });
  const r = rng(7);
  const flakes = Array.from({ length: 14 }, () => ({ x: Math.floor(r() * ART_W), y: Math.floor(r() * ART_H) }));
  const frames: Uint8Array[] = [];
  for (let f = 0; f < 20; f++) {
    const fr = base.slice();
    baubles.forEach((i, k) => (fr[i] = baubleCols[(k + f) % baubleCols.length]));
    star.forEach((i, k) => (fr[i] = (k + f) % 3 === 0 ? WHITE : 28));
    for (const fl of flakes) {
      const i = at(fl.x, (fl.y + f) % ART_H);
      if (fr[i] === OFF) fr[i] = WHITE;
    }
    frames.push(fr);
  }
  return frames;
}

// ---------------------------------------------------------------- New Year
const DIGITS: Record<string, string[]> = {
  '0': ['.XX.', 'X..X', 'X..X', 'X..X', 'X..X', 'X..X', '.XX.'],
  '2': ['.XX.', 'X..X', '...X', '..X.', '.X..', 'X...', 'XXXX'],
  '7': ['XXXX', '...X', '..X.', '..X.', '.X..', '.X..', '.X..'],
};

function drawYear(fr: Uint8Array, text: string, colour: number, top: number) {
  const left = Math.floor((ART_W - (text.length * 5 - 1)) / 2);
  [...text].forEach((ch, n) =>
    DIGITS[ch].forEach((row, y) =>
      [...row].forEach((px, x) => {
        if (px === 'X') fr[at(left + n * 5 + x, top + y)] = colour;
      }),
    ),
  );
}

function newYearStill(): Uint8Array {
  const fr = new Uint8Array(ART_W * ART_H).fill(OFF);
  drawYear(fr, '2027', 28, 7);
  const sparkles: [number, number, number][] = [
    [2, 2, WHITE], [6, 1, 150], [10, 3, 28], [14, 1, 90], [17, 3, WHITE],
    [1, 17, 90], [5, 16, WHITE], [9, 18, 150], [13, 16, 28], [18, 17, WHITE],
    [4, 4, 28], [15, 4, 150],
  ];
  for (const [x, y, c] of sparkles) fr[at(x, y)] = c;
  return fr;
}

/** Rockets rise and burst into rings, then 2027 flashes in gold and white. */
function newYearAnimated(): Uint8Array[] {
  const frames: Uint8Array[] = [];
  const bursts = [
    { x: 5, y: 5, c: 0, start: 0 },
    { x: 14, y: 4, c: 90, start: 5 },
    { x: 9, y: 8, c: 150, start: 10 },
    { x: 15, y: 11, c: 28, start: 15 },
    { x: 4, y: 12, c: 60, start: 20 },
  ];
  const rise = 5;
  for (let f = 0; f < 32; f++) {
    const fr = new Uint8Array(ART_W * ART_H).fill(OFF);
    for (const b of bursts) {
      const t = f - b.start;
      if (t < 0) continue;
      if (t < rise) {
        fr[at(b.x, ART_H - 1 - Math.round(((ART_H - 1 - b.y) * t) / rise))] = WHITE;
      } else {
        const r = t - rise + 1;
        if (r > 5) continue;
        for (let a = 0; a < 16; a++) {
          const ang = (a / 16) * Math.PI * 2;
          const x = Math.round(b.x + Math.cos(ang) * r), y = Math.round(b.y + Math.sin(ang) * r);
          if (x >= 0 && y >= 0 && x < ART_W && y < ART_H) fr[at(x, y)] = r === 5 ? WHITE : b.c;
        }
      }
    }
    if (f >= 26) drawYear(fr, '2027', f % 2 ? WHITE : 28, 7);
    frames.push(fr);
  }
  return frames;
}

// ---------------------------------------------------------------- Halloween
export const PUMPKIN = [
  '.........GG.........',
  '........GG..........',
  '.....OOOOOOOOOO.....',
  '...OOOOOOOOOOOOOO...',
  '..OOOOOOOOOOOOOOOO..',
  '.OOOOOOOOOOOOOOOOOO.',
  '.OOOOYOOOOOOOOYOOOO.',
  'OOOOYYYOOOOOOYYYOOOO',
  'OOOYYYYYOOOOYYYYYOOO',
  'OOYYYYYYYOOYYYYYYYOO',
  'OOOOOOOOOYYOOOOOOOOO',
  'OOOOOOOOYYYYOOOOOOOO',
  'OOOOOOOOOOOOOOOOOOOO',
  'OOYYOOYYOOOOYYOOYYOO',
  'OOYYYYYYYYYYYYYYYYOO',
  '.OOYYYYYYYYYYYYYYOO.',
  '.OOOYYOOYYYYOOYYOOO.',
  '..OOOOOOOOOOOOOOOO..',
  '...OOOOOOOOOOOOOO...',
  '.....OOOOOOOOOO.....',
];

/** The candle inside flickers, and a bat flaps across the top. */
function halloweenAnimated(): Uint8Array[] {
  const base = parseArt(PUMPKIN);
  const face = [...base.keys()].filter((i) => base[i] === 28);
  const flicker = [28, 28, 20, 28, 24, 12, 28, 20];
  const batUp = ['P...P', '.PPP.'];
  const batDown = ['.....', 'PPPPP'];
  // The stem sits in rows 0-1; the bat flies just to its right so they don't overlap for long.
  const frames: Uint8Array[] = [];
  for (let f = 0; f < 24; f++) {
    const fr = base.slice();
    for (const i of face) fr[i] = flicker[f % flicker.length];
    const bat = f % 2 ? batUp : batDown;
    bat.forEach((row, y) =>
      [...row].forEach((px, x) => {
        const X = f - 5 + x;
        if (px === 'P' && X >= 0 && X < ART_W) fr[at(X, y)] = 135;
      }),
    );
    frames.push(fr);
  }
  return frames;
}

// ---------------------------------------------------------------- Thanksgiving
/** Tail feathers are bands 1, 2 and 3 so the animation can rotate their colours. */
export const TURKEY = [
  '....................',
  '.......123321.......',
  '.....1122332211.....',
  '....122331133221....',
  '...12331122113321...',
  '..1231122332211321..',
  '..231223.AA.322132..',
  '.123123.AAAA.321321.',
  '.23123..WAAW..32132.',
  '.3123...AYYA...3213.',
  '.123...AARRAA...321.',
  '.23...AAAAAAAA...32.',
  '.3...AAAAAAAAAA...3.',
  '....AAAAAAAAAAAA....',
  '....AAAAAAAAAAAA....',
  '....AAAAAAAAAAAA....',
  '.....AAAAAAAAAA.....',
  '.......AAAAAA.......',
  '........Y..Y........',
  '.......YY..YY.......',
];

/** The turkey with its tail colours rotated by `shift` steps. */
function turkey(shift: number): Uint8Array {
  return parseArt(TURKEY.map((row) => row.replace(/[123]/g, (k) => 'ROY'[(Number(k) - 1 + shift) % 3])));
}

function thanksgivingAnimated(): Uint8Array[] {
  const r = rng(11);
  const leaves = Array.from({ length: 8 }, () => ({
    x: r() < 0.5 ? Math.floor(r() * 3) : 17 + Math.floor(r() * 2),
    y: Math.floor(r() * ART_H),
    c: [0, 12, 28, 20][Math.floor(r() * 4)],
  }));
  const frames: Uint8Array[] = [];
  for (let f = 0; f < 16; f++) {
    const fr = turkey(Math.floor(f / 2) % 3);
    for (const l of leaves) {
      const y = (l.y + f) % ART_H;
      const x = l.x + (Math.floor((y + f) / 3) % 2);
      if (x < ART_W && fr[at(x, y)] === OFF) fr[at(x, y)] = l.c;
    }
    frames.push(fr);
  }
  return frames;
}

export type Theme = 'christmas' | 'newyear' | 'halloween' | 'thanksgiving';
export const THEMES: Record<Theme, string> = {
  christmas: '🎄 Christmas',
  newyear: '🎆 New Year',
  halloween: '🎃 Halloween',
  thanksgiving: '🦃 Thanksgiving',
};

export interface CurtainExample {
  id: string;
  theme: Theme;
  name: string;
  animated: boolean;
  fps: number;
  frames: () => Uint8Array[];
}

export const BASE_CURTAIN_EXAMPLES: CurtainExample[] = [
  { id: 'c-xmas-still', theme: 'christmas', name: 'Christmas tree', animated: false, fps: 1, frames: () => [parseArt(CHRISTMAS_TREE)] },
  { id: 'c-xmas-anim', theme: 'christmas', name: 'Twinkling tree in the snow', animated: true, fps: 4, frames: christmasAnimated },
  { id: 'c-ny-still', theme: 'newyear', name: '2027 with sparkles', animated: false, fps: 1, frames: () => [newYearStill()] },
  { id: 'c-ny-anim', theme: 'newyear', name: 'Fireworks and 2027', animated: true, fps: 6, frames: newYearAnimated },
  { id: 'c-hw-still', theme: 'halloween', name: "Jack-o'-lantern", animated: false, fps: 1, frames: () => [parseArt(PUMPKIN)] },
  { id: 'c-hw-anim', theme: 'halloween', name: 'Flickering pumpkin and bat', animated: true, fps: 6, frames: halloweenAnimated },
  { id: 'c-tg-still', theme: 'thanksgiving', name: 'Turkey', animated: false, fps: 1, frames: () => [turkey(0)] },
  { id: 'c-tg-anim', theme: 'thanksgiving', name: 'Turkey and falling leaves', animated: true, fps: 4, frames: thanksgivingAnimated },
];
