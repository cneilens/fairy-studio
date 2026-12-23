import { OFF, WHITE } from '../protocol/colour';
import { ART_H, ART_W, CurtainExample, PALETTE, rng } from './curtain';

const R = 0, O = 12, A = 20, Y = 28, L = 45, G = 60, C = 90, B = 120, P = 135, M = 150;
const N = ART_W * ART_H;
export const at = (x: number, y: number) => y * ART_W + x;
export const blank = (): Uint8Array => new Uint8Array(N).fill(OFF);
export const inside = (x: number, y: number) => x >= 0 && y >= 0 && x < ART_W && y < ART_H;

/** Pixel art of any size up to 20 × 20, centred (or offset) on the grid. Rows must all be the same width. */
export function art(rows: string[], dx = 0, dy = 0, into: Uint8Array = blank(), map: Record<string, number> = PALETTE): Uint8Array {
  const w = rows[0].length;
  rows.forEach((r, y) => {
    if (r.length !== w) throw new Error(`Art row ${y} is ${r.length} wide, expected ${w}: "${r}"`);
  });
  const ox = Math.floor((ART_W - w) / 2) + dx, oy = Math.floor((ART_H - rows.length) / 2) + dy;
  rows.forEach((row, y) =>
    [...row].forEach((ch, x) => {
      if (ch === '.') return;
      const c = map[ch];
      if (c === undefined) throw new Error(`Unknown colour "${ch}"`);
      if (inside(ox + x, oy + y)) into[at(ox + x, oy + y)] = c;
    }),
  );
  return into;
}

/** Applies a function to every frame index, starting from a fresh blank frame each time. */
export const anim = (frames: number, draw: (f: number, fr: Uint8Array) => void): Uint8Array[] =>
  Array.from({ length: frames }, (_, f) => {
    const fr = blank();
    draw(f, fr);
    return fr;
  });

/** Snow or confetti: particles fall (and drift) through off pixels only. */
export function particles(seed: number, count: number, cols: number[], drift = 0) {
  const r = rng(seed);
  const ps = Array.from({ length: count }, () => ({ x: Math.floor(r() * ART_W), y: Math.floor(r() * ART_H), c: cols[Math.floor(r() * cols.length)], s: 1 + Math.floor(r() * 2) }));
  return (fr: Uint8Array, f: number, onTop = false) => {
    for (const p of ps) {
      const y = (p.y + f * p.s) % ART_H;
      const x = (((p.x + Math.round(drift * Math.sin((f + p.y) / 3))) % ART_W) + ART_W) % ART_W;
      if (onTop || fr[at(x, y)] === OFF) fr[at(x, y)] = p.c;
    }
  };
}

// ---------------------------------------------------------------- scrolling text (3 × 5 font, drawn double size)
const FONT: Record<string, string[]> = {
  A: ['.X.', 'X.X', 'XXX', 'X.X', 'X.X'], B: ['XX.', 'X.X', 'XX.', 'X.X', 'XX.'], C: ['.XX', 'X..', 'X..', 'X..', '.XX'],
  D: ['XX.', 'X.X', 'X.X', 'X.X', 'XX.'], E: ['XXX', 'X..', 'XX.', 'X..', 'XXX'], F: ['XXX', 'X..', 'XX.', 'X..', 'X..'],
  G: ['.XX', 'X..', 'X.X', 'X.X', '.XX'], H: ['X.X', 'X.X', 'XXX', 'X.X', 'X.X'], I: ['XXX', '.X.', '.X.', '.X.', 'XXX'],
  J: ['..X', '..X', '..X', 'X.X', '.X.'], K: ['X.X', 'X.X', 'XX.', 'X.X', 'X.X'], L: ['X..', 'X..', 'X..', 'X..', 'XXX'],
  M: ['X...X', 'XX.XX', 'X.X.X', 'X...X', 'X...X'], N: ['X..X', 'XX.X', 'X.XX', 'X..X', 'X..X'], O: ['.X.', 'X.X', 'X.X', 'X.X', '.X.'],
  P: ['XX.', 'X.X', 'XX.', 'X..', 'X..'], Q: ['.X.', 'X.X', 'X.X', 'XX.', '.XX'], R: ['XX.', 'X.X', 'XX.', 'X.X', 'X.X'],
  S: ['.XX', 'X..', '.X.', '..X', 'XX.'], T: ['XXX', '.X.', '.X.', '.X.', '.X.'], U: ['X.X', 'X.X', 'X.X', 'X.X', 'XXX'],
  V: ['X.X', 'X.X', 'X.X', 'X.X', '.X.'], W: ['X...X', 'X...X', 'X.X.X', 'XX.XX', 'X...X'], X: ['X.X', 'X.X', '.X.', 'X.X', 'X.X'],
  Y: ['X.X', 'X.X', '.X.', '.X.', '.X.'], Z: ['XXX', '..X', '.X.', 'X..', 'XXX'], '!': ['X', 'X', 'X', '.', 'X'],
  '0': ['.X.', 'X.X', 'X.X', 'X.X', '.X.'], '2': ['XX.', '..X', '.X.', 'X..', 'XXX'], '7': ['XXX', '..X', '.X.', '.X.', '.X.'],
  ' ': ['..', '..', '..', '..', '..'],
};

/** Frames of a message scrolling right to left, letters coloured in turn from `cols`. */
export function scrollText(text: string, cols: number[], decorate?: (fr: Uint8Array, f: number) => void): Uint8Array[] {
  const S = 2, top = Math.floor((ART_H - 5 * S) / 2);
  const columns: { bits: boolean[]; c: number }[] = [];
  [...text.toUpperCase()].forEach((ch, i) => {
    const g = FONT[ch] ?? FONT[' '];
    for (let x = 0; x < g[0].length; x++) for (let k = 0; k < S; k++) columns.push({ bits: g.map((r) => r[x] === 'X'), c: cols[i % cols.length] });
    for (let k = 0; k < S; k++) columns.push({ bits: [false, false, false, false, false], c: 0 });
  });
  const total = columns.length + ART_W;
  return anim(total, (f, fr) => {
    decorate?.(fr, f);
    for (let x = 0; x < ART_W; x++) {
      const col = columns[f + x - ART_W];
      if (!col) continue;
      col.bits.forEach((on, row) => {
        if (on) for (let k = 0; k < S; k++) fr[at(x, top + row * S + k)] = col.c;
      });
    }
  });
}

// ---------------------------------------------------------------- big digits (4 × 7)
const DIGITS: Record<string, string[]> = {
  '0': ['.XX.', 'X..X', 'X..X', 'X..X', 'X..X', 'X..X', '.XX.'], '1': ['..X.', '.XX.', '..X.', '..X.', '..X.', '..X.', '.XXX'],
  '2': ['.XX.', 'X..X', '...X', '..X.', '.X..', 'X...', 'XXXX'], '3': ['XXX.', '...X', '...X', '.XX.', '...X', '...X', 'XXX.'],
  '4': ['X..X', 'X..X', 'X..X', 'XXXX', '...X', '...X', '...X'], '5': ['XXXX', 'X...', 'XXX.', '...X', '...X', 'X..X', '.XX.'],
  '6': ['.XX.', 'X...', 'X...', 'XXX.', 'X..X', 'X..X', '.XX.'], '7': ['XXXX', '...X', '..X.', '..X.', '.X..', '.X..', '.X..'],
  '8': ['.XX.', 'X..X', 'X..X', '.XX.', 'X..X', 'X..X', '.XX.'], '9': ['.XX.', 'X..X', 'X..X', '.XXX', '...X', '...X', '.XX.'],
};

export function bigNumber(fr: Uint8Array, text: string, colour: number) {
  const left = Math.floor((ART_W - (text.length * 5 - 1)) / 2), top = Math.floor((ART_H - 7) / 2);
  [...text].forEach((ch, n) =>
    DIGITS[ch].forEach((row, y) =>
      [...row].forEach((px, x) => {
        if (px === 'X') fr[at(left + n * 5 + x, top + y)] = colour;
      }),
    ),
  );
}

// ---------------------------------------------------------------- Christmas
const SNOWMAN = [
  '.....RRRRR.....',
  '.....RRRRR.....',
  '....RRRRRRR....',
  '....WWWWWWW....',
  '...WW.WWW.WW...',
  '...WWWWOWWWW...',
  '....WWWWWWW....',
  '....GGGGGGG....',
  '...WWWWGWWWW...',
  '..WWWWWGWWWWW..',
  '..WWWWW.WWWWW..',
  '.WWWWWWWWWWWWW.',
  '.WWWWWW.WWWWWW.',
  '.WWWWWWWWWWWWW.',
  '..WWWWWWWWWWW..',
  '...WWWWWWWWW...',
];

const CANE_SHAPE = [
  '...XXXXXX...',
  '..XXXXXXXX..',
  '.XXXXXXXXXX.',
  'XXXX....XXXX',
  'XXXX....XXXX',
  'XXXX....XXXX',
  'XXXX....XXXX',
  'XXXX........',
  'XXXX........',
  'XXXX........',
  'XXXX........',
  'XXXX........',
  'XXXX........',
  'XXXX........',
  'XXXX........',
  'XXXX........',
  'XXXX........',
  '.XX.........',
];

function candyCane(shift: number): Uint8Array {
  const fr = blank();
  const ox = 4, oy = 1;
  CANE_SHAPE.forEach((row, y) =>
    [...row].forEach((ch, x) => {
      if (ch === 'X') fr[at(ox + x, oy + y)] = Math.floor((x + y + shift) / 2) % 2 ? WHITE : R;
    }),
  );
  return fr;
}

const GIFT = [
  '.....R....R.....',
  '....RRR..RRR....',
  '.....RRRRRR.....',
  'GGGGGGGRRGGGGGGG',
  'GGGGGGGRRGGGGGGG',
  '.GGGGGGRRGGGGGG.',
  '.GGGGGGRRGGGGGG.',
  '.GGGGGGRRGGGGGG.',
  '.RRRRRRRRRRRRRR.',
  '.GGGGGGRRGGGGGG.',
  '.GGGGGGRRGGGGGG.',
  '.GGGGGGRRGGGGGG.',
  '.GGGGGGRRGGGGGG.',
];

const STOCKING = [
  '..WWWWWWW.....',
  '..WWWWWWW.....',
  '..RRRRRRR.....',
  '..RRRGRRR.....',
  '..RRRRRRR.....',
  '..RRRRGRR.....',
  '..RRRRRRR.....',
  '..RRRRRRR.....',
  '..RRRRRRRR....',
  '..RRRRRRRRRR..',
  '.RRRRGRRRRRRR.',
  '.RRRRRRRRRRRRR',
  '..RRRRRRRRRRR.',
  '...RRRRRRRRR..',
];

/** A round bauble hanging from a cap; `dx` swings it sideways. */
function bauble(dx: number, body = R, band = Y): Uint8Array {
  const fr = blank();
  const cx = 9.5 + dx, cy = 11.5;
  for (let y = 0; y < ART_H; y++)
    for (let x = 0; x < ART_W; x++) {
      const d = Math.hypot(x - cx, y - cy);
      if (d <= 6.6) fr[at(x, y)] = Math.abs(y - cy) < 1 ? band : body;
    }
  fr[at(Math.round(cx - 2.5), Math.round(cy - 3))] = WHITE;
  fr[at(Math.round(cx - 3), Math.round(cy - 2))] = WHITE;
  for (const x of [Math.floor(cx), Math.ceil(cx)]) {
    fr[at(x, 4)] = Y;
    fr[at(x, 3)] = Y;
  }
  const hx = Math.round(9.5 + dx / 2);
  fr[at(hx, 1)] = Y;
  fr[at(Math.round(9.5 + (dx * 3) / 4), 2)] = Y;
  fr[at(9, 0)] = Y;
  return fr;
}

const snow = particles(31, 26, [WHITE]);

export const MORE_CHRISTMAS: CurtainExample[] = [
  { id: 'c-xmas-snowman', theme: 'christmas', name: 'Snowman', animated: false, fps: 1, frames: () => [art(SNOWMAN, 0, 1)] },
  { id: 'c-xmas-snowman-snow', theme: 'christmas', name: 'Snowman in the snow', animated: true, fps: 4, frames: () => anim(20, (f, fr) => { art(SNOWMAN, 0, 1, fr); snow(fr, f); }) },
  { id: 'c-xmas-cane', theme: 'christmas', name: 'Candy cane', animated: false, fps: 1, frames: () => [candyCane(0)] },
  { id: 'c-xmas-cane-anim', theme: 'christmas', name: 'Spinning candy cane stripes', animated: true, fps: 5, frames: () => [0, 1, 2, 3].map((s) => candyCane(s)) },
  { id: 'c-xmas-gift', theme: 'christmas', name: 'Wrapped present', animated: false, fps: 1, frames: () => [art(GIFT, 0, 1)] },
  { id: 'c-xmas-stocking', theme: 'christmas', name: 'Stocking', animated: false, fps: 1, frames: () => [art(STOCKING, 1, 0)] },
  { id: 'c-xmas-bauble', theme: 'christmas', name: 'Red bauble', animated: false, fps: 1, frames: () => [bauble(0)] },
  { id: 'c-xmas-bauble-swing', theme: 'christmas', name: 'Swinging bauble', animated: true, fps: 6, frames: () => [0, 1, 2, 1, 0, -1, -2, -1].map((d) => bauble(d, B, WHITE)) },
  { id: 'c-xmas-snowfall', theme: 'christmas', name: 'Snowfall', animated: true, fps: 5, frames: () => anim(20, (f, fr) => { particles(5, 40, [WHITE])(fr, f); for (let x = 0; x < ART_W; x++) fr[at(x, ART_H - 1)] = WHITE; }) },
  { id: 'c-xmas-scroll', theme: 'christmas', name: '“Merry Christmas” message', animated: true, fps: 10, frames: () => scrollText('Merry Christmas!', [R, G, WHITE], (fr, f) => particles(9, 10, [WHITE])(fr, f)) },
];

// ---------------------------------------------------------------- New Year
const FLUTE = ['W......W', 'WYYYYYYW', 'WYYYYYYW', 'WYYYYYYW', '.WYYYYW.', '.WYYYYW.', '..WYYW..', '...WW...', '...WW...', '...WW...', '...WW...', '...WW...', '.WWWWWW.'];

/** Two glasses of champagne clinking; bubbles rise as `shift` increases. */
function toast(shift: number): Uint8Array {
  const fr = blank();
  art(FLUTE, -5, 2, fr);
  art(FLUTE, 5, 2, fr);
  for (let i = 0; i < N; i++) {
    const x = i % ART_W, y = Math.floor(i / ART_W);
    if (fr[i] === Y && (x * 3 + y + shift) % 5 === 0) fr[i] = WHITE;
  }
  for (const [x, y] of [[9, 3], [10, 2], [8, 1], [11, 4]]) fr[at(x, y)] = (x + shift) % 2 ? M : C;
  return fr;
}

function clock(hourAngle = 0, minuteAngle = 0): Uint8Array {
  const fr = blank();
  const cx = 9.5, cy = 9.5;
  for (let k = 0; k < 60; k++) {
    const a = (k / 60) * Math.PI * 2;
    fr[at(Math.round(cx + Math.cos(a) * 9), Math.round(cy + Math.sin(a) * 9))] = WHITE;
  }
  for (let h = 0; h < 12; h++) {
    const a = (h / 12) * Math.PI * 2 - Math.PI / 2;
    fr[at(Math.round(cx + Math.cos(a) * 7.5), Math.round(cy + Math.sin(a) * 7.5))] = h === 0 ? R : Y;
  }
  const hand = (ang: number, len: number, c: number) => {
    for (let r = 0; r <= len; r += 0.5) fr[at(Math.round(cx + Math.sin(ang) * r), Math.round(cy - Math.cos(ang) * r))] = c;
  };
  hand(minuteAngle, 6.5, Y);
  hand(hourAngle, 4.5, A);
  return fr;
}

export function burstLines(fr: Uint8Array, cx: number, cy: number, radius: number, cols: number[], rays = 12) {
  for (let k = 0; k < rays; k++) {
    const a = (k / rays) * Math.PI * 2;
    for (let r = 1; r <= radius; r++) {
      const x = Math.round(cx + Math.cos(a) * r), y = Math.round(cy + Math.sin(a) * r);
      if (inside(x, y)) fr[at(x, y)] = r === radius ? WHITE : cols[k % cols.length];
    }
  }
}

const POPPER = ['......M.C..Y', '....Y...M...', '..C...Y....C', '...M..C..M..', '.....Y...Y..', '...AAA..M...', '..AAAAA.....', '.AAOAAAA....', 'AAAAAOA.....', 'AOAAAA......', 'AAAAA.......', '.AAA........'];

export const MORE_NEWYEAR: CurtainExample[] = [
  { id: 'c-ny-toast', theme: 'newyear', name: 'Champagne toast', animated: false, fps: 1, frames: () => [toast(0)] },
  { id: 'c-ny-bubbles', theme: 'newyear', name: 'Bubbling champagne', animated: true, fps: 5, frames: () => [0, 1, 2, 3, 4].map((s) => toast(s)) },
  { id: 'c-ny-clock', theme: 'newyear', name: 'Midnight', animated: false, fps: 1, frames: () => [clock(0, 0)] },
  { id: 'c-ny-clock-anim', theme: 'newyear', name: 'Clock ticking to midnight', animated: true, fps: 4, frames: () => Array.from({ length: 13 }, (_, k) => clock(-0.05 * (12 - k), (-(12 - k) * Math.PI) / 6)) },
  { id: 'c-ny-countdown', theme: 'newyear', name: 'Countdown 10 to 2027', animated: true, fps: 2, frames: () => [...['10', '9', '8', '7', '6', '5', '4', '3', '2', '1'].map((n) => { const fr = blank(); bigNumber(fr, n, n === '1' ? R : WHITE); return fr; }), ...anim(6, (f, fr) => { bigNumber(fr, '2027', f % 2 ? WHITE : Y); burstLines(fr, 3, 3, 2 + (f % 2), [M, C]); burstLines(fr, 16, 16, 2 + ((f + 1) % 2), [Y, G]); })] },
  { id: 'c-ny-burst', theme: 'newyear', name: 'Firework burst', animated: false, fps: 1, frames: () => { const fr = blank(); burstLines(fr, 9.5, 9.5, 9, [R, Y, G, C, B, M], 16); return [fr]; } },
  { id: 'c-ny-popper', theme: 'newyear', name: 'Party popper', animated: false, fps: 1, frames: () => [art(POPPER, 0, 2)] },
  { id: 'c-ny-confetti', theme: 'newyear', name: 'Confetti shower', animated: true, fps: 6, frames: () => anim(20, (f, fr) => particles(17, 50, [R, Y, G, C, B, M, WHITE], 1)(fr, f)) },
  { id: 'c-ny-sparkler', theme: 'newyear', name: 'Sparkler', animated: true, fps: 8, frames: () => { const r = rng(4); return anim(12, (_f, fr) => { for (let k = 0; k < 10; k++) fr[at(4 + k, 17 - k)] = A; for (let s = 0; s < 18; s++) { const a = r() * Math.PI * 2, d = 1 + r() * 4.5; const x = Math.round(14 + Math.cos(a) * d), y = Math.round(7 + Math.sin(a) * d); if (inside(x, y)) fr[at(x, y)] = r() < 0.5 ? WHITE : Y; } fr[at(14, 7)] = WHITE; }); } },
  { id: 'c-ny-scroll', theme: 'newyear', name: '“Happy New Year 2027” message', animated: true, fps: 10, frames: () => scrollText('Happy New Year 2027!', [Y, WHITE, M, C]) },
];

// ---------------------------------------------------------------- Halloween
const GHOST = ['....WWWWWW....', '..WWWWWWWWWW..', '.WWWWWWWWWWWW.', '.WWW..WW..WWW.', '.WWW..WW..WWW.', '.WWWWWWWWWWWW.', 'WWWWWW..WWWWWW', 'WWWWWW..WWWWWW', 'WWWWWWWWWWWWWW', 'WWWWWWWWWWWWWW', 'WWWWWWWWWWWWWW', 'WWWWWWWWWWWWWW', 'WWWW.WWWW.WWWW', '.WW...WW...WW.'];
const BAT = ['P.......P.P.......P', 'PP......PPP......PP', 'PPP...PPPPPPP...PPP', 'PPPPPPPPYPYPPPPPPPP', 'PPPPPPPPPPPPPPPPPPP', '.PPPP.PPPPPPP.PPPP.', '..PP...PPPPP...PP..', '........PPP........'];
const SKULL = ['....WWWWWW....', '..WWWWWWWWWW..', '.WWWWWWWWWWWW.', 'WWWWWWWWWWWWWW', 'WWWGGGWWGGGWWW', 'WWWGGGWWGGGWWW', 'WWWGGGWWGGGWWW', 'WWWWWWWWWWWWWW', 'WWWWWW..WWWWWW', '.WWWWWWWWWWWW.', '..WWWWWWWWWW..', '..W.W.W.W.W.W.', '..WWWWWWWWWW..'];
const HAT = ['..........PP....', '.........PPP....', '........PPPP....', '.......PPPP.....', '.......PPPPP....', '......PPPPPP....', '......PPPPPPP...', '.....PPPPPPPP...', '.....OOOOOOOO...', '....PPPPPPPPPP..', 'PPPPPPPPPPPPPPPP', '.PPPPPPPPPPPPPP.'];

/** A round web: 8 spokes from the centre joined by three rings of straight threads. */
function web(fr: Uint8Array) {
  const cx = 9.5, cy = 9.5, spokes = 8;
  const line = (x0: number, y0: number, x1: number, y1: number) => {
    const n = Math.ceil(Math.hypot(x1 - x0, y1 - y0) * 2);
    for (let k = 0; k <= n; k++) {
      const x = Math.round(x0 + ((x1 - x0) * k) / n), y = Math.round(y0 + ((y1 - y0) * k) / n);
      if (inside(x, y)) fr[at(x, y)] = WHITE;
    }
  };
  const pt = (k: number, r: number) => [cx + Math.cos((k / spokes) * Math.PI * 2) * r, cy + Math.sin((k / spokes) * Math.PI * 2) * r] as const;
  for (let k = 0; k < spokes; k++) line(cx, cy, ...pt(k, 11));
  for (const r of [3.5, 6.5, 9.2]) for (let k = 0; k < spokes; k++) line(...pt(k, r), ...pt(k + 1, r));
}

function spider(fr: Uint8Array, x: number, y: number) {
  for (let yy = 0; yy < y - 1; yy++) fr[at(x, yy)] = WHITE;
  const body = ['P.P.P', '.PPP.', 'PPRPP', '.PPP.', 'P...P'];
  body.forEach((row, dy) => [...row].forEach((ch, dx) => { const X = x - 2 + dx, Y2 = y - 1 + dy; if (ch !== '.' && inside(X, Y2)) fr[at(X, Y2)] = ch === 'R' ? R : P; }));
}

function catEyes(state: 'open' | 'half' | 'shut', look = 0): Uint8Array {
  const fr = blank();
  const pupil = look ? 'L.LLL' : 'LL.LL';
  const eye = state === 'open' ? ['.LLL.', pupil, pupil, '.LLL.'] : state === 'half' ? ['.....', 'LLLLL', pupil, '.....'] : ['.....', '.....', 'LLLLL', '.....'];
  for (const dx of [-4, 5]) art(eye, dx, 0, fr, { L, '.': OFF });
  return fr;
}

const BOO = ['XX..XXX.XXX', 'X.X.X.X.X.X', 'XX..X.X.X.X', 'X.X.X.X.X.X', 'XX..XXX.XXX'];

export const MORE_HALLOWEEN: CurtainExample[] = [
  { id: 'c-hw-ghost', theme: 'halloween', name: 'Ghost', animated: false, fps: 1, frames: () => [art(GHOST)] },
  { id: 'c-hw-ghost-float', theme: 'halloween', name: 'Floating ghost', animated: true, fps: 5, frames: () => [0, -1, -2, -2, -1, 0, 1, 1].map((dy, k) => art(GHOST.map((r) => (k === 5 ? r.replace(/\.\.WW\.\./, 'WWWWWW') : r)), Math.round(Math.sin(k / 1.3)), dy)) },
  { id: 'c-hw-bat', theme: 'halloween', name: 'Bat', animated: false, fps: 1, frames: () => [art(BAT)] },
  { id: 'c-hw-bats', theme: 'halloween', name: 'Bats flying past the moon', animated: true, fps: 6, frames: () => anim(24, (f, fr) => { for (let y = 0; y < ART_H; y++) for (let x = 0; x < ART_W; x++) if (Math.hypot(x - 13, y - 6) < 4.5) fr[at(x, y)] = Y; [[f, 4], [f - 8, 10], [f - 14, 15]].forEach(([bx, by], k) => (k + f) % 2 ? art(['P...P', '.PPP.'], bx - 7, by - 9, fr) : art(['.....', 'PPPPP'], bx - 7, by - 9, fr)); }) },
  { id: 'c-hw-skull', theme: 'halloween', name: 'Skull', animated: false, fps: 1, frames: () => [art(SKULL)] },
  { id: 'c-hw-web', theme: 'halloween', name: 'Spider web', animated: false, fps: 1, frames: () => { const fr = blank(); web(fr); const body = ['P.P.P', '.PPP.', 'PPRPP', '.PPP.', 'P...P']; art(body, 0, 0, fr); return [fr]; } },
  { id: 'c-hw-spider', theme: 'halloween', name: 'Spider dropping down', animated: true, fps: 5, frames: () => [2, 4, 6, 8, 10, 12, 14, 15, 14, 12, 9, 6, 4].map((y) => { const fr = blank(); spider(fr, 10, y); return fr; }) },
  { id: 'c-hw-cat', theme: 'halloween', name: 'Black cat eyes blinking', animated: true, fps: 4, frames: () => (['open', 'open', 'open', 'half', 'shut', 'half', 'open', 'open', 'open', 'open'] as const).map((s, k) => catEyes(s, k > 7 ? 1 : 0)) },
  { id: 'c-hw-hat', theme: 'halloween', name: "Witch's hat", animated: false, fps: 1, frames: () => [art(HAT)] },
  { id: 'c-hw-boo', theme: 'halloween', name: 'BOO!', animated: false, fps: 1, frames: () => { const big = BOO.flatMap((r) => { const letters = [r.slice(0, 3), r.slice(4, 7), r.slice(8, 11)].map((l) => [...l].map((c) => c + c).join('')); const row = letters.join('.'); return [row, row]; }); return [art(big, 0, 0, blank(), { X: O, '.': OFF })]; } },
  { id: 'c-hw-scroll', theme: 'halloween', name: '“Trick or treat” message', animated: true, fps: 10, frames: () => scrollText('Trick or treat!', [O, P, G]) },
];

// ---------------------------------------------------------------- Thanksgiving
const LEAF = ['........R........', '.......RRR.......', '...R...RRR...R...', '...RR.RRRRR.RR...', '....RRRRRRRRR....', 'R...RRRRRRRRR...R', 'RR..RRRRRRRRR..RR', '.RRRRRRRRRRRRRRR.', '..RRRRRRRRRRRRR..', '...RRRRRRRRRRR...', '..RRRRRRRRRRRRR..', '.RRRRRRRRRRRRRRR.', '....RRRRRRRRR....', '......RRRRR......', '........O........', '........O........', '.......O.........'];
const ACORN = ['.....AA.....', '.....AA.....', '..AAAAAAAA..', '.AAYAAYAAYA.', 'AAAAAAAAAAAA', 'AYAAYAAYAAYA', '.OOOOOOOOOO.', '.OOOOOOOOOO.', '.OOOOOOOOOO.', '.OOOOOOOOOO.', '..OOOOOOOO..', '..OOOOOOOO..', '...OOOOOO...', '....OOOO....', '.....OO.....'];
const CORN = ['....YYYY....', '...YAYAYA...', '...AYAYAY...', '..YAYAYAYA..', '..AYAYAYAY..', '..YAYAYAYA..', '..AYAYAYAY..', '..YAYAYAYA..', '..AYAYAYAY..', '..YAYAYAYA..', '..AYAYAYAY..', '..YAYAYAYA..', 'G.YAYAYAYA.G', 'GG.AYAYAY.GG', '.GG.YAYA.GG.', '..GGGGGGGG..', '...GGGGGG...', '.....GG.....'];

function pie(): Uint8Array {
  const fr = blank();
  const cx = 9.5, cy = 9.5;
  for (let y = 0; y < ART_H; y++)
    for (let x = 0; x < ART_W; x++) {
      const d = Math.hypot(x - cx, y - cy);
      const a = Math.atan2(y - cy, x - cx);
      if (d <= 9.3 && d > 7.6) fr[at(x, y)] = Math.floor((a / Math.PI) * 12 + 12) % 2 ? A : Y;
      else if (d <= 7.6) fr[at(x, y)] = O;
    }
  for (let k = 0; k < 6; k++) {
    const a = (k / 6) * Math.PI * 2;
    for (let r = 2; r < 7.6; r += 0.5) fr[at(Math.round(cx + Math.cos(a) * r), Math.round(cy + Math.sin(a) * r))] = A;
  }
  for (const [x, y] of [[9, 9], [10, 9], [9, 10], [10, 10], [9, 8], [10, 11]]) fr[at(x, y)] = WHITE;
  return fr;
}

/** A tree with an autumn canopy; `fallen` leaves have dropped to the ground. */
function autumnTree(f = -1): Uint8Array {
  const fr = blank();
  const r = rng(77);
  const leafCols = [R, O, Y, A];
  const canopy: number[] = [];
  for (let y = 0; y < 13; y++)
    for (let x = 0; x < ART_W; x++)
      if (Math.hypot((x - 9.5) / 1.15, y - 6.5) < 6.8) {
        const c = leafCols[Math.floor(r() * 4)];
        fr[at(x, y)] = c;
        canopy.push(at(x, y));
      }
  for (let y = 11; y < 19; y++) for (const x of [9, 10]) fr[at(x, y)] = A;
  for (const [x, y] of [[8, 13], [11, 12], [7, 12], [12, 11]]) fr[at(x, y)] = A;
  for (let x = 0; x < ART_W; x++) fr[at(x, 19)] = x % 3 ? O : R;
  if (f >= 0) {
    const rr = rng(5);
    const falling = Array.from({ length: 6 }, () => ({ x: 2 + Math.floor(rr() * 16), y0: 4 + Math.floor(rr() * 6), c: leafCols[Math.floor(rr() * 4)], phase: Math.floor(rr() * 16) }));
    for (const l of falling) {
      const y = l.y0 + ((f + l.phase) % 16);
      if (y < 19) {
        const x = l.x + (Math.floor(y / 2) % 2);
        if (fr[at(x, y)] === OFF || y > 12) fr[at(x, y)] = l.c;
      }
    }
  }
  return fr;
}

function candle(f: number): Uint8Array {
  const fr = blank();
  const flames = [
    ['..Y..', '.YYY.', '.YOY.', '.YOY.', '..A..'],
    ['...Y.', '..YY.', '.YOY.', '.YOY.', '..A..'],
    ['.Y...', '.YY..', '.YOY.', '.YOY.', '..A..'],
    ['.....', '..Y..', '.YYY.', '.YOY.', '..A..'],
  ];
  art(flames[f % flames.length], 0, -6, fr);
  for (let y = 9; y < 19; y++) for (let x = 7; x < 13; x++) fr[at(x, y)] = WHITE;
  fr[at(10, 8)] = A;
  for (let x = 4; x < 16; x++) fr[at(x, 19)] = O;
  for (const x of [5, 14]) fr[at(x, 18)] = R;
  return fr;
}

export const MORE_THANKSGIVING: CurtainExample[] = [
  { id: 'c-tg-leaf', theme: 'thanksgiving', name: 'Maple leaf', animated: false, fps: 1, frames: () => [art(LEAF)] },
  { id: 'c-tg-leaves', theme: 'thanksgiving', name: 'Falling leaves', animated: true, fps: 5, frames: () => anim(20, (f, fr) => particles(23, 22, [R, O, Y, A], 1)(fr, f)) },
  { id: 'c-tg-pie', theme: 'thanksgiving', name: 'Pumpkin pie', animated: false, fps: 1, frames: () => [pie()] },
  { id: 'c-tg-acorn', theme: 'thanksgiving', name: 'Acorn', animated: false, fps: 1, frames: () => [art(ACORN)] },
  { id: 'c-tg-corn', theme: 'thanksgiving', name: 'Corn cob', animated: false, fps: 1, frames: () => [art(CORN)] },
  { id: 'c-tg-tree', theme: 'thanksgiving', name: 'Autumn tree', animated: false, fps: 1, frames: () => [autumnTree()] },
  { id: 'c-tg-tree-anim', theme: 'thanksgiving', name: 'Autumn tree dropping leaves', animated: true, fps: 4, frames: () => Array.from({ length: 16 }, (_, f) => autumnTree(f)) },
  { id: 'c-tg-candle', theme: 'thanksgiving', name: 'Flickering candle', animated: true, fps: 6, frames: () => [0, 1, 0, 2, 0, 3, 1, 0].map(candle) },
  { id: 'c-tg-harvest', theme: 'thanksgiving', name: 'Harvest moon', animated: false, fps: 1, frames: () => { const fr = blank(); for (let y = 0; y < ART_H; y++) for (let x = 0; x < ART_W; x++) if (Math.hypot(x - 9.5, y - 8) < 7) fr[at(x, y)] = A; for (let x = 0; x < ART_W; x++) for (let y = 16 + (x % 3 === 0 ? 0 : 1); y < ART_H; y++) fr[at(x, y)] = x % 2 ? Y : O; return [fr]; } },
  { id: 'c-tg-scroll', theme: 'thanksgiving', name: '“Give thanks” message', animated: true, fps: 10, frames: () => scrollText('Give thanks!', [R, O, Y], (fr, f) => particles(41, 8, [R, O, Y])(fr, f)) },
];
