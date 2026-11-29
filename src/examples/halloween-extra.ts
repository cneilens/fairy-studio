import { OFF, WHITE } from '../protocol/colour';
import { ART_H, ART_W, CurtainExample, PALETTE, PUMPKIN, rng } from './curtain';
import { anim, art, at, blank, inside } from './curtain-more';

const R = PALETTE.R, O = PALETTE.O, A = PALETTE.A, Y = PALETTE.Y, L = PALETTE.L, G = PALETTE.G, C = PALETTE.C, B = PALETTE.B, P = PALETTE.P, M = PALETTE.M, K = PALETTE.K;

const put = (fr: Uint8Array, x: number, y: number, c: number) => {
  x = Math.round(x);
  y = Math.round(y);
  if (inside(x, y)) fr[at(x, y)] = c;
};

function line(fr: Uint8Array, x0: number, y0: number, x1: number, y1: number, c: number) {
  const n = Math.max(1, Math.ceil(Math.hypot(x1 - x0, y1 - y0) * 2));
  for (let k = 0; k <= n; k++) put(fr, x0 + ((x1 - x0) * k) / n, y0 + ((y1 - y0) * k) / n, c);
}

function disc(fr: Uint8Array, cx: number, cy: number, r: number, c: number) {
  for (let y = 0; y < ART_H; y++) for (let x = 0; x < ART_W; x++) if (Math.hypot(x - cx, y - cy) <= r) fr[at(x, y)] = c;
}

const moon = (fr: Uint8Array, cx: number, cy: number, r: number) => disc(fr, cx, cy, r, Y);

function stars(fr: Uint8Array, pts: number[][], f = 0) {
  pts.forEach(([x, y], k) => {
    if (fr[at(x, y)] === OFF && (f + k) % 5 !== 0) fr[at(x, y)] = WHITE;
  });
}

// ---------------------------------------------------------------- black cat
const CAT = [
  '...................P',
  '..................PP',
  '.........PPPPP....P.',
  '.......PPPPPPPPP..P.',
  'P....P.PPPPPPPPPP.P.',
  'PP..PP.PPPPPPPPPPPP.',
  'PPPPPP.PPPPPPPPPPPP.',
  'PLPPLPPPPPPPPPPPPPP.',
  'PPKKPPPPPP...PPPPPP.',
  '.PPPP.PPP.....PPPP..',
  '......PPP......PPP..',
  '......PP........PP..',
  '......PP........PP..',
  '......PP........PP..',
  '......PP........PP..',
  '.....PPP.......PPP..',
];

// ---------------------------------------------------------------- haunted house
const HOUSE = [
  'P...P..........YYY..',
  '.PPP..........YYYYY.',
  '.........MM...YYYYY.',
  '....P...MMMM...YYY..',
  '....PP.MMMMMM.......',
  '....PPMMMYYMMM......',
  '.....MMMMYYMMMM.....',
  '....MMMMMMMMMMMM....',
  '...MMMMMMMMMMMMMM...',
  '..MMMMMMMMMMMMMMMM..',
  '...PPPPPPPPPPPPPP...',
  '...PPYYYPPPPYYYPP...',
  '...PPYPYPPPPYPYPP...',
  '...PPYYYPPPPYYYPP...',
  '...PPPPPPOOPPPPPP...',
  '...PYYPPOOOOPPYYP...',
  '...PYYPPOOOOPPYYP...',
  '...PPPPPOOYOPPPPP...',
  '...PPPPPOOOOPPPPP...',
  'GGLGGGLGGGGLGGGLGGLG',
];

const WINDOWS = [
  [[9, 5], [10, 5], [9, 6], [10, 6]],
  [[5, 11], [6, 11], [7, 11], [5, 12], [7, 12], [5, 13], [6, 13], [7, 13]],
  [[12, 11], [13, 11], [14, 11], [12, 12], [14, 12], [12, 13], [13, 13], [14, 13]],
  [[4, 15], [5, 15], [4, 16], [5, 16]],
  [[14, 15], [15, 15], [14, 16], [15, 16]],
];

function house(noSky = false): Uint8Array {
  const rows = noSky ? HOUSE.map((r, y) => (y < 5 ? r.replace(/Y/g, '.').replace(/^P\.\.\.P/, '.....').replace(/^\.PPP/, '....') : r)) : HOUSE;
  return art(rows);
}

function flickerHouse(f: number): Uint8Array {
  const fr = house();
  const r = rng(100 + f);
  WINDOWS.forEach((w, k) => {
    const c = k === 2 && f >= 12 && f < 15 ? WHITE : [Y, Y, A, Y, O, Y, OFF][Math.floor(r() * 7)];
    for (const [x, y] of w) fr[at(x, y)] = c;
    if (c === WHITE) for (const [x, y, v] of [[12, 12, OFF], [14, 12, OFF], [13, 12, WHITE]]) fr[at(x, y)] = v;
  });
  return fr;
}

function stormHouse(f: number): Uint8Array {
  const fr = house(true);
  const flash = f === 8 || f === 22;
  const bolt = f >= 7 && f <= 9 || f >= 21 && f <= 23;
  if (bolt) [[16, 0], [14, 3], [17, 4], [15, 8]].reduce((a, b) => (line(fr, a[0], a[1], b[0], b[1], WHITE), b));
  if (bolt) [[2, 0], [4, 2], [1, 4], [3, 7]].reduce((a, b) => (f % 14 === 8 ? line(fr, a[0], a[1], b[0], b[1], WHITE) : 0, b));
  const rr = rng(9);
  for (let k = 0; k < 14; k++) {
    const x = Math.floor(rr() * ART_W), y = (Math.floor(rr() * ART_H) + f * 2) % ART_H;
    if (fr[at(x, y)] === OFF) fr[at(x, y)] = B;
  }
  if (flash) for (let i = 0; i < fr.length; i++) if (fr[i] === OFF) fr[i] = WHITE;
  WINDOWS.forEach((w) => w.forEach(([x, y]) => (fr[at(x, y)] = flash ? OFF : f % 14 > 9 ? A : Y)));
  return fr;
}

// ---------------------------------------------------------------- cauldron
function cauldron(f = 0, bubbling = false): Uint8Array {
  const fr = blank();
  for (let y = 7; y < 16; y++) for (let x = 0; x < ART_W; x++) if (((x - 9.5) / 9.2) ** 2 + ((y - 9.5) / 6.6) ** 2 <= 1) fr[at(x, y)] = P;
  for (let x = 1; x < 19; x++) fr[at(x, 6)] = M;
  for (let x = 3; x < 17; x++) fr[at(x, 5)] = (x + f) % 3 ? G : L;
  for (let x = 5; x < 15; x++) if ((x + f) % 4 !== 1) fr[at(x, 4)] = G;
  for (const [x, y] of [[4, 9], [4, 10], [5, 8]]) fr[at(x, y)] = M;
  for (const x of [4, 5, 14, 15]) fr[at(x, 16)] = P;
  const flames = [
    ['..R...O..R...O..R..', '.ROR.RYR.ORO.RYR.OR', 'RYYORYYYRYYYRYYYOYR'],
    ['....R...R....O..R..', '..ROR..OYO.RORORYR.', '.RYYYORYYYRYYYOYYR.'],
  ];
  art(flames[bubbling ? Math.floor(f / 2) % 2 : 0], 0, 9, fr);
  if (!bubbling) {
    art(['.L.', 'L.L', '.L.'], -3, -8, fr);
    art(['.L.', 'L.L', '.L.'], 3, -7, fr);
    for (const [x, y] of [[9, 3], [11, 1], [14, 3], [5, 3]]) fr[at(x, y)] = L;
    return fr;
  }
  const bubbles = [[6, 0], [10, 3], [13, 6], [8, 9], [11, 12]];
  for (const [x, phase] of bubbles) {
    const t = (f + phase) % 15;
    if (t < 4) put(fr, x, 4, L);
    else if (t < 10) {
      const y = 4 - (t - 4);
      put(fr, x, y, L);
      if (t > 5) [[-1, 0], [1, 0], [0, -1], [0, 1]].forEach(([dx, dy]) => fr[at(x, y)] !== OFF && y + dy >= 0 && y + dy < 4 && put(fr, x + dx, y + dy, G));
    } else if (t === 10) for (const [dx, dy] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) put(fr, x + dx, -1 + dy, WHITE);
  }
  return fr;
}

// ---------------------------------------------------------------- monster faces
const FRANKENSTEIN = [
  '...PPPPPPPPPPPPPP...',
  '...PPPPPPPPPPPPPP...',
  '...PPGPPGPPGPPGPP...',
  '...GGGGGGGGGGGGGG...',
  '...GGGGGWGWGWGGGG...',
  '...GGGGRRRRRRRGGG...',
  '...GGGGGWGWGWGGGG...',
  '...GPPPPGGGGPPPPG...',
  '...GGWWGGGGGGWWGG...',
  '...GGWBGGGGGGBWGG...',
  '...GGGGGGGGGGGGGG...',
  '...GGGGGGLLGGGGGG...',
  '...GGGGGGGGGGGGGG...',
  '...GGGWGWGGWGWGGG...',
  '...GGPPPPPPPPPPGG...',
  '...GGGWGWGGWGWGGG...',
  '..W.GGGGGGGGGGGG.W..',
  '..WWWGGGGGGGGGGWWW..',
  '..W..GGGGGGGGGG..W..',
  'PPPPPPPPGGGGPPPPPPPP',
];

const VAMPIRE = [
  '.....PPPPPPPPPP.....',
  '...PPPPPPPPPPPPPP...',
  '..PPPPPPPPPPPPPPPP..',
  '..PPWWWWWPPWWWWWPP..',
  '..PWWWWWWPPWWWWWWP..',
  '..PWWWWWWWWWWWWWWP..',
  '..PWPPPPWWWWPPPPWP..',
  '..PWWRRWWWWWWRRWWP..',
  '...WWWWWWWWWWWWWW...',
  '...WWWWWWWWWWWWWW...',
  'R..WWWWWWWWWWWWWW..R',
  'RR.WWWRRRRRRRRWWW.RR',
  'RRR.WWRWRRRRWRWW.RRR',
  'RRRRWWWRRRRRRWWWRRRR',
  '.RRRRWWWWWWWWWWRRRR.',
  '..RRRRWWWWWWWWRRRR..',
  'P..RRRRWWWWWWRRRR..P',
  'PP..RRRWWWWWWRRR..PP',
  'PPP..RRWWWWWWRR..PPP',
  'PPPP..RWWWWWWR..PPPP',
];

const MUMMY = (eyes: 'open' | 'half' | 'shut') => [
  '......WWWWWWWW......',
  '....WWWWWWW.WWWW....',
  '...WWW.WWWWWWWW.W...',
  '..WWWWWWW.WWWWWWWW..',
  '..W.WWWWWWWWWWW.WW..',
  '..WWWWWW.WWWWWWW.W..',
  '..WWW.WWWWWWWW.WWW..',
  '..W..............W..',
  eyes === 'open' ? '..W..RRR....RRR..W..' : '..W..............W..',
  eyes === 'shut' ? '..W...RR....RR...W..' : '..W..RRR....RRR..W..',
  '..WW............WW..',
  '..WWWWWW.WWWWWWWWW..',
  '..WWW.WWWWWWW.WWWW..',
  '..WWWWWWWWWWWWWW.W..',
  '...W.WWWWWWWWWWWW...',
  '...WWWWWW.WWWW.WW...',
  '....WWWWWWWWWWWW....',
  '.....WWW.WWWWWW.....',
  '......WWWWWW.W......',
  '........WWWW........',
];

// ---------------------------------------------------------------- graves
const RIP = [
  '......WWWWWWWW......',
  '....WWWWWWWWWWWW....',
  '...WWWWWWWWWWWWWW...',
  '...WWWWWWWWWWWWWW...',
  '...WWWWWWWWWWWWWW...',
  '...WWPPWWPPWPPWWW...',
  '...WWPWPWPPWPWPWW...',
  '...WWPPWWPPWPPWWW...',
  '...WWPWPWPPWPWWWW...',
  '...WWPWPWPPWPWWWW...',
  '...WWWWWWWWWWWWWW...',
  '...WWWWWWWWWWWWWW...',
  '...WWWWWWWWWWPWWW...',
  '...WWWWWWWWWPWWWW...',
  '...WWWWWWWWWWPWWW...',
  '...WWWWWWWWWWWPWW...',
  '...WWWWWWWWWWWWWW...',
  '.K.WWWWWWWWWWWWWW.Y.',
  'GLGWWWWWWWWWWWWWWGLG',
  'GGGGGGGGGGGGGGGGGGGG',
];

const STONE = ['.BBBB.', 'BBBBBB', 'BBWBBB', 'BWWWBB', 'BBWBBB', 'BBBBBB', 'BBBBBB'];
const SMALL_GHOST = ['..WWWW..', '.WWWWWW.', 'WW.WW.WW', 'WW.WW.WW', 'WWWWWWWW', 'WWWWWWWW', 'WWWWWWWW', 'W.WW.WW.'];

function graveyard(f: number): Uint8Array {
  const fr = blank();
  moon(fr, 16.5, 3, 2.6);
  stars(fr, [[2, 1], [4, 6], [18, 9], [1, 9]], f);
  art(STONE, -7, 5, fr);
  art(STONE, 0, 6, fr);
  art(STONE, 7, 5, fr);
  const rise = Math.max(-4, 12 - f);
  const wob = f > 16 ? [0, 1, 1, 0, -1, -1, 0][(f - 17) % 7] : 0;
  art(SMALL_GHOST, wob, rise + (f > 16 && f % 4 > 1 ? 1 : 0), fr);
  for (let x = 0; x < ART_W; x++) {
    fr[at(x, 18)] = x % 4 === 1 ? L : G;
    fr[at(x, 19)] = G;
  }
  return fr;
}

function zombieHand(f: number): Uint8Array {
  const fr = blank();
  moon(fr, 16, 3.5, 2.8);
  stars(fr, [[10, 1], [2, 3], [6, 0], [12, 5]], f);
  art(['.WWW.', 'WWPWW', 'WPPPW', 'WWPWW', 'WWPWW', 'WWWWW'], 6, 5, fr);
  const hand = [
    '...L.L...',
    '.L.L.L...',
    '.L.L.L.L.',
    '.L.L.L.L.',
    '.LLLLLLL.',
    'LLLLLLLL.',
    'LLLLLLLL.',
    '.LLLLLL..',
    '..LLLLL..',
    '..LLLLL..',
    '.PPPPPPP.',
    '.PP.PP.P.',
    '.PPPPPPP.',
    '.PPPPPPP.',
    '.PPPPPPP.',
    '.PPPPPPP.',
  ];
  const lift = [16, 16, 15, 14, 13, 12, 11, 10, 9, 8, 7, 6, 5, 4, 4, 4, 4, 4, 4, 4][Math.min(f, 19)];
  art(hand, f >= 14 ? [-2, -3, -2, -1][f % 4] : -2, lift - 2, fr);
  for (let x = 0; x < ART_W; x++) for (let y = 16; y < ART_H; y++) fr[at(x, y)] = y === 16 ? (x % 3 ? G : L) : OFF;
  for (const [x, y] of [[5, 18], [9, 17], [12, 19], [15, 18], [2, 19], [17, 17]]) fr[at(x, y)] = A;
  if (f >= 2 && f < 8) {
    const r = rng(f);
    for (let k = 0; k < 4; k++) put(fr, 6 + r() * 6, 15 - r() * 4, A);
  }
  return fr;
}

// ---------------------------------------------------------------- treats
const CANDY_CORN = [
  '.........WW.........',
  '........WWWW........',
  '........WWWW........',
  '.......WWWWWW.......',
  '.......OOOOOO.......',
  '......OOOOOOOO......',
  '......OOOOOOOO......',
  '.....OOOOOOOOOO.....',
  '.....OOOOOOOOOO.....',
  '....OOOOOOOOOOOO....',
  '....YYYYYYYYYYYY....',
  '...YYYYYYYYYYYYYY...',
  '...YYYYYYYYYYYYYY...',
  '..YYYYYYYYYYYYYYYY..',
  '..YYYYYYYYYYYYYYYY..',
  '...YYYYYYYYYYYYYY...',
  '.....YYYYYYYYYY.....',
];

function candyRain(f: number): Uint8Array {
  const fr = blank();
  const corns = [[1, 0, 1], [6, 7, 1], [11, 3, 1], [16, 12, 1], [3, 14, 2], [8, 4, 2], [13, 9, 2], [18, 17, 1]];
  for (const [x, p, s] of corns) {
    const y = (p + f * s) % ART_H;
    for (const yy of [y, y - ART_H]) art(['.W.', 'OOO', 'YYY'], x - 9, yy - 9, fr);
  }
  return fr;
}

function sweet(): Uint8Array {
  const fr = art(
    [
      'K..................K',
      'MM................MM',
      'KMM.....XXXX.....MMK',
      'MMMM...XXXXXX...MMMM',
      'KMMMM.XXXXXXXX.MMMMK',
      'MMMMMKXXXXXXXXKMMMMM',
      'KMMMMKXXXXXXXXKMMMMK',
      'MMMMM.XXXXXXXX.MMMMM',
      'KMMM...XXXXXX...MMMK',
      'MMM.....XXXX.....MMM',
      'KM................MK',
      'M..................M',
    ],
    0, 0, blank(), { ...PALETTE, X: A },
  );
  for (let i = 0; i < fr.length; i++) if (fr[i] === A) fr[i] = ((i % ART_W) + Math.floor(i / ART_W)) % 4 < 2 ? R : WHITE;
  return fr;
}

function poison(): Uint8Array {
  return art([
    '.......AAAAAA.......',
    '.......AAAAAA.......',
    '........GGGG........',
    '........GGGG........',
    '........GGGG........',
    '......GGGGGGGG......',
    '....GGGGGGGGGGGG....',
    '...GGGGGGGGGGGGGG...',
    '..GGGGGGWWWWGGGGGG..',
    '..GGGGGWWWWWWGGGGG..',
    '..GGGGGWGWWGWGGGGG..',
    '..GGGGGWWWWWWGGGGG..',
    '..GGGGGGWGGWGGGGGG..',
    '..GGGGWGGGGGGWGGGG..',
    '..GGGGGWWGGWWGGGGG..',
    '..GGGGGGGWWGGGGGGG..',
    '..GGGGGWWGGWWGGGGG..',
    '..GGGGWGGGGGGWGGGG..',
    '...GGGGGGGGGGGGGG...',
    '....GGGGGGGGGGGG....',
  ]);
}

function potion(f: number): Uint8Array {
  const fr = blank();
  const liquid = [M, M, K, M, P][Math.floor(f / 6) % 5];
  for (let y = 0; y < ART_H; y++)
    for (let x = 0; x < ART_W; x++) {
      const d = Math.hypot(x - 9.5, y - 12.5);
      if (d <= 6.9 && d > 5.9) fr[at(x, y)] = WHITE;
      else if (d <= 5.9 && y >= 11 + ((x + f) % 4 === 0 ? -1 : 0)) fr[at(x, y)] = liquid;
    }
  for (let y = 5; y < 8; y++) for (let x = 8; x < 12; x++) fr[at(x, y)] = OFF;
  for (let y = 3; y < 7; y++) {
    fr[at(7, y)] = WHITE;
    fr[at(12, y)] = WHITE;
  }
  for (const x of [6, 7, 12, 13]) fr[at(x, 2)] = WHITE;
  for (const [x, phase] of [[8, 0], [11, 4], [9, 8], [10, 12]]) {
    const t = (f + phase) % 16;
    const y = 16 - t;
    if (y >= 0) put(fr, x + (t > 9 ? Math.round(Math.sin(t)) : 0), y, t < 5 ? WHITE : y < 2 ? C : L);
  }
  return fr;
}

// ---------------------------------------------------------------- owl
const OWL = (eyes: 'open' | 'half' | 'shut') => {
  const eye = eyes === 'open' ? ['WWYYWW', 'WYPPYW', 'WYPPYW', 'WWYYWW'] : eyes === 'half' ? ['WAAAAW', 'WAAAAW', 'WYPPYW', 'WWYYWW'] : ['WAAAAW', 'WAAAAW', 'WAAAAW', 'WWWWWW'];
  return [
    '...A............A...',
    '...AA..........AA...',
    '...AAAAAAAAAAAAAA...',
    '...AWWWWAAAAWWWWA...',
    ...eye.map((e, k) => `...${e}${['A', 'O', 'O', 'A'][k].repeat(2)}${e}...`),
    '...AWWWWAAAAWWWWA...',
    '...AAAAAAAAAAAAAA...',
    '..OAAWAAWAAWAAWAAO..',
    '..OAAAWAAWAAWAAWAO..',
    '..OOAWAAWAAWAAWAOO..',
    '...OOAAAAAAAAAAOO...',
    '....OOAAAAAAAAOO....',
    '.....AAAAAAAAAA.....',
    '......Y.Y..Y.Y......',
    'GGGGGGGGGGGGGGGGGGGG',
  ];
};

// ---------------------------------------------------------------- eyeball
function eyeball(px = 0, py = 0, lid = 0): Uint8Array {
  const fr = blank();
  disc(fr, 9.5, 9.5, 8.7, WHITE);
  const veins = [[0.4, 1], [2.2, -1], [3.6, 1], [5.3, -1]];
  for (const [a, bend] of veins) {
    const ex = 9.5 + Math.cos(a) * 8.4, ey = 9.5 + Math.sin(a) * 8.4;
    const mx = 9.5 + Math.cos(a + 0.2 * bend) * 5.6, my = 9.5 + Math.sin(a + 0.2 * bend) * 5.6;
    line(fr, ex, ey, mx, my, R);
  }
  disc(fr, 9.5 + px, 9.5 + py, 3.8, G);
  for (let y = 0; y < ART_H; y++)
    for (let x = 0; x < ART_W; x++) {
      const d = Math.hypot(x - 9.5 - px, y - 9.5 - py);
      if (d <= 3.8 && d > 2.8) fr[at(x, y)] = C;
      if (d <= 1.6) fr[at(x, y)] = OFF;
    }
  put(fr, 8 + px, 8 + py, WHITE);
  if (lid) {
    for (let y = 0; y < ART_H; y++)
      for (let x = 0; x < ART_W; x++) {
        if (fr[at(x, y)] === OFF && Math.hypot(x - 9.5, y - 9.5) > 8.7) continue;
        if (y < lid || y > 19 - lid) fr[at(x, y)] = P;
      }
    if (lid >= 10) for (let x = 1; x < 19; x++) fr[at(x, 9)] = M;
  }
  return fr;
}

// ---------------------------------------------------------------- spooky tree
const TREE = [
  '....................',
  '..P.............P...',
  '...P....P.....PP....',
  '...P...P......P...P.',
  'P...P..P..P..P...PP.',
  '.P..PP.P..P.P...P...',
  '..PP..PP..PPP..PP...',
  '....P..PP.P..PP.....',
  '.....PP.PPP.PP......',
  '.......PPPPPP.......',
  '........PPPP........',
  '........PPP.........',
  '........PPP.........',
  '........PPPP........',
  '.........PPP........',
  '.........PPP........',
  '........PPPP........',
  '.......PPPPPP.......',
  '.....PPPPPPPPPP.....',
  'GGLGGGGGGGGGGGGGLGGG',
];

function spookyTree(): Uint8Array {
  const fr = blank();
  moon(fr, 14.5, 4.5, 4.4);
  stars(fr, [[6, 0], [1, 9], [18, 13], [3, 15], [16, 16]]);
  return art(TREE, 0, 0, fr);
}

// ---------------------------------------------------------------- coffin
function coffinMask(x: number, y: number) {
  if (y < 1 || y > 18) return 0;
  const hw = y <= 5 ? 3.5 + ((y - 1) * 3) / 4 : 6.5 - ((y - 5) * 3.5) / 13;
  const d = Math.abs(x - 9.5);
  if (d > hw) return 0;
  return d > hw - 1 || y === 1 || y === 18 ? 2 : 1;
}

function coffin(open = 0, eyes: 'open' | 'shut' | 'none' = 'none'): Uint8Array {
  const fr = blank();
  for (let y = 0; y < ART_H; y++)
    for (let x = 0; x < ART_W; x++) {
      const m = coffinMask(x, y);
      if (m) fr[at(x, y)] = m === 2 ? A : R;
    }
  if (open) {
    for (const x of [8, 9, 10, 11]) for (const y of [3, 4]) fr[at(x, y)] = WHITE;
    if (eyes === 'open') for (const x of [8, 11]) fr[at(x, 7)] = Y;
    if (eyes === 'shut') for (const x of [7, 8, 11, 12]) fr[at(x, 7)] = O;
  }
  for (let y = 0; y < ART_H; y++)
    for (let x = 0; x < ART_W; x++) {
      const m = coffinMask(x - open, y);
      if (!m) continue;
      const lx = x - open;
      const cross = (lx === 9 || lx === 10) && y >= 4 && y <= 12 || (y === 6 || y === 7) && lx >= 7 && lx <= 12;
      if (inside(x, y)) fr[at(x, y)] = m === 2 ? M : cross ? Y : P;
    }
  return fr;
}

// ---------------------------------------------------------------- pumpkin patch
function pumpkin(fr: Uint8Array, cx: number, cy: number, rx: number, ry: number) {
  for (let y = 0; y < ART_H; y++)
    for (let x = 0; x < ART_W; x++) {
      if (((x - cx) / rx) ** 2 + ((y - cy) / ry) ** 2 > 1) continue;
      const rib = Math.abs(Math.abs(x - cx) - rx * 0.45) < 0.5 && Math.abs(y - cy) < ry - 1;
      fr[at(x, y)] = rib ? A : O;
    }
  put(fr, cx, cy - ry, G);
  put(fr, cx + 1, cy - ry - 1, G);
}

const PATCH = [
  '...............YY...',
  '..............YYYY..',
  '..............YYYY..',
  '...............YY...',
  '....................',
  '..........G.........',
  '.........GG.........',
  '.........GG.........',
  '......OOOOOOOO......',
  '....OOOAOOOOAOOO....',
  '...OOOAOOOOOOAOOO...',
  '...OOOAOOOOOOAOOO...',
  '...OOOAOOOOOOAOOO...',
  '...OOOAOOOOOOAOOO...',
  '....OOOAOOOOAOOO....',
  '..G...OOOOOOOO...G..',
  '.OAO.L........L.OAO.',
  'OOAOO.LL....LL.OOAOO',
  '.OAO...LLGGLL...OAO.',
  'GGGGGGGGGGGGGGGGGGGG',
];

function patch(): Uint8Array {
  const fr = art(PATCH);
  stars(fr, [[2, 1], [7, 3], [10, 0], [4, 6], [18, 8], [1, 11]]);
  art(['P...P', '.PPP.'], -6, -7, fr);
  return fr;
}

const FACES = [
  ['...Y........Y...', '..YYY......YYY..', '.YYYYY....YYYYY.', 'YYYYYYY..YYYYYYY', '.......YY.......', '......YYYY......', '................', 'YY..YY....YY..YY', 'YYYYYYYYYYYYYYYY', '.YYYYYYYYYYYYYY.', '..YY..YYYY..YY..'],
  ['................', '..YYY......YYY..', '.YYYYY....YYYYY.', '.YYYYY....YYYYY.', '..YYY......YYY..', '................', '......YYYY......', '.....YYYYYY.....', '.....YYYYYY.....', '......YYYY......', '................'],
  ['................', '.YY..........YY.', '.YYYY......YYYY.', '..YYYY....YYYY..', '...YY......YY...', '.......YY.......', '................', '.YY.YYYYYYYY.YY.', '.YYYYYYYYYYYYYY.', '..YY.Y.YY.Y.YY..', '................'],
  ['................', '...YY...........', '..YYYY....YYYY..', '.YYYYYY..Y....Y.', '................', '................', '.Y............Y.', '.YY..........YY.', '..YYYYYYYYYYYY..', '....YYYYYYYY....', '................'],
];

function carved(face: number): Uint8Array {
  const fr = art(PUMPKIN.map((r) => r.replace(/Y/g, 'O')));
  if (face >= 0) art(FACES[face], 0, 2, fr);
  return fr;
}

// ---------------------------------------------------------------- skeleton
function skeleton(pose: number): Uint8Array {
  const fr = blank();
  const sx = [0, 1, 0, -1][pose % 4];
  const cx = 10 + sx;
  art(['.WWW.', 'WWWWW', 'W.W.W', 'WWWWW', '.WWW.', '.W.W.'], sx + 1, -7, fr);
  line(fr, cx, 6, cx, 12, WHITE);
  for (const y of [7, 9, 11]) line(fr, cx - 2, y, cx + 2, y, WHITE);
  line(fr, cx - 3, 7, cx + 3, 7, WHITE);
  line(fr, cx - 2, 13, cx + 2, 13, WHITE);
  const arms = [
    [[-6, 4], [-7, 1], [6, 9], [5, 12]],
    [[-6, 8], [-8, 5], [6, 8], [8, 5]],
    [[-6, 9], [-5, 12], [6, 4], [7, 1]],
    [[-5, 5], [-7, 2], [5, 5], [7, 2]],
  ][pose % 4];
  line(fr, cx - 3, 7, cx + arms[0][0], arms[0][1], WHITE);
  line(fr, cx + arms[0][0], arms[0][1], cx + arms[1][0], arms[1][1], WHITE);
  line(fr, cx + 3, 7, cx + arms[2][0], arms[2][1], WHITE);
  line(fr, cx + arms[2][0], arms[2][1], cx + arms[3][0], arms[3][1], WHITE);
  const legs = [
    [[-2, 16], [-3, 19], [4, 15], [3, 17]],
    [[-3, 16], [-4, 19], [3, 16], [4, 19]],
    [[-4, 15], [-3, 17], [2, 16], [3, 19]],
    [[-3, 16], [-4, 19], [3, 16], [4, 19]],
  ][pose % 4];
  line(fr, cx - 2, 13, cx + legs[0][0], legs[0][1], WHITE);
  line(fr, cx + legs[0][0], legs[0][1], cx + legs[1][0], legs[1][1], WHITE);
  line(fr, cx + 2, 13, cx + legs[2][0], legs[2][1], WHITE);
  line(fr, cx + legs[2][0], legs[2][1], cx + legs[3][0], legs[3][1], WHITE);
  return fr;
}

// ---------------------------------------------------------------- spider crawling
function crawlingSpider(f: number): Uint8Array {
  const fr = blank();
  for (let x = 0; x < ART_W; x++) fr[at(x, 2)] = WHITE;
  const cx = f - 6, cy = 11;
  disc(fr, cx - 2, cy, 2.6, P);
  disc(fr, cx + 2, cy, 1.5, P);
  put(fr, cx - 2, cy - 1, R);
  put(fr, cx - 2, cy + 1, R);
  put(fr, cx - 2, cy, R);
  put(fr, cx + 3, cy - 1, R);
  put(fr, cx + 3, cy + 1, R);
  const step = f % 2;
  [-1, 0, 1, 2].forEach((lx, k) => {
    const sw = (k + step) % 2 ? 1 : -1;
    for (const side of [-1, 1]) {
      const kx = cx + lx + (k - 1.5) * 1.4, ky = cy + side * 4;
      line(fr, cx + lx, cy + side, kx, ky, P);
      line(fr, kx, ky, kx + (k - 1.5) * 1.2 + sw, cy + side * 6, P);
    }
  });
  return fr;
}

// ---------------------------------------------------------------- UFO
function ufo(f: number): Uint8Array {
  const fr = blank();
  stars(fr, [[1, 1], [17, 0], [3, 6], [18, 8], [1, 12]], f);
  const t = f % 24;
  const beam = t >= 3 && t < 21;
  if (beam)
    for (let y = 5; y < 19; y++) {
      const hw = 1.5 + (y - 5) * 0.4;
      for (let x = 0; x < ART_W; x++) if (Math.abs(x - 9.5) <= hw && (y + f) % 3 === 0) fr[at(x, y)] = L;
    }
  const lift = t < 6 ? 0 : Math.min(9, t - 6);
  if (t < 19) {
    pumpkin(fr, 9.5, 16.5 - lift, 2.6, 2);
  }
  for (let x = 0; x < ART_W; x++) fr[at(x, 19)] = G;
  art(['..CCCC..', '.CCCCCC.'], 0, -8, fr);
  art(['..WWWWWWWWWWWW..', 'WWWWWWWWWWWWWWWW', '.WWWWWWWWWWWWWW.'], 0, -6, fr);
  for (let k = 0; k < 8; k++) fr[at(3 + k * 2, 3)] = [R, Y, G, M][(k + f) % 4];
  return fr;
}

// ---------------------------------------------------------------- witch on a broomstick
const WITCH = [
  '...PP..........',
  '....PPP........',
  '.....PPP.......',
  '...PPPPPPPPP...',
  '.....PPLLL.....',
  '..PPPPPPLL.....',
  '.PPPPPPP.LL....',
  'OOOORRRRRRRRRRR',
  'OOO...PP.......',
  'O..............',
];

function witchMoon(f: number): Uint8Array {
  const fr = blank();
  moon(fr, 9.5, 9.5, 7.6);
  for (const [x, y] of [[7, 6], [8, 6], [12, 12], [6, 12], [13, 7]]) fr[at(x, y)] = A;
  stars(fr, [[1, 1], [18, 2], [2, 17], [17, 18], [0, 8], [19, 12]], f);
  art(WITCH, f - 17, Math.round(Math.sin(f / 3) * 1.5) - 1, fr);
  return fr;
}

// ---------------------------------------------------------------- moon and clouds
function cloudyMoon(): Uint8Array {
  const fr = blank();
  moon(fr, 9.5, 8.5, 7.3);
  for (const [x, y] of [[7, 5], [8, 5], [12, 9], [6, 10], [12, 4]]) fr[at(x, y)] = A;
  art(['....WWW.......', '..WWWWWWW..WW.', 'WWWWWWWWWWWWWW'], -5, 1, fr);
  art(['.....WWWW...', '.WWWWWWWWWW.', 'WWWWWWWWWWWW'], 5, 5, fr);
  stars(fr, [[1, 1], [18, 2], [2, 14], [0, 6], [19, 10]]);
  return fr;
}

// ---------------------------------------------------------------- ghost saying boo
const LETTERS: Record<string, string[]> = { B: ['XX.', 'X.X', 'XX.', 'X.X', 'XX.'], O: ['.X.', 'X.X', 'X.X', 'X.X', '.X.'], '!': ['X', 'X', 'X', '.', 'X'] };

function ghostBoo(f: number): Uint8Array {
  const fr = blank();
  const ghost = f >= 9 ? SMALL_GHOST.map((r, y) => (y === 5 ? 'WWW..WWW' : r)) : SMALL_GHOST;
  art(ghost, Math.min(0, f - 8) - 5, 4 + (f % 4 < 2 ? 0 : 1), fr);
  const col = f >= 14 && f % 2 ? WHITE : O;
  let lx = 7;
  [...'BOO!'].slice(0, Math.max(0, Math.min(4, f - 9))).forEach((ch) => {
    LETTERS[ch].forEach((row, y) => [...row].forEach((p, dx) => p === 'X' && put(fr, lx + dx, 1 + y, col)));
    lx += LETTERS[ch][0].length + 1;
  });
  if (f >= 9) for (const [bx, by] of [[9, 9], [10, 8]]) put(fr, bx, by, WHITE);
  return fr;
}

export const EXTRA_HALLOWEEN: CurtainExample[] = [
  { id: 'c-hw-x-cat', theme: 'halloween', name: 'Black cat with arched back', animated: false, fps: 1, frames: () => [art(CAT)] },
  { id: 'c-hw-x-house', theme: 'halloween', name: 'Haunted house', animated: false, fps: 1, frames: () => [house()] },
  { id: 'c-hw-x-cauldron', theme: 'halloween', name: 'Cauldron', animated: false, fps: 1, frames: () => [cauldron()] },
  { id: 'c-hw-x-frank', theme: 'halloween', name: "Frankenstein's monster", animated: false, fps: 1, frames: () => [art(FRANKENSTEIN)] },
  { id: 'c-hw-x-vampire', theme: 'halloween', name: 'Vampire', animated: false, fps: 1, frames: () => [art(VAMPIRE)] },
  { id: 'c-hw-x-mummy', theme: 'halloween', name: 'Mummy', animated: false, fps: 1, frames: () => [art(MUMMY('open'))] },
  { id: 'c-hw-x-rip', theme: 'halloween', name: 'RIP tombstone', animated: false, fps: 1, frames: () => [art(RIP)] },
  { id: 'c-hw-x-candycorn', theme: 'halloween', name: 'Candy corn', animated: false, fps: 1, frames: () => [art(CANDY_CORN)] },
  { id: 'c-hw-x-sweet', theme: 'halloween', name: 'Wrapped sweet', animated: false, fps: 1, frames: () => [sweet()] },
  { id: 'c-hw-x-owl', theme: 'halloween', name: 'Owl', animated: false, fps: 1, frames: () => [art(OWL('open'))] },
  { id: 'c-hw-x-moon', theme: 'halloween', name: 'Full moon and clouds', animated: false, fps: 1, frames: () => [cloudyMoon()] },
  { id: 'c-hw-x-eyeball', theme: 'halloween', name: 'Eyeball', animated: false, fps: 1, frames: () => [eyeball()] },
  { id: 'c-hw-x-tree', theme: 'halloween', name: 'Spooky tree', animated: false, fps: 1, frames: () => [spookyTree()] },
  { id: 'c-hw-x-coffin', theme: 'halloween', name: 'Coffin', animated: false, fps: 1, frames: () => [coffin()] },
  { id: 'c-hw-x-patch', theme: 'halloween', name: 'Pumpkin patch', animated: false, fps: 1, frames: () => [patch()] },
  { id: 'c-hw-x-poison', theme: 'halloween', name: 'Poison bottle', animated: false, fps: 1, frames: () => [poison()] },
  { id: 'c-hw-x-witch', theme: 'halloween', name: 'Witch flying across the moon', animated: true, fps: 6, frames: () => anim(36, (f, fr) => fr.set(witchMoon(f))) },
  { id: 'c-hw-x-house-anim', theme: 'halloween', name: 'Haunted house with flickering windows', animated: true, fps: 4, frames: () => Array.from({ length: 24 }, (_, f) => flickerHouse(f)) },
  { id: 'c-hw-x-storm', theme: 'halloween', name: 'Lightning over the haunted house', animated: true, fps: 6, frames: () => Array.from({ length: 28 }, (_, f) => stormHouse(f)) },
  { id: 'c-hw-x-cauldron-anim', theme: 'halloween', name: 'Bubbling cauldron', animated: true, fps: 6, frames: () => Array.from({ length: 30 }, (_, f) => cauldron(f, true)) },
  { id: 'c-hw-x-mummy-anim', theme: 'halloween', name: 'Mummy eyes blinking', animated: true, fps: 4, frames: () => (['open', 'open', 'open', 'open', 'half', 'shut', 'half', 'open', 'open', 'open', 'half', 'shut', 'shut', 'half'] as const).map((e) => art(MUMMY(e))) },
  { id: 'c-hw-x-zombie', theme: 'halloween', name: 'Zombie hand rising from the grave', animated: true, fps: 4, frames: () => Array.from({ length: 24 }, (_, f) => zombieHand(f)) },
  { id: 'c-hw-x-graveyard', theme: 'halloween', name: 'Ghost rising in the graveyard', animated: true, fps: 4, frames: () => Array.from({ length: 24 }, (_, f) => graveyard(f)) },
  { id: 'c-hw-x-candy-rain', theme: 'halloween', name: 'Candy corn rain', animated: true, fps: 6, frames: () => Array.from({ length: 20 }, (_, f) => candyRain(f)) },
  { id: 'c-hw-x-owl-anim', theme: 'halloween', name: 'Owl blinking', animated: true, fps: 4, frames: () => (['open', 'open', 'open', 'open', 'open', 'half', 'shut', 'half', 'open', 'open', 'open', 'open'] as const).map((e) => art(OWL(e))) },
  { id: 'c-hw-x-eyeball-anim', theme: 'halloween', name: 'Eyeball looking around', animated: true, fps: 3, frames: () => [[0, 0, 0], [0, 0, 0], [-3, 0, 0], [-3, 0, 0], [-2, -2, 0], [0, -3, 0], [2, -2, 0], [3, 0, 0], [3, 0, 0], [0, 0, 0], [0, 0, 5], [0, 0, 10], [0, 0, 5], [0, 0, 0], [0, 3, 0], [0, 3, 0]].map(([x, y, l]) => eyeball(x, y, l)) },
  { id: 'c-hw-x-coffin-anim', theme: 'halloween', name: 'Coffin lid opening', animated: true, fps: 5, frames: () => [[0], [0], [0], [1], [2], [4], [6], [8], [10], [11, 1], [11, 1], [11, 1], [11, 2], [11, 1], [11, 1], [11, 1], [9, 1], [6], [3], [1], [0], [0]].map(([o, e]) => coffin(o, e === 1 ? 'open' : e === 2 ? 'shut' : 'none')) },
  { id: 'c-hw-x-skeleton', theme: 'halloween', name: 'Dancing skeleton', animated: true, fps: 4, frames: () => Array.from({ length: 8 }, (_, f) => skeleton(f)) },
  { id: 'c-hw-x-carving', theme: 'halloween', name: 'Pumpkin carving faces', animated: true, fps: 3, frames: () => [0, 0, 0, 0, -1, 1, 1, 1, 1, -1, 2, 2, 2, 2, -1, 3, 3, 3, 3, -1].map(carved) },
  { id: 'c-hw-x-spider-crawl', theme: 'halloween', name: 'Spider crawling across', animated: true, fps: 5, frames: () => Array.from({ length: 32 }, (_, f) => crawlingSpider(f)) },
  { id: 'c-hw-x-potion', theme: 'halloween', name: 'Bubbling potion', animated: true, fps: 6, frames: () => Array.from({ length: 30 }, (_, f) => potion(f)) },
  { id: 'c-hw-x-ufo', theme: 'halloween', name: 'UFO beaming up a pumpkin', animated: true, fps: 5, frames: () => Array.from({ length: 24 }, (_, f) => ufo(f)) },
  { id: 'c-hw-x-ghost-boo', theme: 'halloween', name: 'Ghost saying BOO!', animated: true, fps: 4, frames: () => Array.from({ length: 24 }, (_, f) => ghostBoo(f)) },
];
