import { OFF, WHITE } from '../protocol/colour';
import { ART_H, ART_W, CurtainExample, TURKEY, rng } from './curtain';
import { art, at, blank, inside, particles, scrollText } from './curtain-more';

const R = 0, O = 12, A = 20, Y = 28, L = 45, G = 60, B = 120, P = 135, M = 150;
const W = WHITE;
const AUTUMN = [R, O, Y, A];

const set = (fr: Uint8Array, x: number, y: number, c: number) => {
  const px = Math.round(x), py = Math.round(y);
  if (inside(px, py)) fr[at(px, py)] = c;
};

function ellipse(fr: Uint8Array, cx: number, cy: number, rx: number, ry: number, c: number) {
  for (let y = 0; y < ART_H; y++)
    for (let x = 0; x < ART_W; x++) if (((x - cx) / rx) ** 2 + ((y - cy) / ry) ** 2 <= 1) fr[at(x, y)] = c;
}

function line(fr: Uint8Array, x0: number, y0: number, x1: number, y1: number, c: number) {
  const n = Math.max(Math.abs(x1 - x0), Math.abs(y1 - y0), 1) * 2;
  for (let i = 0; i <= n; i++) set(fr, x0 + ((x1 - x0) * i) / n, y0 + ((y1 - y0) * i) / n, c);
}

const mirror = (rows: string[]) => rows.map((r) => [...r].reverse().join(''));

// ---------------------------------------------------------------- pumpkins
function pumpkin(fr: Uint8Array, cx: number, cy: number, rx: number, ry: number, body: number, rib: number) {
  ellipse(fr, cx, cy, rx, ry, body);
  for (let y = Math.ceil(cy - ry + 1); y <= Math.floor(cy + ry - 1); y++) {
    const w = Math.sqrt(Math.max(0, 1 - ((y - cy) / ry) ** 2)) * rx;
    for (const k of [-0.75, -0.3, 0.3, 0.75]) set(fr, cx + k * w, y, rib);
  }
}

function plainPumpkin(): Uint8Array {
  const fr = blank();
  pumpkin(fr, 9.5, 12, 9.3, 6.6, O, A);
  for (let y = 2; y < 6; y++) for (const x of [9, 10]) fr[at(x, y)] = A;
  art(['..GG.', '.GGGG', 'GGGG.', '.G...'], 3, -7, fr);
  for (const [x, y] of [[7, 3], [6, 2], [7, 1], [8, 2]]) set(fr, x, y, L);
  return fr;
}

function pumpkinStack(): Uint8Array {
  const fr = blank();
  pumpkin(fr, 9.5, 15.5, 9, 4, O, A);
  pumpkin(fr, 9.5, 9.8, 6.4, 3, Y, O);
  pumpkin(fr, 9.5, 5, 3.8, 2.2, G, L);
  for (const x of [9, 10]) for (const y of [1, 2]) fr[at(x, y)] = A;
  return fr;
}

const HAY = [
  '....................',
  '.YYYYYYYYYYYYYYYYYY.',
  'YYAYYYRYYYYYYRYYYAYY',
  'YAYYYYRYYAYYYRYYAYYY',
  'YYYYAYRYYYYAYRYYYYAY',
  'YYAYYYRYAYYYYRYAYYYY',
  'YYYYYYRYYYYAYRYYYYAY',
  'YAYYAYRYYYYYYRYAYYYY',
  'YYYYYYRYYAYYYRYYYAYY',
  '.YYYYYYYYYYYYYYYYYY.',
];

function hayBale(): Uint8Array {
  const fr = art(HAY, 0, 5);
  pumpkin(fr, 9.5, 7.8, 5.6, 3.4, O, A);
  for (const y of [3, 4]) fr[at(10, y)] = A;
  art(['GG.', '.GG'], 3, -6, fr);
  for (const x of [0, 1, 18, 19]) fr[at(x, 19)] = G;
  return fr;
}

// ---------------------------------------------------------------- foods
const APPLE = [
  '........A.......',
  '........A.GGG...',
  '........AGGGGG..',
  '..RRRRR.A.RRRR..',
  '.RRRRRRRARRRRRR.',
  'RRWWRRRRRRRRRRRR',
  'RWWRRRRRRRRRRRRR',
  'RWRRRRRRRRRRRRRR',
  'RRRRRRRRRRRRRRRR',
  'RRRRRRRRRRRRRRRR',
  'RRRRRRRRRRRRRRRR',
  'RRRRRRRRRRRRRRRR',
  '.RRRRRRRRRRRRRR.',
  '.RRRRRRRRRRRRRR.',
  '..RRRRRRRRRRRR..',
  '...RRRRRRRRRR...',
  '....RRRR.RRRR...',
];

function latticePie(): Uint8Array {
  const fr = blank();
  const cx = 9.5, cy = 9.5;
  for (let y = 0; y < ART_H; y++)
    for (let x = 0; x < ART_W; x++) {
      const d = Math.hypot(x - cx, y - cy);
      const a = Math.atan2(y - cy, x - cx);
      if (d <= 9.4 && d > 7.6) fr[at(x, y)] = Math.floor((a / Math.PI) * 13 + 13) % 2 ? O : Y;
      else if (d <= 7.6) fr[at(x, y)] = (x + 1) % 4 === 0 || (y + 1) % 4 === 0 ? Y : R;
    }
  return fr;
}

function cranberry(): Uint8Array {
  const fr = blank();
  ellipse(fr, 9.5, 16.5, 9.6, 2.6, W);
  for (let y = 4; y <= 15; y++) for (let x = 5; x <= 14; x++) fr[at(x, y)] = R;
  for (let x = 7; x <= 12; x++) fr[at(x, 16)] = R;
  ellipse(fr, 9.5, 4, 4.9, 1.4, M);
  for (const y of [7, 10, 13]) for (let x = 5; x <= 14; x++) fr[at(x, y + (Math.abs(x - 9.5) < 3 ? 1 : 0))] = M;
  for (const [x, y] of [[2, 16], [3, 17], [16, 17], [17, 16], [15, 18], [4, 18]]) fr[at(x, y)] = R;
  return fr;
}

const ROAST = [
  '.WW..............WW.',
  '.WWO............OWW.',
  '...OO..........OO...',
  '....OAAAAAAAAAAO....',
  '...OOAAAAAAAAAAOO...',
  '..OOOAAYAAAAYAAOOO..',
  '..OOAAYAAAAAAYAAOO..',
  '..AAAAAAAAAAAAAAAA..',
  '..AAAAAAAAAAAAAAAA..',
  '...AAAAAAAAAAAAAA...',
  '.GG.AAAAAAAAAAAA.GG.',
  'GRGGWWWWWWWWWWWWGGRG',
  'WWWWWWWWWWWWWWWWWWWW',
  '.WWWWWWWWWWWWWWWWWW.',
  '...WWWWWWWWWWWWWW...',
];

const PIE_SIDE = [
  '.......YAYYAY.......',
  '....YYYYYYYYYYYY....',
  '..YYYYAYYYYYYAYYYY..',
  '.YYYYYYAYYYYAYYYYYY.',
  'OYOYOYOYOYOYOYOYOYOY',
  '.WWWWWWWWWWWWWWWWWW.',
  '..WWWWWWWWWWWWWWWW..',
];

function steamingPie(f: number): Uint8Array {
  const fr = art(PIE_SIDE, 0, 6);
  for (const [bx, ph] of [[6, 0], [10, 3], [14, 5]])
    for (let y = 1; y <= 9; y++) {
      const t = y + f + ph;
      if (t % 8 < 5) set(fr, bx + Math.round(Math.sin(t / 1.6)), y, W);
    }
  return fr;
}

/** A pumpkin pie with `eaten` of its eight slices gone. */
function pieEaten(eaten: number): Uint8Array {
  const fr = blank();
  const cx = 9.5, cy = 9.5;
  for (let y = 0; y < ART_H; y++)
    for (let x = 0; x < ART_W; x++) {
      const d = Math.hypot(x - cx, y - cy);
      if (d > 9.6) continue;
      if (d > 8.8) {
        fr[at(x, y)] = W;
        continue;
      }
      const a = (Math.atan2(y - cy, x - cx) + Math.PI * 2.5) % (Math.PI * 2);
      const slice = Math.floor((a / (Math.PI * 2)) * 8);
      if (slice < eaten) {
        if ((x * 7 + y * 3) % 23 === 0) fr[at(x, y)] = A;
        continue;
      }
      const edge = Math.abs(((a / (Math.PI * 2)) * 8) - Math.round((a / (Math.PI * 2)) * 8)) * d < 0.45;
      if (d > 7.2) fr[at(x, y)] = Math.floor((a / Math.PI) * 12) % 2 ? A : Y;
      else fr[at(x, y)] = edge && d > 1 ? A : O;
    }
  if (eaten === 0) for (const [x, y] of [[9, 9], [10, 9], [9, 10], [10, 10], [9, 8], [10, 11]]) fr[at(x, y)] = W;
  return fr;
}

// ---------------------------------------------------------------- hats, horns, barns
const PILGRIM_HAT = [
  '.....AAAAAAAAAA.....',
  '.....AAAAAAAAAA.....',
  '.....AAAAAAAAAA.....',
  '....AAAAAAAAAAAA....',
  '....AAAAAAAAAAAA....',
  '....AAAAAAAAAAAA....',
  '....WWWWYYYYWWWW....',
  '...WWWWWY..YWWWWW...',
  '...WWWWWY..YWWWWW...',
  '...WWWWWYYYYWWWWW...',
  '...AAAAAAAAAAAAAA...',
  '...AAAAAAAAAAAAAA...',
  'OOOOOOOOOOOOOOOOOOOO',
  '.OOOOOOOOOOOOOOOOOO.',
];

const CORNUCOPIA = [
  '.AA.................',
  'A..A................',
  'A..........YY..GG...',
  '.A.......YYAY.GPPP..',
  '..A....YYAAAYPPPPP..',
  '..AA..YAAYAAYPPPRRR.',
  '...AAAAYAAYAYPPRRRRR',
  '...AYAAAYAAYYLLRRRRR',
  '....AYAAAYAAYLLLRRR.',
  '.....AAYAAAYYLLLL...',
  '......AAAYAAYLLL.OO.',
  '........AAAAYYGOOOOO',
  '..........YY..OOAOOO',
  '..............OOOOOO',
  '...............OOOO.',
]

const BARN = [
  '.........WW.........',
  '.......WWRRWW.......',
  '.....WWRRRRRRWW.....',
  '....WRRRRRRRRRRW....',
  '...WRRRRWWWWRRRRW...',
  '..WRRRRRWYYWRRRRRW..',
  '..WRRRRRWYYWRRRRRW..',
  '..WRRRRRWWWWRRRRRW..',
  '..WRRRRRRRRRRRRRRW..',
  '..WRRRWWWWWWWWRRRW..',
  '..WRRRWWRRRRWWRRRW..',
  '..WRRRWRWRRWRWRRRW..',
  '..WRRRWRRWWRRWRRRW..',
  '..WRRRWRRWWRRWRRRW..',
  '..WRRRWRWRRWRWRRRW..',
  '..WRRRWWRRRRWWRRRW..',
  '..WRRRWWWWWWWWRRRW..',
  'GGWWWWWWWWWWWWWWWWGG',
  'GGGGGGGGGGGGGGGGGGGG',
];

// ---------------------------------------------------------------- plants
function sunflower(rot: number, cx = 9.5, cy = 7.5): Uint8Array {
  const fr = blank();
  for (let y = 12; y < ART_H; y++) for (const x of [9, 10]) fr[at(x, y)] = G;
  art(['GGG.......', '.GGGG.....', '..GG......'], -4, 7, fr);
  art(mirror(['GGG.......', '.GGGG.....', '..GG......']), 4, 6, fr);
  for (let y = 0; y < ART_H; y++)
    for (let x = 0; x < ART_W; x++) {
      const d = Math.hypot(x - cx, y - cy);
      if (d < 2.9) fr[at(x, y)] = (x + y) % 2 ? A : O;
      else if (d < 7.4) {
        const a = Math.atan2(y - cy, x - cx) + rot;
        const t = (((a / (Math.PI * 2)) * 12) % 1 + 1) % 1;
        const off = Math.abs(t - 0.5);
        if (off < 0.36 - (d - 2.9) * 0.03) fr[at(x, y)] = Y;
        else if (d < 5.2) fr[at(x, y)] = O;
      }
    }
  return fr;
}

const EAR = ['.Y.', 'YYY', 'YAY', 'YYY', 'YAY', 'YYY'];

function ear(fr: Uint8Array, cx: number, top: number) {
  EAR.forEach((row, y) => [...row].forEach((ch, x) => ch !== '.' && set(fr, cx - 1 + x, top + y, ch === 'Y' ? Y : A)));
}

function wheatSheaf(): Uint8Array {
  const fr = blank();
  for (const [cx, top] of [[1, 4], [5, 1], [9, 0], [13, 1], [17, 4]]) {
    line(fr, cx, top + 6, 9 + (cx - 9) * 0.25, 12, A);
    ear(fr, cx, top);
  }
  for (let k = -2; k <= 2; k++) line(fr, 9 + k * 0.5, 14, 9 + k * 1.6, 19, A);
  for (let x = 7; x <= 11; x++) for (const y of [12, 13]) fr[at(x, y)] = R;
  return fr;
}

function wheatField(f: number): Uint8Array {
  const fr = blank();
  for (const [x0, top] of [[1, 5], [5, 7], [9, 4], [13, 6], [17, 5], [3, 10], [11, 11], [15, 10], [7, 11], [19, 11]]) {
    const sway = Math.round(1.5 * Math.sin(((f + x0 / 3) / 16) * Math.PI * 2));
    line(fr, x0, 19, x0 + sway, top + 6, A);
    ear(fr, x0 + sway, top);
  }
  return fr;
}

function oakLeaf(into = blank(), dx = 0, dy = 0): Uint8Array {
  return art([
    '.......O.......',
    '......OAO......',
    '.....OOAOO.....',
    '....OOOAOOO....',
    '.....OOAOO.....',
    '...OOOOAOOOO...',
    '..OOAOOAOOAOO..',
    '...OOAOAOAOO...',
    '....OOAAAOO....',
    '..OOOOOAOOOOO..',
    '.OOAOOOAOOOAOO.',
    'OOOOAOOAOOAOOOO',
    '.OOOOAOAOAOOOO.',
    '...OOOAAAOOO...',
    '..OOOOOAOOOOO..',
    '...OOOOAOOOO...',
    '.....OOAOO.....',
    '.......A.......',
    '.......A.......',
    '......A........',
  ], dx, dy, into);
}

/** The oak leaf changing from green to red, edges first. */
function leafTurning(f: number): Uint8Array {
  const fr = oakLeaf();
  const stages = [G, L, Y, O, R];
  for (let y = 0; y < ART_H; y++)
    for (let x = 0; x < ART_W; x++) {
      if (fr[at(x, y)] !== O) continue;
      const k = Math.floor((f - (8 - Math.abs(x - 9)) * 1.2 - y * 0.3) / 4);
      fr[at(x, y)] = stages[Math.max(0, Math.min(4, k))];
    }
  return fr;
}

function pineCone(): Uint8Array {
  const fr = blank();
  const widths = [2, 4, 6, 8, 9, 10, 10, 10, 10, 9, 9, 8, 7, 6, 5, 4, 2];
  widths.forEach((w, i) => {
    const y = i + 3;
    for (let x = Math.ceil(9.5 - w / 2); x <= Math.floor(9.5 + w / 2); x++) fr[at(x, y)] = (x + y) % 4 === 0 || (x - y + 40) % 4 === 0 ? O : A;
  });
  art(['G...G.G...G', '.G..GGG..G.', '..GGGAGGG..', '.....A.....'], 0, -8, fr);
  return fr;
}

const MUSHROOM = [
  '......RRRRRRRR......',
  '....RRRWWRRRRRRR....',
  '...RRRRWWRRRRWWRR...',
  '..RRWWRRRRRRRRWWRR..',
  '..RWWWRRRRWWRRRRRR..',
  '.RRRWRRRRRWWRRRRWRR.',
  '.RRRRRRRRRRRRRRWWWR.',
  'RRRRRRRRRRRRRRRRRRRR',
  '...YYYYYYYYYYYYYY...',
  '.......WWWWWW.......',
  '.......WWWWWW.......',
  '.......WWWWWW.......',
  '.......WWWWWW.......',
  '......WWWWWWWW......',
  '.O..G.WWWWWWWW.G.Y..',
  'OOO.GGWWWWWWWWGGYYY.',
  'GGGGGGGGGGGGGGGGGGGG',
];

function wreath(): Uint8Array {
  const fr = blank();
  const r = rng(404);
  for (let y = 0; y < ART_H; y++)
    for (let x = 0; x < ART_W; x++) {
      const d = Math.hypot(x - 9.5, y - 9.5);
      if (d > 5.2 && d < 9.4) fr[at(x, y)] = [R, O, A, R, O, G][Math.floor(r() * 6)];
    }
  for (const [x, y] of [[4, 4], [15, 5], [2, 11], [17, 12], [6, 2], [13, 2]]) fr[at(x, y)] = Y;
  for (let y = 13; y < ART_H; y++) for (let x = 6; x <= 12; x++) fr[at(x, y)] = OFF;
  art(['WW...WW', 'WWW.WWW', 'WWWWWWW', 'WWW.WWW', 'WW...WW', '..W.W..', '.W...W.'], 0, 7, fr);
  return fr;
}

function leafHeart(): Uint8Array {
  const fr = blank();
  const r = rng(99);
  for (let y = 0; y < ART_H; y++)
    for (let x = 0; x < ART_W; x++) {
      const u = (x - 9.5) / 8.3, v = (10.9 - y) / 8.3;
      if ((u * u + v * v - 1) ** 3 - u * u * v ** 3 <= 0) fr[at(x, y)] = AUTUMN[Math.floor(r() * 4)];
    }
  return fr;
}

// ---------------------------------------------------------------- creatures
const SQUIRREL = [
  '...........AAAAA..',
  '..........AOOOOOA.',
  '.........AOOOOOOOA',
  '.........AOOOAAOOA',
  '..........AA..AOOA',
  '...O...........AOA',
  '..OOO..........AOA',
  '.OOOOO........AOOA',
  '.OWOOO.......AOOOA',
  'OOOOOO......AOOOA.',
  '.OOOOOO....AOOOOA.',
  '..AOOOOO..AOOOOA..',
  '.AAAOOOOOAOOOOA...',
  '.YYYOOOOOOOOOA....',
  '..YY.OOOOOOOA.....',
  '....OOOOOOOO......',
  '...OOO..OOOO......',
];

const OWL = [
  '....A..........A....',
  '....AA........AA....',
  '....AAAAAAAAAAAA....',
  '...AWWWWAAAAWWWWA...',
  '...WWYYWWAAWWYYWW...',
  '...WY..YWAAWY..YW...',
  '...WY..YWOOWY..YW...',
  '...WWYYWWAOWWYYWW...',
  '...AWWWWAAAAWWWWA...',
  '..AAAAAAAAAAAAAAAA..',
  '..AOOYOYOYOYOYOOOA..',
  '..AOOOYOYOYOYOOOOA..',
  '..AOOYOYOYOYOYOOOA..',
  '..AAOOYOYOYOYOOOAA..',
  '...AAOOOOOOOOOOAA...',
  '....AAAOOOOOOAAA....',
  'AAAAAAYAYAAYAYAAAAAA',
  '.......R..G......O..',
];

function owl(blink: boolean, f = -1): Uint8Array {
  const fr = art(OWL, 0, 1);
  if (blink)
    for (let y = 5; y <= 10; y++)
      for (const x0 of [3, 11]) for (let x = x0; x < x0 + 6; x++) fr[at(x, y)] = y === 8 && x > x0 && x < x0 + 5 ? Y : A;
  if (f >= 0) particles(8, 7, AUTUMN, 1)(fr, f);
  return fr;
}

const SCARECROW = [
  '.......AAAAAA.......',
  '.......AAAAAA.......',
  '.......RRRRRR.......',
  '....YYYYYYYYYYYY....',
  '.......YYYYYY.......',
  '.......Y.YY.Y.......',
  '.......YYOOYY.......',
  '.......YAAAAY.......',
  '........YYYY........',
  'Y.RRRRRRYRRRRRRRRR.Y',
  'YYRRRYRRYRRYRRRYRRYY',
  'Y.RRRYRRRRRYRRRYRR.Y',
  '.......BRRRRB.......',
  '.......BBBBBB.......',
  '.......BBBYBB.......',
  '.......BBBBBB.......',
  '.......BB.ABB.......',
  '.......YY.AYY.......',
  '..........A.........',
  '.GGGGGGGGGAGGGGGGGG.',
];

function scarecrow(raise: number): Uint8Array {
  const fr = art(SCARECROW.map((r, y) => (y >= 9 && y <= 11 ? r.slice(0, 13) + '.......' : r)));
  const ang = (raise * Math.PI) / 180, c = Math.cos(ang), sn = Math.sin(ang);
  for (let t = 0; t <= 4; t += 0.5) for (const o of [-0.5, 0.5]) set(fr, 13 + t * c + o * sn, 9.5 - t * sn + o * c, R);
  const hx = 13 + 5 * c, hy = 9.5 - 5 * sn;
  set(fr, hx, hy, Y);
  for (const [a, b] of [[1, -1], [1, 0], [1, 1]]) set(fr, hx + a * c + b * sn, hy - a * sn + b * c, Y);
  return fr;
}

// ---------------------------------------------------------------- turkeys
const turkeyRows = (shift: number) => TURKEY.map((row) => row.replace(/[123]/g, (k) => 'ROY'[(Number(k) - 1 + shift) % 3]));

function waddle(f: number): Uint8Array {
  const rows = turkeyRows(Math.floor(f / 3) % 3);
  rows[18] = '........Y..Y........';
  rows[19] = f % 2 ? '......YYY..Y........' : '........Y..YYY......';
  return art(rows, 20 - f, -(f % 2));
}

function gobble(f: number): Uint8Array {
  const rows = turkeyRows(0).map((r) => [...r]);
  const clear: [number, number][] = [];
  for (let y = 6; y <= 9; y++) for (let x = 8; x <= 11; x++) clear.push([x, y]);
  clear.push([9, 10], [10, 10]);
  for (const [x, y] of clear) rows[y][x] = '.';
  const fr = art(rows.map((r) => r.join('')));
  const down = [0, 1, 1, 0, 0, 0, 1, 1, 0, 0][f];
  const dx = [0, 0, 1, 0, 0, 0, -1, 0, 0, 0][f];
  art(['.AA.', 'AAAA', 'WAAW', 'AYYA', '.RR.', down ? '.R..' : '....'], dx, -1 + down, fr);
  return fr;
}

function fanTail(spread: number): Uint8Array {
  const tail = TURKEY.map((r) => r.replace(/[123]/g, 'T'));
  const fr = art(turkeyRows(0));
  tail.forEach((row, y) =>
    [...row].forEach((ch, x) => {
      if (ch !== 'T') return;
      if (Math.abs(Math.atan2(x - 9.5, 14 - y)) > spread) fr[at(x, y)] = OFF;
    }),
  );
  return fr;
}

function squirrelHop(f: number, still = false): Uint8Array {
  const fr = blank();
  for (let x = 0; x < ART_W; x++) fr[at(x, 19)] = G;
  for (const [x, c] of [[3, A], [12, A], [16, O]]) fr[at(x, 18)] = c;
  if (still) return art(SQUIRREL, 0, 1, fr);
  return art(SQUIRREL, 19 - f, 1 - Math.round(3 * Math.abs(Math.sin((f * Math.PI) / 5))), fr);
}

function geese(f: number): Uint8Array {
  const fr = blank();
  for (let x = 0; x < ART_W; x++) {
    const top = 17 + Math.round(Math.sin(x / 2.5));
    for (let y = top; y < ART_H; y++) fr[at(x, y)] = y === top ? G : (x + y) % 2 ? Y : O;
  }
  const lx = 21 - f, ly = 8;
  for (const [gx, gy] of [[0, 0], [5, -3], [5, 3], [10, -6], [10, 6]]) {
    const x = lx + gx, y = ly + gy, d = (f + gx) % 4 < 2 ? -1 : 1;
    set(fr, x - 1, y, O);
    for (let k = 0; k < 3; k++) set(fr, x + k, y, W);
    set(fr, x + 1, y + d, W);
    set(fr, x + 2, y + 2 * d, W);
  }
  return fr;
}

// ---------------------------------------------------------------- scenes
function moonRise(f: number): Uint8Array {
  const fr = blank();
  const r = rng(12);
  for (let k = 0; k < 14; k++) {
    const x = Math.floor(r() * ART_W), y = Math.floor(r() * 12), p = Math.floor(r() * 4);
    if (f > 10 + k && (f + p) % 6) fr[at(x, y)] = W;
  }
  const cy = 22 - Math.min(f, 26) * 0.55;
  ellipse(fr, 9.5, cy, 6, 6, A);
  for (const [dx, dy] of [[-2, -2], [-1, -2], [2, 1], [1, 3], [-3, 2]]) set(fr, 9.5 + dx, cy + dy, Y);
  for (let x = 0; x < ART_W; x++) {
    const top = 14 + Math.round(1.3 * Math.sin(x / 3));
    for (let y = top; y < ART_H; y++) fr[at(x, y)] = y === top ? G : (x + y) % 2 ? Y : O;
  }
  return fr;
}

function sunset(f: number): Uint8Array {
  const fr = blank();
  const sky = [Y, O, R, M, P, B];
  for (let y = 0; y < 14; y++) {
    const k = Math.floor((13 - y) / 3 + f / 6);
    if (k < sky.length) for (let x = 0; x < ART_W; x++) fr[at(x, y)] = sky[k];
  }
  if (f > 24) for (const [x, y] of [[3, 2], [15, 1], [9, 4], [17, 6], [6, 7]]) if (fr[at(x, y)] === OFF) fr[at(x, y)] = W;
  ellipse(fr, 9.5, 6 + f * 0.4, 3.6, 3.6, W);
  for (let y = 14; y < ART_H; y++)
    for (let x = 0; x < ART_W; x++) fr[at(x, y)] = Math.round((x - 9.5) / ((y - 11) * 0.9)) % 2 ? A : G;
  return fr;
}

function candles(f: number): Uint8Array {
  const fr = blank();
  const flames = [
    ['.Y.', 'YYY', 'YOY', '.A.'],
    ['..Y', '.YY', 'YOY', '.A.'],
    ['Y..', 'YY.', 'YOY', '.A.'],
    ['...', '.Y.', 'YOY', '.A.'],
  ];
  const cs: [number, number, number, number][] = [[4, 10, R, 0], [9.5, 6, W, 2], [15, 12, O, 1]];
  for (const [cx, top, c, ph] of cs) {
    const w = cx === 9.5 ? 4 : 3;
    for (let y = top; y < 18; y++) for (let x = Math.ceil(cx - w / 2); x < Math.ceil(cx - w / 2) + w; x++) fr[at(x, y)] = c;
    art(flames[[0, 1, 0, 2, 0, 3, 1, 0][(f + ph * 3) % 8]], Math.round(cx - 9.5), top - 4 - 8, fr);
  }
  for (let x = 0; x < ART_W; x++) {
    fr[at(x, 19)] = A;
    if (fr[at(x, 18)] === OFF) fr[at(x, 18)] = [G, R, G, O, G, Y][x % 6];
  }
  return fr;
}

function leavesBlowing(f: number): Uint8Array {
  const fr = blank();
  const r = rng(61);
  for (let k = 0; k < 4; k++) {
    const y = 2 + k * 4 + Math.floor(r() * 2), x0 = Math.floor(r() * 20);
    const x = (x0 + f * 2) % 20;
    for (let i = 0; i < 4; i++) set(fr, (x - i + 20) % 20, y, W);
  }
  for (let k = 0; k < 14; k++) {
    const x0 = Math.floor(r() * 20), y0 = 1 + Math.floor(r() * 16), c = AUTUMN[k % 4], sp = 1 + (k % 2);
    const x = (x0 + f * sp) % 20, y = y0 + Math.round(1.5 * Math.sin(((f + k * 3) / 10) * Math.PI * 2));
    set(fr, x, y, c);
    set(fr, (x + 19) % 20, y + ((f + k) % 2), c);
  }
  for (let x = 0; x < ART_W; x++) fr[at(x, 19)] = G;
  return fr;
}

function leafPile(f: number): Uint8Array {
  const fr = blank();
  const r = rng(3);
  const h = Array.from({ length: ART_W }, (_, x) => Math.max(1, Math.round(4 - Math.abs(x - 9.5) / 2.5)));
  const pileCol = Array.from({ length: ART_W * 12 }, () => AUTUMN[Math.floor(r() * 4)]);
  const leaves = Array.from({ length: 26 }, (_, i) => ({ start: Math.floor(i * 1.7), x: 2 + Math.floor(r() * 16), c: AUTUMN[Math.floor(r() * 4)] }));
  const landed: [number, number, number][] = [];
  const flying: [number, number, number][] = [];
  for (const l of leaves) {
    if (f < l.start) continue;
    const y = f - l.start;
    const x = l.x + (Math.floor(y / 2) % 2);
    if (y >= ART_H - h[x] - 1) {
      const lx = [x, x - 1, x + 1].filter((c) => c >= 0 && c < ART_W).reduce((b, c) => (h[c] < h[b] ? c : b));
      landed.push([lx, ART_H - h[lx] - 1, l.c]);
      h[lx]++;
    } else flying.push([x, y, l.c]);
  }
  const base = Array.from({ length: ART_W }, (_, x) => Math.max(1, Math.round(4 - Math.abs(x - 9.5) / 2.5)));
  for (let x = 0; x < ART_W; x++) for (let k = 0; k < base[x]; k++) fr[at(x, ART_H - 1 - k)] = pileCol[x * 12 + k];
  for (const [x, y, c] of landed) fr[at(x, y)] = c;
  for (const [x, y, c] of flying) fr[at(x, y)] = c;
  return fr;
}

function colourWave(f: number): Uint8Array {
  const fr = blank();
  for (let y = 0; y < ART_H; y++)
    for (let x = 0; x < ART_W; x++) {
      const d = Math.hypot(x - 9.5, y - 9.5);
      fr[at(x, y)] = AUTUMN[(((Math.floor((d - f) / 2) % 4) + 4) % 4)];
    }
  return fr;
}

const hold = (frames: Uint8Array[], n: number) => [...frames, ...Array.from({ length: n }, () => frames[frames.length - 1])];

export const EXTRA_THANKSGIVING: CurtainExample[] = [
  { id: 'c-tg-x-pilgrim-hat', theme: 'thanksgiving', name: 'Pilgrim hat', animated: false, fps: 1, frames: () => [art(PILGRIM_HAT, 0, 1)] },
  { id: 'c-tg-x-cornucopia', theme: 'thanksgiving', name: 'Horn of plenty', animated: false, fps: 1, frames: () => [art(CORNUCOPIA, 0, 1)] },
  { id: 'c-tg-x-pumpkin', theme: 'thanksgiving', name: 'Pumpkin', animated: false, fps: 1, frames: () => [plainPumpkin()] },
  { id: 'c-tg-x-pumpkin-stack', theme: 'thanksgiving', name: 'Pumpkin stack', animated: false, fps: 1, frames: () => [pumpkinStack()] },
  { id: 'c-tg-x-apple', theme: 'thanksgiving', name: 'Apple', animated: false, fps: 1, frames: () => [art(APPLE)] },
  { id: 'c-tg-x-lattice-pie', theme: 'thanksgiving', name: 'Cherry lattice pie', animated: false, fps: 1, frames: () => [latticePie()] },
  { id: 'c-tg-x-cranberry', theme: 'thanksgiving', name: 'Cranberry sauce', animated: false, fps: 1, frames: () => [cranberry()] },
  { id: 'c-tg-x-roast', theme: 'thanksgiving', name: 'Roast turkey', animated: false, fps: 1, frames: () => [art(ROAST, 0, 1)] },
  { id: 'c-tg-x-sunflower', theme: 'thanksgiving', name: 'Sunflower', animated: false, fps: 1, frames: () => [sunflower(0)] },
  { id: 'c-tg-x-wheat', theme: 'thanksgiving', name: 'Wheat sheaf', animated: false, fps: 1, frames: () => [wheatSheaf()] },
  { id: 'c-tg-x-owl', theme: 'thanksgiving', name: 'Autumn owl', animated: false, fps: 1, frames: () => [owl(false)] },
  { id: 'c-tg-x-scarecrow', theme: 'thanksgiving', name: 'Scarecrow', animated: false, fps: 1, frames: () => [art(SCARECROW)] },
  { id: 'c-tg-x-barn', theme: 'thanksgiving', name: 'Red barn', animated: false, fps: 1, frames: () => [art(BARN, 0, 1)] },
  { id: 'c-tg-x-wreath', theme: 'thanksgiving', name: 'Autumn wreath', animated: false, fps: 1, frames: () => [wreath()] },
  { id: 'c-tg-x-pinecone', theme: 'thanksgiving', name: 'Pine cone', animated: false, fps: 1, frames: () => [pineCone()] },
  { id: 'c-tg-x-mushroom', theme: 'thanksgiving', name: 'Toadstool', animated: false, fps: 1, frames: () => [art(MUSHROOM, 0, 1)] },
  { id: 'c-tg-x-oak-leaf', theme: 'thanksgiving', name: 'Oak leaf', animated: false, fps: 1, frames: () => [oakLeaf()] },
  { id: 'c-tg-x-hay', theme: 'thanksgiving', name: 'Hay bale and pumpkin', animated: false, fps: 1, frames: () => [hayBale()] },
  { id: 'c-tg-x-heart', theme: 'thanksgiving', name: 'Heart of autumn leaves', animated: false, fps: 1, frames: () => [leafHeart()] },
  { id: 'c-tg-x-squirrel', theme: 'thanksgiving', name: 'Squirrel with acorn', animated: false, fps: 1, frames: () => [squirrelHop(0, true)] },

  { id: 'c-tg-x-waddle', theme: 'thanksgiving', name: 'Turkey waddling by', animated: true, fps: 7, frames: () => Array.from({ length: 41 }, (_, f) => waddle(f)) },
  { id: 'c-tg-x-gobble', theme: 'thanksgiving', name: 'Gobbling turkey', animated: true, fps: 6, frames: () => Array.from({ length: 10 }, (_, f) => gobble(f)) },
  { id: 'c-tg-x-fan', theme: 'thanksgiving', name: 'Turkey fanning its tail', animated: true, fps: 6, frames: () => { const open = Array.from({ length: 9 }, (_, k) => fanTail(0.15 + k * 0.18)); return [...hold(open, 4), ...open.slice().reverse(), open[0]]; } },
  { id: 'c-tg-x-sunflower-turn', theme: 'thanksgiving', name: 'Turning sunflower', animated: true, fps: 8, frames: () => Array.from({ length: 12 }, (_, f) => sunflower((f / 12) * (Math.PI / 6))) },
  { id: 'c-tg-x-wheat-field', theme: 'thanksgiving', name: 'Wheat swaying in the wind', animated: true, fps: 6, frames: () => Array.from({ length: 16 }, (_, f) => wheatField(f)) },
  { id: 'c-tg-x-squirrel-hop', theme: 'thanksgiving', name: 'Squirrel hopping', animated: true, fps: 8, frames: () => Array.from({ length: 40 }, (_, f) => squirrelHop(f)) },
  { id: 'c-tg-x-scarecrow-wave', theme: 'thanksgiving', name: 'Scarecrow waving', animated: true, fps: 6, frames: () => [0, 20, 40, 55, 70, 55, 70, 55, 40, 20].map(scarecrow) },
  { id: 'c-tg-x-wind', theme: 'thanksgiving', name: 'Leaves blowing in the wind', animated: true, fps: 8, frames: () => Array.from({ length: 20 }, (_, f) => leavesBlowing(f)) },
  { id: 'c-tg-x-leaf-pile', theme: 'thanksgiving', name: 'Leaf pile growing', animated: true, fps: 6, frames: () => hold(Array.from({ length: 52 }, (_, f) => leafPile(f)), 6) },
  { id: 'c-tg-x-pie-eaten', theme: 'thanksgiving', name: 'Pie vanishing slice by slice', animated: true, fps: 3, frames: () => hold([0, 0, 1, 2, 3, 4, 5, 6, 7, 8].map(pieEaten), 2) },
  { id: 'c-tg-x-pie-steam', theme: 'thanksgiving', name: 'Steaming pie', animated: true, fps: 6, frames: () => Array.from({ length: 16 }, (_, f) => steamingPie(f)) },
  { id: 'c-tg-x-candles', theme: 'thanksgiving', name: 'Candles on the table', animated: true, fps: 6, frames: () => Array.from({ length: 8 }, (_, f) => candles(f)) },
  { id: 'c-tg-x-moonrise', theme: 'thanksgiving', name: 'Harvest moon rising', animated: true, fps: 5, frames: () => hold(Array.from({ length: 30 }, (_, f) => moonRise(f)), 8) },
  { id: 'c-tg-x-geese', theme: 'thanksgiving', name: 'Geese flying south', animated: true, fps: 6, frames: () => Array.from({ length: 34 }, (_, f) => geese(f)) },
  { id: 'c-tg-x-sunset', theme: 'thanksgiving', name: 'Sunset over the fields', animated: true, fps: 4, frames: () => hold(Array.from({ length: 30 }, (_, f) => sunset(f)), 6) },
  { id: 'c-tg-x-leaf-turning', theme: 'thanksgiving', name: 'Oak leaf changing colour', animated: true, fps: 6, frames: () => hold(Array.from({ length: 34 }, (_, f) => leafTurning(f)), 8) },
  { id: 'c-tg-x-owl-blink', theme: 'thanksgiving', name: 'Owl blinking', animated: true, fps: 5, frames: () => Array.from({ length: 20 }, (_, f) => owl(f === 8 || f === 9 || f === 16, f)) },
  { id: 'c-tg-x-colour-wave', theme: 'thanksgiving', name: 'Autumn colour ripples', animated: true, fps: 8, frames: () => Array.from({ length: 8 }, (_, f) => colourWave(f)) },
  { id: 'c-tg-x-scroll', theme: 'thanksgiving', name: '“Happy Thanksgiving” message', animated: true, fps: 10, frames: () => scrollText('Happy Thanksgiving!', [O, Y, R], (fr, f) => particles(17, 8, AUTUMN)(fr, f)) },
];
