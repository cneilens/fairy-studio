import { OFF, WHITE } from '../protocol/colour';
import { ART_H, ART_W, CurtainExample, PALETTE, rng } from './curtain';
import { anim, at, blank, burstLines, inside, particles } from './curtain-more';

const R = 0, O = 12, A = 20, Y = 28, G = 60, C = 90, B = 120, P = 135, M = 150, K = 168, W = WHITE;
const RAINBOW = [R, O, Y, G, C, B, P];
const BRIGHT = [R, Y, G, C, B, M, K, W];
type Colour = number | ((x: number, y: number) => number);

const put = (fr: Uint8Array, x: number, y: number, c: number) => {
  const px = Math.round(x), py = Math.round(y);
  if (inside(px, py)) fr[at(px, py)] = c;
};

function line(fr: Uint8Array, x0: number, y0: number, x1: number, y1: number, c: number) {
  const n = Math.max(Math.abs(x1 - x0), Math.abs(y1 - y0), 1);
  for (let i = 0; i <= n; i++) put(fr, x0 + ((x1 - x0) * i) / n, y0 + ((y1 - y0) * i) / n, c);
}

function disc(fr: Uint8Array, cx: number, cy: number, r: number, c: Colour) {
  for (let y = 0; y < ART_H; y++)
    for (let x = 0; x < ART_W; x++) if ((x - cx) ** 2 + (y - cy) ** 2 <= r * r) fr[at(x, y)] = typeof c === 'number' ? c : c(x, y);
}

function ring(fr: Uint8Array, cx: number, cy: number, r: number, c: Colour, n = Math.max(8, Math.round(r * 6))) {
  for (let k = 0; k < n; k++) {
    const a = (k / n) * Math.PI * 2, x = cx + Math.cos(a) * r, y = cy + Math.sin(a) * r;
    put(fr, x, y, typeof c === 'number' ? c : c(k, 0));
  }
}

/** Top-left placed pixel art; 'X' (or any letter in `map`) can be recoloured. */
function sprite(fr: Uint8Array, rows: string[], x: number, y: number, map: Record<string, number> = {}) {
  rows.forEach((row, j) =>
    [...row].forEach((ch, i) => {
      if (ch !== '.') put(fr, x + i, y + j, map[ch] ?? PALETTE[ch]);
    }),
  );
}

function stars(fr: Uint8Array, list: number[][]) {
  for (const [x, y, c] of list) if (fr[at(x, y)] === OFF) fr[at(x, y)] = c;
}

// ---------------------------------------------------------------- fonts
const SMALL: Record<string, string[]> = {
  '0': ['XXX', 'X.X', 'X.X', 'X.X', 'XXX'], '1': ['.X.', 'XX.', '.X.', '.X.', 'XXX'], '2': ['XXX', '..X', 'XXX', 'X..', 'XXX'],
  '6': ['XXX', 'X..', 'XXX', 'X.X', 'XXX'], '7': ['XXX', '..X', '.X.', '.X.', '.X.'],
  A: ['.X.', 'X.X', 'XXX', 'X.X', 'X.X'], E: ['XXX', 'X..', 'XX.', 'X..', 'XXX'], H: ['X.X', 'X.X', 'XXX', 'X.X', 'X.X'],
  J: ['..X', '..X', '..X', 'X.X', '.X.'], L: ['X..', 'X..', 'X..', 'X..', 'XXX'], N: ['X..X', 'XX.X', 'X.XX', 'X..X', 'X..X'],
  O: ['.X.', 'X.X', 'X.X', 'X.X', '.X.'],
};

const BIG: Record<string, string[]> = {
  '0': ['.XX.', 'X..X', 'X..X', 'X..X', 'X..X', 'X..X', '.XX.'], '1': ['..X.', '.XX.', '..X.', '..X.', '..X.', '..X.', '.XXX'],
  '2': ['.XX.', 'X..X', '...X', '..X.', '.X..', 'X...', 'XXXX'], '3': ['XXX.', '...X', '...X', '.XX.', '...X', '...X', 'XXX.'],
  '7': ['XXXX', '...X', '..X.', '..X.', '.X..', '.X..', '.X..'],
  H: ['X...X', 'X...X', 'X...X', 'XXXXX', 'X...X', 'X...X', 'X...X'], N: ['X...X', 'XX..X', 'XX..X', 'X.X.X', 'X..XX', 'X..XX', 'X...X'],
  Y: ['X...X', 'X...X', '.X.X.', '..X..', '..X..', '..X..', '..X..'],
};

function glyph(fr: Uint8Array, g: string[], x: number, y: number, c: Colour) {
  g.forEach((row, j) =>
    [...row].forEach((ch, i) => {
      if (ch === 'X') put(fr, x + i, y + j, typeof c === 'number' ? c : c(x + i, y + j));
    }),
  );
}

/** Centred text; `col` may be one colour, a colour per letter, or a colour per pixel. */
function text(fr: Uint8Array, s: string, y: number, col: number | number[] | ((x: number, y: number) => number), font = SMALL, gap = 1) {
  const glyphs = [...s].map((ch) => font[ch]);
  let x = Math.floor((ART_W - glyphs.reduce((a, g) => a + g[0].length + gap, -gap)) / 2);
  glyphs.forEach((g, i) => {
    glyph(fr, g, x, y, Array.isArray(col) ? col[i % col.length] : col);
    x += g[0].length + gap;
  });
}

// ---------------------------------------------------------------- party things
function partyHat(): Uint8Array {
  const fr = blank();
  for (let y = 4; y <= 16; y++) {
    const half = 1 + (y - 4) * 0.55;
    for (let x = 0; x < ART_W; x++) if (Math.abs(x - 9.5) < half) fr[at(x, y)] = Math.floor((x + 2 * y) / 3) % 2 ? M : Y;
  }
  for (let x = 2; x <= 17; x++) fr[at(x, 17)] = W;
  sprite(fr, ['.WW.', 'WWWW', '.WW.'], 8, 1);
  stars(fr, [[3, 2, C], [16, 3, G], [2, 10, Y], [17, 8, R], [1, 15, G], [18, 14, C], [5, 5, K], [14, 6, B]]);
  return fr;
}

function partyHorn(): Uint8Array {
  const fr = blank();
  for (let x = 2; x <= 14; x++) {
    const half = 0.6 + (x - 2) * 0.28;
    for (let y = 0; y < ART_H; y++) if (Math.abs(y - 9.5) < half) fr[at(x, y)] = Math.floor((x + y) / 2) % 2 ? M : Y;
  }
  for (const y of [9, 10]) {
    put(fr, 0, y, B);
    put(fr, 1, y, B);
  }
  for (let y = 5; y <= 14; y++) put(fr, 15, y, W);
  line(fr, 17, 5, 19, 3, W);
  line(fr, 17, 9, 19, 9, W);
  line(fr, 17, 10, 19, 10, W);
  line(fr, 17, 14, 19, 16, W);
  return fr;
}

/** A blower unrolling: `e` pixels straight, the rest still curled up. */
function blower(e: number): Uint8Array {
  const fr = blank();
  const total = 15, rad = 2.4, y0 = 12;
  sprite(fr, ['BB', 'BB'], 0, y0);
  for (let s = 0; s <= total; s += 0.25) {
    const c = Math.floor(s / 2) % 2 ? Y : M;
    if (s <= e) {
      put(fr, 2 + s, y0, c);
      put(fr, 2 + s, y0 + 1, c);
    } else {
      const th = (s - e) / rad;
      put(fr, 2 + e + rad * Math.sin(th), y0 - rad * (1 - Math.cos(th)), c);
      put(fr, 2 + e + (rad - 1) * Math.sin(th), y0 + 1 - rad - (1 - rad) * Math.cos(th), c);
    }
  }
  if (e >= total) {
    for (const y of [y0 - 1, y0 + 2]) put(fr, 18, y, C);
    line(fr, 19, y0 - 4, 19, y0 - 3, W);
    line(fr, 19, y0 + 4, 19, y0 + 5, W);
  }
  return fr;
}

const BALLOON = ['.XXXX.', 'XXXXXX', 'XWXXXX', 'XWXXXX', 'XXXXXX', '.XXXX.', '..XX..'];

function balloons(): Uint8Array {
  const fr = blank();
  const list: [number, number, number][] = [[0, 3, R], [7, 1, B], [14, 4, Y]];
  for (const [x, y] of list) line(fr, x + 2.5, y + 7, 9.5, 17, W);
  for (const [x, y, c] of list) sprite(fr, BALLOON, x, y, { X: c });
  sprite(fr, ['M..M', '.MM.', 'M..M'], 8, 16);
  return fr;
}

function balloonsRising(): Uint8Array[] {
  const list = [[1, 0, R], [7, 12, Y], [13, 5, B], [4, 19, M], [12, 24, G], [16, 15, K]];
  return anim(30, (f, fr) => {
    for (const [x0, y0, c] of list) {
      const y = ((((y0 - f) % 30) + 30) % 30) - 10, x = x0 + Math.round(Math.sin((f + y0) / 4));
      for (let k = 0; k < 3; k++) put(fr, x + 2 + ((y + k) % 2 ? 1 : 0), y + 7 + k, W);
      sprite(fr, BALLOON, x, y, { X: c });
    }
  });
}

function discoBall(f: number): Uint8Array {
  const fr = blank();
  const cx = 9.5, cy = 10.5, r = 7.6;
  for (const y of [0, 1]) put(fr, 10, y, W);
  sprite(fr, ['YYYY'], 8, 2);
  for (let y = 0; y < ART_H; y++)
    for (let x = 0; x < ART_W; x++) {
      const dx = x - cx, dy = y - cy;
      if (dx * dx + dy * dy > r * r || y < 3) continue;
      const rr = Math.sqrt(r * r - dy * dy), u = Math.floor((Math.asin(Math.max(-1, Math.min(1, dx / rr))) / Math.PI) * 9 + f * 0.5 + 20);
      const v = Math.floor(y / 2);
      const glint = (u * 7 + v * 3) % 11 === 0;
      fr[at(x, y)] = glint ? [M, C, Y][(u + v) % 3] : (u + v) % 2 ? W : B;
    }
  const sp = [[1, 4], [18, 6], [2, 16], [17, 17], [1, 9], [18, 12]];
  sp.forEach(([x, y], k) => {
    if ((k + f) % 3 === 0) {
      put(fr, x, y, W);
      for (const [ox, oy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) if (fr[at(Math.min(19, Math.max(0, x + ox)), y + oy)] === OFF) put(fr, x + ox, y + oy, [C, M, Y][k % 3]);
    }
  });
  return fr;
}

const BOTTLE = [
  '..YYYY..', '...YY...', '...YY...', '...YY...', '..GGGG..', '.GGGGGG.', 'GLGGGGGG', 'GLGGGGGG',
  'WWWWWWWW', 'WRRRRRRW', 'WWWWWWWW', 'GLGGGGGG', 'GLGGGGGG', 'GLGGGGGG', '.GGGGGG.',
];

function bottle(): Uint8Array {
  const fr = blank();
  sprite(fr, BOTTLE, 6, 4);
  sprite(fr, ['AA', 'AA'], 9, 2);
  stars(fr, [[3, 3, W], [15, 2, Y], [4, 8, Y], [16, 7, W], [2, 13, W], [17, 12, Y], [14, 17, W], [5, 17, Y]]);
  return fr;
}

function bottlePop(): Uint8Array[] {
  const r = rng(27);
  const drops = Array.from({ length: 40 }, () => ({ vx: (r() - 0.5) * 2.4, vy: -1.4 - r() * 1.1, s: Math.floor(r() * 14), c: r() < 0.5 ? Y : W }));
  return anim(28, (f, fr) => {
    sprite(fr, BOTTLE, 6, 5);
    if (f < 5) sprite(fr, ['AA', 'AA'], 9 + (f % 2 ? 1 : 0) - (f % 4 === 3 ? 2 : 0), 3);
    else if (f < 10) {
      const y = 3 - (f - 4) * 3;
      sprite(fr, ['AA', 'AA'], 9 + (f - 4), y);
      for (let k = 1; k <= 3; k++) put(fr, 9.5 + (f - 4) - k * 0.4, y + 1 + k * 1.5, W);
    }
    if (f >= 5)
      for (const d of drops) {
        const t = f - 5 - d.s;
        if (t < 0 || f > 25) continue;
        put(fr, 9.5 + d.vx * t, 4 + d.vy * t + 0.2 * t * t, d.c);
      }
  });
}

function streamers(phase: number): Uint8Array {
  const fr = blank();
  const cols = [R, Y, C, M, G];
  cols.forEach((c, k) => {
    const x0 = 2 + k * 4;
    const len = 14 + ((k * 3) % 5);
    for (let y = 1; y < len; y++) put(fr, x0 + 1.2 * Math.sin(y * 0.8 + k * 1.7 + phase), y, c);
  });
  for (let x = 0; x < ART_W; x++) put(fr, x, 0, W);
  return fr;
}

const TOP_HAT = [
  '....PPPPPPPPPPPP....',
  '....PWPPPPPPPPPP....',
  '....PWPPPPPPPPPP....',
  '....PWPPPPPPPPPP....',
  '....PWPPPPPPPPPP....',
  '....PWPPPPPPPPPP....',
  '....YYYYYYYYYYYY....',
  '....YYYYYYYYYYYY....',
  '.PPPPPPPPPPPPPPPPPP.',
  '..PPPPPPPPPPPPPPPP..',
];

function topHat(): Uint8Array {
  const fr = blank();
  sprite(fr, TOP_HAT, 0, 6);
  stars(fr, [[2, 2, W], [9, 1, Y], [17, 3, W], [1, 9, C], [18, 10, M], [3, 18, Y], [16, 18, W], [10, 18, C]]);
  for (const [x, y] of [[9, 1], [2, 2], [17, 3]]) for (const [ox, oy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) put(fr, x + ox, y + oy, Y);
  put(fr, 9, 1, W);
  return fr;
}

const MASK = [
  '..YYYY......YYYY..',
  '.YMMMMY....YMMMMY.',
  'YMMMMMMYYYYMMMMMMY',
  'YMM...MMMMMM...MMY',
  'YMM....MMMM....MMY',
  'YMMM..MMMMMM..MMMY',
  '.YMMMMMM..MMMMMMY.',
  '..YMMMMY..YMMMMY..',
  '...YYYY....YYYY...',
];

function mask(): Uint8Array {
  const fr = blank();
  line(fr, 15, 7, 13, 1, C);
  line(fr, 16, 7, 16, 0, G);
  line(fr, 17, 7, 19, 2, B);
  sprite(fr, MASK, 1, 8);
  stars(fr, [[3, 3, W], [8, 2, Y], [5, 5, K], [2, 19, W], [9, 18, Y], [17, 19, K]]);
  return fr;
}

const HOURGLASS = [
  'AAAAAAAAAAAAAAAA',
  '.A.W........W.A.',
  '.A.W........W.A.',
  '.A.W........W.A.',
  '.A..W......W..A.',
  '.A...W....W...A.',
  '.A....W..W....A.',
  '.A....W..W....A.',
  '.A...W....W...A.',
  '.A..W......W..A.',
  '.A.W........W.A.',
  '.A.W........W.A.',
  '.A.W........W.A.',
  'AAAAAAAAAAAAAAAA',
];

function hourglass(k: number): Uint8Array {
  const fr = blank();
  const ox = 2, oy = 3, mid = 7;
  sprite(fr, HOURGLASS, ox, oy);
  const cells = (rows: number[]) =>
    rows.flatMap((j) => {
      const row = HOURGLASS[j], a = row.indexOf('W'), b = row.lastIndexOf('W');
      return Array.from({ length: b - a - 1 }, (_, i) => a + 1 + i).sort((p, q) => Math.abs(p - 7.5) - Math.abs(q - 7.5)).map((x) => [ox + x, oy + j]);
    });
  const top = cells([6, 5, 4, 3, 2, 1]), bottom = cells([12, 11, 10, 9, 8, 7]);
  const total = 30;
  top.slice(0, total - k).forEach(([x, y]) => put(fr, x, y, Y));
  bottom.slice(0, k).forEach(([x, y]) => put(fr, x, y, Y));
  if (k > 0 && k < total) {
    const surface = Math.min(...bottom.slice(0, k + 1).map(([, y]) => y));
    for (let y = oy + mid; y < surface; y++) if ((y + k) % 2 === 0) put(fr, ox + 7 + (k % 2), y, Y);
  }
  return fr;
}

// ---------------------------------------------------------------- 2027 styles
function marquee(f: number): Uint8Array {
  const fr = blank();
  const edge: [number, number][] = [];
  for (let x = 2; x <= 17; x++) edge.push([x, 0]);
  for (let y = 1; y <= 19; y++) edge.push([17, y]);
  for (let x = 16; x >= 2; x--) edge.push([x, 19]);
  for (let y = 18; y >= 1; y--) edge.push([2, y]);
  edge.forEach(([x, y], k) => put(fr, x, y, (k + f) % 3 === 0 ? W : (k + f) % 3 === 1 ? Y : M));
  glyph(fr, BIG['2'], 5, 2, Y);
  glyph(fr, BIG['0'], 11, 2, Y);
  glyph(fr, BIG['2'], 5, 11, C);
  glyph(fr, BIG['7'], 11, 11, C);
  return fr;
}

function rainbow2027(shift: number): Uint8Array {
  const fr = blank();
  text(fr, '2027', 6, (_x, y) => RAINBOW[(((y - 6 - shift) % 7) + 7) % 7], BIG);
  stars(fr, [[2, 2, W], [9, 1, W], [17, 2, W], [5, 3, Y], [14, 3, Y], [2, 17, W], [10, 18, W], [17, 17, W], [5, 16, C], [14, 16, C]]);
  return fr;
}

function goldOnBlue(): Uint8Array {
  const fr = blank().fill(B);
  text(fr, '2027', 6, Y, BIG);
  for (const [x, y] of [[3, 2], [16, 2], [3, 17], [16, 17]]) {
    put(fr, x, y, W);
    for (const [ox, oy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) put(fr, x + ox, y + oy, Y);
  }
  for (const [x, y] of [[9, 2], [10, 17]]) put(fr, x, y, W);
  return fr;
}

function hny(): Uint8Array {
  const fr = blank();
  text(fr, 'HNY', 2, [M, Y, C], BIG, 2);
  text(fr, '2027', 12, W);
  stars(fr, [[1, 0, Y], [9, 0, W], [18, 0, M], [0, 11, C], [19, 13, Y], [1, 18, M], [9, 19, Y], [18, 18, C]]);
  return fr;
}

function hello2027(): Uint8Array {
  const fr = blank();
  text(fr, 'HELLO', 2, [R, Y, G, C, M]);
  text(fr, '2027', 10, Y, BIG);
  stars(fr, [[1, 18, W], [6, 19, C], [13, 19, M], [18, 18, W], [0, 9, W], [19, 11, W]]);
  return fr;
}

function bunting(): Uint8Array {
  const fr = blank();
  const sag = (x: number) => 1 + Math.round(Math.sin((x / 19) * Math.PI) * 2);
  for (let x = 0; x < ART_W; x++) put(fr, x, sag(x), W);
  [R, Y, G, C, M].forEach((c, k) => sprite(fr, ['XXX', 'XXX', '.X.'], 1 + k * 4, sag(2 + k * 4) + 1, { X: c }));
  text(fr, '2027', 9, W, BIG);
  stars(fr, [[2, 18, Y], [7, 19, C], [12, 18, M], [17, 19, G], [0, 17, R], [19, 17, Y]]);
  return fr;
}

function calendarPage(fr: Uint8Array, head: number, label: string, labelCol: number, body: (fr: Uint8Array) => void, top = 2, cut = ART_H) {
  for (let y = top; y < Math.min(cut, 19); y++)
    for (let x = 1; x <= 18; x++) fr[at(x, y)] = y < top + 7 ? head : W;
  text(fr, label, top + 1, labelCol);
  body(fr);
  for (const x of [4, 15]) for (const y of [top - 1, top]) put(fr, x, y, y === top - 1 ? W : A);
}

const dayGrid = (highlight: boolean) => (fr: Uint8Array) => {
  for (let j = 0; j < 4; j++)
    for (let i = 0; i < 7; i++) {
      const x = 3 + i * 2, y = 10 + j * 2;
      if (fr[at(x, y)] === W) fr[at(x, y)] = highlight && i === 0 && j === 0 ? R : B;
    }
};

function januaryFirst(): Uint8Array {
  const fr = blank();
  calendarPage(fr, R, 'JAN', W, (f) => glyph(f, BIG['1'], 8, 10, R));
  return fr;
}

function calendarFlip(): Uint8Array[] {
  const page = (fr: Uint8Array, year: string, head: number, hl: boolean, cut = ART_H) => {
    const tmp = blank();
    calendarPage(tmp, head, year, W, dayGrid(hl));
    for (let y = 0; y < Math.min(cut, ART_H); y++) for (let x = 0; x < ART_W; x++) if (tmp[at(x, y)] !== OFF) fr[at(x, y)] = tmp[at(x, y)];
  };
  return anim(24, (f, fr) => {
    if (f < 6) return page(fr, '2026', P, false);
    page(fr, '2027', R, true);
    if (f < 14) {
      const cut = 19 - (f - 5) * 2;
      page(fr, '2026', P, false, cut);
      for (let x = 1; x <= 18; x++) put(fr, x, cut, C);
    } else if (f % 2) for (const [x, y] of [[0, 0], [19, 0], [0, 19], [19, 19], [10, 19], [0, 8], [19, 8]]) put(fr, x, y, [Y, M, C][(x + y + f) % 3]);
  });
}

// ---------------------------------------------------------------- night sky and fireworks
const SKY_STARS = [[2, 2, W], [6, 5, W], [9, 1, Y], [4, 10, W], [1, 15, Y], [7, 13, W], [11, 8, W], [16, 14, W], [18, 18, Y], [13, 17, W], [3, 18, W], [9, 16, Y], [18, 11, W], [15, 0, W], [19, 4, Y]];

const MOON = ['....YYYY..', '..YYYY....', '.YYY......', '.YYY......', 'YYY.......', 'YYY.......', 'YYY.......', 'YYYY......', '.YYY......', '.YYYY.....', '..YYYYY...', '....YYYY..'];

function moonAndStars(f = 0): Uint8Array {
  const fr = blank();
  sprite(fr, MOON, 7, 2);
  SKY_STARS.forEach(([x, y, c], k) => {
    const phase = (k * 5 + f) % 6;
    if (phase === 0) {
      put(fr, x, y, W);
      for (const [ox, oy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) if (inside(x + ox, y + oy) && fr[at(x + ox, y + oy)] === OFF) put(fr, x + ox, y + oy, C);
    } else if (phase !== 3 || f === 0) put(fr, x, y, c);
  });
  return fr;
}

function shootingStar(): Uint8Array[] {
  const tail = [Y, Y, A, O, O, R];
  return anim(24, (f, fr) => {
    for (const [x, y, c] of SKY_STARS) if ((x + y + f) % 7) put(fr, x, y, c === Y ? Y : W);
    const pos = (t: number) => [-4 + t * 1.25, 2 + t * 0.55];
    for (let k = tail.length; k >= 1; k--) {
      const [x, y] = pos(f - k * 0.8);
      put(fr, x, y, tail[k - 1]);
    }
    const [hx, hy] = pos(f);
    for (const [ox, oy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) put(fr, hx + ox, hy + oy, Y);
    put(fr, hx, hy, W);
  });
}

function palm(): Uint8Array {
  const fr = blank();
  const cx = 9.5, cy = 7;
  for (let y = 19; y > cy + 1; y -= 2) put(fr, 10, y, A);
  for (const [deg, len] of [[-175, 9], [-145, 9], [-115, 9], [-90, 6], [-65, 9], [-35, 9], [-5, 9], [155, 6], [25, 6]]) {
    const a = (deg * Math.PI) / 180;
    for (let t = 1; t <= len; t++) put(fr, cx + Math.cos(a) * t, cy + Math.sin(a) * t + 0.1 * t * t, t === len ? W : t <= 2 ? Y : G);
  }
  put(fr, 10, 7, W);
  return fr;
}

function ringFirework(): Uint8Array {
  const fr = blank();
  ring(fr, 9.5, 9.5, 9, (k) => (k % 2 ? C : W), 36);
  ring(fr, 9.5, 9.5, 5.5, (k) => (k % 2 ? M : K), 24);
  ring(fr, 9.5, 9.5, 2.2, Y, 12);
  return fr;
}

function willow(): Uint8Array {
  const fr = blank();
  const cx = 9.5, cy = 4;
  for (let k = 0; k < 14; k++) {
    const a = (k / 14) * Math.PI * 2;
    for (let t = 1; t <= 16; t++) {
      const x = cx + Math.cos(a) * Math.min(t, 7) * 1.25, y = cy + Math.sin(a) * Math.min(t, 7) * 0.7 + Math.max(0, t - 3) * 0.9;
      put(fr, x, y, t % 4 === 0 ? Y : A);
    }
  }
  put(fr, 9, 4, W);
  put(fr, 10, 4, W);
  return fr;
}

function heartFirework(): Uint8Array {
  const fr = blank();
  const cx = 9.5, cy = 8.2;
  for (let k = 0; k < 64; k++) {
    const t = (k / 64) * Math.PI * 2;
    const x = 16 * Math.sin(t) ** 3, y = 13 * Math.cos(t) - 5 * Math.cos(2 * t) - 2 * Math.cos(3 * t) - Math.cos(4 * t);
    put(fr, cx + x * 0.56, cy - y * 0.6, k % 8 === 0 ? W : R);
  }
  burstLines(fr, 9.5, 9, 2, [M, Y], 8);
  return fr;
}

/** An expanding firework shell `t` frames after bursting. */
function shell(fr: Uint8Array, cx: number, cy: number, t: number, c: number, n = 14) {
  if (t < 1 || t > 6) return;
  const r = Math.min(t, 5);
  for (let k = 0; k < n; k++) {
    const a = (k / n) * Math.PI * 2, drop = t > 4 ? (t - 4) * 0.8 : 0;
    put(fr, cx + Math.cos(a) * (r - 1), cy + Math.sin(a) * (r - 1) + drop, t > 5 ? OFF : c);
    put(fr, cx + Math.cos(a) * r, cy + Math.sin(a) * r + drop, t === 5 ? W : c);
  }
  if (t === 1) put(fr, cx, cy, W);
}

function rocketLaunch(): Uint8Array[] {
  const r = rng(11);
  const ROCKET = ['.R.', 'RRR', 'RWR', 'RRR', 'RRR', '.A.', '.A.', '.A.'];
  return anim(24, (f, fr) => {
    if (f < 12) {
      const y = 19 - Math.round((f * 17) / 11);
      sprite(fr, ROCKET, 8, y);
      for (let k = 0; k < 5; k++) put(fr, 9 + Math.round((r() - 0.5) * 2.4), y + 8 + Math.floor(r() * 4), [Y, O, W][k % 3]);
    } else if (f < 20) burstLines(fr, 9, 4, f - 10, [R, Y, C, M, G, B], 16);
    else
      for (let k = 0; k < 16; k++) {
        const a = (k / 16) * Math.PI * 2;
        put(fr, 9 + Math.cos(a) * 8, 4 + Math.sin(a) * 8 + (f - 19), [R, Y, C, M, G, B][k % 6]);
      }
  });
}

function finale(): Uint8Array[] {
  const r = rng(2027);
  const bursts = Array.from({ length: 24 }, (_, k) => ({ x: 3 + Math.floor(r() * 14), y: 2 + Math.floor(r() * 11), c: BRIGHT[Math.floor(r() * BRIGHT.length)], s: Math.floor(k * 1.7) }));
  return anim(48, (f, fr) => {
    for (const b of bursts) shell(fr, b.x, b.y, f - b.s, b.c);
    if (f >= 40) burstLines(fr, 9.5, 9.5, f - 38, [R, Y, G, C, B, M], 20);
  });
}

function skyline(): Uint8Array[] {
  const buildings = [[0, 3, 5], [3, 4, 8], [7, 2, 5], [9, 3, 9], [12, 4, 6], [16, 4, 7]];
  const bursts = [{ x: 5, y: 5, c: M, s: 0 }, { x: 14, y: 4, c: Y, s: 6 }, { x: 9, y: 3, c: C, s: 12 }, { x: 15, y: 6, c: G, s: 18 }, { x: 4, y: 3, c: R, s: 24 }];
  return anim(30, (f, fr) => {
    buildings.forEach(([x0, w, h], n) => {
      for (let y = ART_H - h; y < ART_H; y++)
        for (let x = x0; x < x0 + w; x++) {
          const win = x > x0 && x < x0 + w - 1 && (y - (ART_H - h)) % 2 === 1 && (x * 3 + y + n) % 4 !== 0;
          fr[at(x, y)] = win ? Y : n % 2 ? P : B;
        }
      if (w === 3 && h === 9) put(fr, x0 + 1, ART_H - h - 1, R);
    });
    for (const b of bursts) {
      const t = (((f - b.s) % 30) + 30) % 30;
      if (t < 4) put(fr, b.x, b.y + 8 - t * 2, W);
      else shell(fr, b.x, b.y, t - 3, b.c, 12);
    }
  });
}

function sparklerWriting(): Uint8Array[] {
  const paths: number[][][] = [
    [[0, 1], [1, 0], [2, 0], [3, 1], [3, 2], [2, 3], [1, 4], [0, 5], [0, 6], [1, 6], [2, 6], [3, 6]],
    [[2, 0], [1, 0], [0, 1], [0, 2], [0, 3], [0, 4], [0, 5], [1, 6], [2, 6], [3, 5], [3, 4], [3, 3], [3, 2], [3, 1]],
    [[0, 1], [1, 0], [2, 0], [3, 1], [3, 2], [2, 3], [1, 4], [0, 5], [0, 6], [1, 6], [2, 6], [3, 6]],
    [[0, 0], [1, 0], [2, 0], [3, 0], [3, 1], [2, 2], [2, 3], [1, 4], [1, 5], [1, 6]],
  ];
  const pts = paths.flatMap((p, n) => p.map(([x, y]) => [x + n * 5, y + 6]));
  const r = rng(7);
  const steps = Math.ceil(pts.length / 2);
  return anim(steps + 8, (f, fr) => {
    const shown = Math.min(pts.length, (f + 1) * 2);
    pts.slice(0, shown).forEach(([x, y]) => put(fr, x, y, f >= steps && f % 2 ? W : Y));
    if (f < steps) {
      const [hx, hy] = pts[shown - 1];
      for (let s = 0; s < 8; s++) {
        const a = r() * Math.PI * 2, d = 1 + r() * 2.5;
        const x = Math.round(hx + Math.cos(a) * d), y = Math.round(hy + Math.sin(a) * d);
        if (inside(x, y) && fr[at(x, y)] === OFF) fr[at(x, y)] = r() < 0.5 ? W : O;
      }
      put(fr, hx, hy, W);
      line(fr, hx + 1, hy + 1, Math.min(19, hx + 5), Math.min(19, hy + 7), A);
    } else particles(3, 12, [M, C, G, R], 1)(fr, f);
  });
}

function confettiCannon(): Uint8Array[] {
  const r = rng(31);
  const bits = Array.from({ length: 30 }, () => {
    const a = -Math.PI / 4 + (r() - 0.5) * 0.9, v = 1.1 + r() * 1.2;
    return { vx: Math.cos(a) * v, vy: Math.sin(a) * v, c: [R, Y, G, C, M, K, W][Math.floor(r() * 7)] };
  });
  return anim(24, (f, fr) => {
    for (const s of [0, 12])
      for (const [i, b] of bits.entries()) {
        const t = (((f - s) % 24) + 24) % 24;
        if ((i + s) % 2) continue;
        put(fr, 6 + b.vx * t, 13 + b.vy * t + 0.09 * t * t, b.c);
      }
    for (let i = 0; i <= 5; i++)
      for (let w = -1; w <= 1; w++) put(fr, 1 + i + w, 18 - i + w, i === 5 ? W : Math.floor(i / 2) % 2 ? Y : B);
    for (const [x, y] of [[0, 19], [1, 19], [0, 18]]) put(fr, x, y, B);
  });
}

function discoFloor(): Uint8Array[] {
  const r = rng(99);
  return anim(16, (_f, fr) => {
    const cols = [R, Y, G, C, B, M, K, O];
    const grid: number[][] = [];
    for (let j = 0; j < 5; j++) {
      grid.push([]);
      for (let i = 0; i < 5; i++) {
        let c: number;
        do c = r() < 0.15 ? OFF : cols[Math.floor(r() * cols.length)];
        while ((i > 0 && grid[j][i - 1] === c) || (j > 0 && grid[j - 1][i] === c));
        grid[j].push(c);
        for (let y = 0; y < 4; y++) for (let x = 0; x < 4; x++) fr[at(i * 4 + x, j * 4 + y)] = c;
      }
    }
  });
}

function countdown321(): Uint8Array[] {
  const frames: Uint8Array[] = [];
  for (const [d, c] of [['3', G], ['2', Y], ['1', R]] as [string, number][])
    for (let t = 0; t < 6; t++) {
      const fr = blank();
      glyph(fr, BIG[d], 8, 6, c);
      const lit = 24 - t * 4;
      for (let k = 0; k < lit; k++) {
        const a = (k / 24) * Math.PI * 2 - Math.PI / 2;
        put(fr, 9.5 + Math.cos(a) * 8.5, 9.5 + Math.sin(a) * 8.5, W);
      }
      frames.push(fr);
    }
  for (let t = 0; t < 10; t++) {
    const fr = blank();
    if (t < 4) burstLines(fr, 9.5, 9.5, 3 + t * 2, [R, Y, G, C, B, M], 16);
    else {
      text(fr, '2027', 6, t % 2 ? W : Y, BIG);
      burstLines(fr, 3, 2, 2 + (t % 2), [M, C], 8);
      burstLines(fr, 16, 17, 3 - (t % 2), [G, Y], 8);
    }
    frames.push(fr);
  }
  return frames;
}

function ballDrop(): Uint8Array[] {
  const drop = 18;
  return anim(drop + 12, (f, fr) => {
    for (let y = 0; y < 13; y++) {
      put(fr, 9, y, A);
      put(fr, 10, y, A);
    }
    const cy = 3.5 + (Math.min(f, drop) * 5.5) / drop;
    disc(fr, 9.5, cy, 3.6, (x, y) => ((Math.floor(x / 2) + Math.floor(y / 2) + f) % 3 === 0 ? W : (x + y) % 2 ? C : B));
    if (f < drop) text(fr, '2026', 14, W);
    else {
      text(fr, '2027', 14, f % 2 ? Y : R);
      particles(8, 14, [R, Y, G, C, M, W], 1)(fr, f);
    }
  });
}

export const EXTRA_NEWYEAR: CurtainExample[] = [
  { id: 'c-ny-x-hat', theme: 'newyear', name: 'Party hat', animated: false, fps: 1, frames: () => [partyHat()] },
  { id: 'c-ny-x-horn', theme: 'newyear', name: 'Party horn', animated: false, fps: 1, frames: () => [partyHorn()] },
  { id: 'c-ny-x-balloons', theme: 'newyear', name: 'Balloons', animated: false, fps: 1, frames: () => [balloons()] },
  { id: 'c-ny-x-disco', theme: 'newyear', name: 'Disco ball', animated: false, fps: 1, frames: () => [discoBall(0)] },
  { id: 'c-ny-x-bottle', theme: 'newyear', name: 'Champagne bottle', animated: false, fps: 1, frames: () => [bottle()] },
  { id: 'c-ny-x-streamers', theme: 'newyear', name: 'Party streamers', animated: false, fps: 1, frames: () => [streamers(0)] },
  { id: 'c-ny-x-moon', theme: 'newyear', name: 'Moon and stars', animated: false, fps: 1, frames: () => [moonAndStars()] },
  { id: 'c-ny-x-marquee', theme: 'newyear', name: '2027 marquee sign', animated: false, fps: 1, frames: () => [marquee(0)] },
  { id: 'c-ny-x-rainbow', theme: 'newyear', name: 'Rainbow 2027', animated: false, fps: 1, frames: () => [rainbow2027(0)] },
  { id: 'c-ny-x-gold-blue', theme: 'newyear', name: 'Gold 2027 on blue', animated: false, fps: 1, frames: () => [goldOnBlue()] },
  { id: 'c-ny-x-hny', theme: 'newyear', name: 'HNY 2027', animated: false, fps: 1, frames: () => [hny()] },
  { id: 'c-ny-x-hello', theme: 'newyear', name: 'Hello 2027', animated: false, fps: 1, frames: () => [hello2027()] },
  { id: 'c-ny-x-bunting', theme: 'newyear', name: 'Bunting and 2027', animated: false, fps: 1, frames: () => [bunting()] },
  { id: 'c-ny-x-palm', theme: 'newyear', name: 'Palm firework', animated: false, fps: 1, frames: () => [palm()] },
  { id: 'c-ny-x-ring', theme: 'newyear', name: 'Ring firework', animated: false, fps: 1, frames: () => [ringFirework()] },
  { id: 'c-ny-x-willow', theme: 'newyear', name: 'Willow firework', animated: false, fps: 1, frames: () => [willow()] },
  { id: 'c-ny-x-heart', theme: 'newyear', name: 'Heart firework', animated: false, fps: 1, frames: () => [heartFirework()] },
  { id: 'c-ny-x-top-hat', theme: 'newyear', name: 'Top hat', animated: false, fps: 1, frames: () => [topHat()] },
  { id: 'c-ny-x-mask', theme: 'newyear', name: 'Masquerade mask', animated: false, fps: 1, frames: () => [mask()] },
  { id: 'c-ny-x-hourglass', theme: 'newyear', name: 'Hourglass', animated: false, fps: 1, frames: () => [hourglass(8)] },
  { id: 'c-ny-x-jan1', theme: 'newyear', name: 'January 1st', animated: false, fps: 1, frames: () => [januaryFirst()] },
  { id: 'c-ny-x-marquee-anim', theme: 'newyear', name: 'Marquee lights 2027', animated: true, fps: 6, frames: () => [0, 1, 2].map((f) => marquee(f)) },
  { id: 'c-ny-x-blower', theme: 'newyear', name: 'Party blower', animated: true, fps: 8, frames: () => [0, 0, 2, 4, 6, 8, 10, 12, 14, 15, 15, 15, 15, 12, 9, 6, 3, 0].map((e) => blower(e)) },
  { id: 'c-ny-x-balloons-rise', theme: 'newyear', name: 'Balloons rising', animated: true, fps: 6, frames: balloonsRising },
  { id: 'c-ny-x-disco-spin', theme: 'newyear', name: 'Spinning disco ball', animated: true, fps: 6, frames: () => Array.from({ length: 18 }, (_, f) => discoBall(f)) },
  { id: 'c-ny-x-pop', theme: 'newyear', name: 'Champagne bottle popping', animated: true, fps: 8, frames: bottlePop },
  { id: 'c-ny-x-streamers-wave', theme: 'newyear', name: 'Waving streamers', animated: true, fps: 6, frames: () => Array.from({ length: 16 }, (_, f) => streamers((f / 16) * Math.PI * 2)) },
  { id: 'c-ny-x-twinkle', theme: 'newyear', name: 'Twinkling night sky', animated: true, fps: 4, frames: () => Array.from({ length: 6 }, (_, f) => moonAndStars(f + 1)) },
  { id: 'c-ny-x-shooting', theme: 'newyear', name: 'Shooting star', animated: true, fps: 8, frames: shootingStar },
  { id: 'c-ny-x-rainbow-anim', theme: 'newyear', name: 'Rainbow 2027 shimmer', animated: true, fps: 6, frames: () => Array.from({ length: 7 }, (_, f) => rainbow2027(f)) },
  { id: 'c-ny-x-rocket', theme: 'newyear', name: 'Rocket launch', animated: true, fps: 8, frames: rocketLaunch },
  { id: 'c-ny-x-finale', theme: 'newyear', name: 'Fireworks finale', animated: true, fps: 8, frames: finale },
  { id: 'c-ny-x-skyline', theme: 'newyear', name: 'City skyline fireworks', animated: true, fps: 6, frames: skyline },
  { id: 'c-ny-x-sparkler-2027', theme: 'newyear', name: 'Sparkler writing 2027', animated: true, fps: 8, frames: sparklerWriting },
  { id: 'c-ny-x-hourglass-anim', theme: 'newyear', name: 'Hourglass running out', animated: true, fps: 6, frames: () => [...Array.from({ length: 31 }, (_, k) => hourglass(k)), hourglass(30), hourglass(30)] },
  { id: 'c-ny-x-calendar', theme: 'newyear', name: 'Calendar flip to 2027', animated: true, fps: 4, frames: calendarFlip },
  { id: 'c-ny-x-cannon', theme: 'newyear', name: 'Confetti cannon', animated: true, fps: 8, frames: confettiCannon },
  { id: 'c-ny-x-floor', theme: 'newyear', name: 'Disco dance floor', animated: true, fps: 4, frames: discoFloor },
  { id: 'c-ny-x-321', theme: 'newyear', name: 'Countdown 3, 2, 1', animated: true, fps: 6, frames: countdown321 },
  { id: 'c-ny-x-ball-drop', theme: 'newyear', name: 'Ball drop', animated: true, fps: 4, frames: ballDrop },
];
