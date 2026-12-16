import { OFF, WHITE } from '../protocol/colour';
import { ART_H, ART_W, CHRISTMAS_TREE, CurtainExample, PALETTE, rng } from './curtain';
import { anim, art, at, blank, inside, particles, scrollText } from './curtain-more';

const R = 0, O = 12, A = 20, Y = 28, L = 45, G = 60, C = 90, B = 120, M = 150, K = 168;

const set = (fr: Uint8Array, x: number, y: number, c: number) => {
  x = Math.round(x);
  y = Math.round(y);
  if (inside(x, y)) fr[at(x, y)] = c;
};

/** Pixel art placed with its top-left corner at (x, y). */
function put(fr: Uint8Array, rows: string[], x: number, y: number, map: Record<string, number> = PALETTE) {
  rows.forEach((row, dy) =>
    [...row].forEach((ch, dx) => {
      if (ch !== '.') set(fr, x + dx, y + dy, map[ch]);
    }),
  );
  return fr;
}

function line(fr: Uint8Array, x0: number, y0: number, x1: number, y1: number, c: number) {
  const n = Math.max(Math.abs(x1 - x0), Math.abs(y1 - y0)) * 2 || 1;
  for (let k = 0; k <= n; k++) set(fr, x0 + ((x1 - x0) * k) / n, y0 + ((y1 - y0) * k) / n, c);
}

function stars(fr: Uint8Array, seed: number, count: number, f: number, cols = [WHITE, Y]) {
  const r = rng(seed);
  for (let k = 0; k < count; k++) {
    const x = Math.floor(r() * ART_W), y = Math.floor(r() * ART_H), phase = Math.floor(r() * 4);
    if ((f + phase) % 4 !== 0 && fr[at(x, y)] === OFF) fr[at(x, y)] = cols[k % cols.length];
  }
}

// ---------------------------------------------------------------- Santa
const SANTA_FACE = [
  '.........WW.........',
  '.........WW.........',
  '........RRRR........',
  '.......RRRRRR.......',
  '......RRRRRRRR......',
  '.....RRRRRRRRRR.....',
  '....WWWWWWWWWWWW....',
  '....WWWWWWWWWWWW....',
  '....SWWSSSSSSWWS....',
  '....SSBSSSSSSBSS....',
  '...WSSSSSRRSSSSSW...',
  '..WWWWWWWWWWWWWWWW..',
  '..WWWWWWWRRWWWWWWW..',
  '..WWWWWWWWWWWWWWWW..',
  '...WWWWWWWWWWWWWW...',
  '....WWWWWWWWWWWW....',
  '.....WWWWWWWWWW.....',
  '......WWWWWWWW......',
  '........WWWW........',
];

const SANTA_HAT = [
  '...............WWW..',
  '..............WWWWW.',
  '..............WWWWW.',
  '............RRRWWW..',
  '..........RRRRR.....',
  '.........RRRRRR.....',
  '........RRRRRRR.....',
  '.......RRRRRRRR.....',
  '......RRRRRRRRRR....',
  '.....RRRRRRRRRRR....',
  '.....RRRRRRRRRRRR...',
  '....RRRRRRRRRRRRR...',
  '....RRRRRRRRRRRRRR..',
  '..WWWWWWWWWWWWWWWWW.',
  '..WWWWWWWWWWWWWWWWW.',
  '..WWWWWWWWWWWWWWWWW.',
];

const SANTA_BODY = [
  '..........WW........',
  '.........RWW........',
  '........RRRR........',
  '.......RRRRRR.......',
  '......WWWWWWWW......',
  '......SBSSSSBS......',
  '......WSSRRSSW......',
  '......WWWWWWWW......',
  '.......WWRRWW.......',
  '.....RRRWWWWRRR.....',
  '.....RRRRWWRRRR.....',
  '.....RRRRWWRRRR.....',
  '.....RRRRWWRRRR.....',
  '.....R...YY...R.....',
  '.....RRRRWWRRRR.....',
  '.....WWWWWWWWWW.....',
  '......RRR..RRR......',
  '......RRR..RRR......',
  '.....OOOO..OOOO.....',
  '.....OOOO..OOOO.....',
];

function santaWaving(f: number, fr: Uint8Array) {
  art(SANTA_BODY, 0, 0, fr);
  for (const [x, y] of [[4, 10], [4, 11], [4, 12]]) set(fr, x, y, R);
  set(fr, 4, 13, WHITE);
  const s = [0, 1, 0, -1][f % 4];
  for (const [x, y] of [[15, 9], [15, 8], [16, 8], [16, 7], [17, 7]]) set(fr, x, y, R);
  set(fr, 16 + (s > 0 ? 1 : 0), 6, R);
  set(fr, 17 + (s < 0 ? -1 : 0), 6, R);
  for (const [x, y] of [[16, 4], [17, 4], [16, 5], [17, 5]]) set(fr, x + s, y, WHITE);
}

const MINI_SANTA = [
  '....WW...',
  '...RRW...',
  '..RRRR...',
  '.WWWWWW..',
  '.SBSSBS..',
  '.WSRRSW..',
  'WWWWWWWW.',
  'RRWWWWRR.',
  'RRRWWRRR.',
  'RRRRRRRR.',
];

function chimney(f: number, fr: Uint8Array) {
  stars(fr, 4, 14, f);
  const top = 11;
  const sink = Math.min(Math.max(f - 6, 0), 12);
  if (f < 18) put(fr, MINI_SANTA, 6, top - 9 + sink);
  for (let y = top; y < ART_H; y++) for (let x = 3; x <= 16; x++) fr[at(x, y)] = OFF;
  for (let x = 3; x <= 16; x++) {
    fr[at(x, top)] = WHITE;
    fr[at(x, top + 1)] = R;
  }
  for (let y = top + 2; y < ART_H; y++)
    for (let x = 4; x <= 15; x++) {
      const row = y - top - 2;
      fr[at(x, y)] = row % 2 === 1 || (x + (Math.floor(row / 2) % 2) * 2) % 4 === 0 ? OFF : R;
    }
  if (f >= 18) {
    for (let k = 0; k < 4; k++) {
      const age = f - 18 - k * 2;
      if (age >= 0) put(fr, ['.W.', 'WWW', '.W.'], 8 + (k % 2 ? 2 : -1) + Math.floor(age / 4), top - 3 - age);
    }
  }
}

const SLEIGH = [
  '.W..........',
  '..RRR.......',
  '..RRRR......',
  '..SSBS......',
  'R.WWWWW.....',
  'RRWWWWRR..RR',
  'RRRRRRRRRRR.',
  '.RRRRRRRRR..',
  '..Y.....Y..Y',
  'YYYYYYYYYYY.',
];

const SLEIGH_DEER = [
  '.......Y.Y.',
  '........Y..',
  '.......OOOR',
  '......OO...',
  'W.OOOOOO...',
  '.OOOOOOO...',
  '.OO....OO..',
  'O........O.',
];

/** Santa's sleigh and reindeer flying across a starry sky, leaving a trail of sparkles. */
function sleighFlight(f: number, fr: Uint8Array) {
  stars(fr, 12, 18, f, [WHITE]);
  const x = f - 25, y = 5 + Math.round(Math.sin(f / 4) * 1.5);
  for (let k = 1; k <= 4; k++) {
    const tx = x - k * 2, ty = y + 9 + Math.round(Math.sin((f - k * 2) / 4) * 1.5);
    if ((f + k) % 2 === 0) set(fr, tx, ty, k % 2 ? Y : WHITE);
  }
  put(fr, SLEIGH, x, y + 1);
  put(fr, SLEIGH_DEER, x + 13, y);
  line(fr, x + 11, y + 6, x + 19, y + 4, Y);
}

// ---------------------------------------------------------------- reindeer
const RUDOLPH = [
  'Y..Y............Y..Y',
  'Y..Y.Y........Y.Y..Y',
  '.Y.YY..........YY.Y.',
  '..YY............YY..',
  '...YY..........YY...',
  '....YY.OOOOOO.YY....',
  '.AAA.YOOOOOOOOY.AAA.',
  '..AAAOOOOOOOOOOAAA..',
  '......OOOOOOOO......',
  '......OWOOOOWO......',
  '......OOOOOOOO......',
  '.......OOOOOO.......',
  '.......OOOOOO.......',
  '.......OAAAAO.......',
  '......AAAAAAAA......',
  '......AARRRRAA......',
  '......AARRRRAA......',
  '.......AARRAA.......',
  '........AAAA........',
];

function rudolph(f: number, fr: Uint8Array) {
  art(RUDOLPH, 0, 0, fr);
  if (f % 8 === 6) {
    set(fr, 7, 9, O);
    set(fr, 12, 9, O);
  }
  const glow = f % 2 === 0;
  if (glow) {
    for (const [x, y] of [[8, 16], [11, 16], [9, 17], [10, 17]]) set(fr, x, y, R);
    set(fr, 9, 16, WHITE);
    for (const [x, y] of [[5, 15], [14, 15], [5, 18], [14, 18], [9, 19], [10, 19], [4, 16], [15, 16]]) set(fr, x, y, R);
  }
}

const REINDEER = [
  '.........Y..Y...',
  '.........YY.Y.Y.',
  '..........YYYY..',
  '...........YY...',
  '..........OAAA..',
  '..........AWAAAA',
  '..........AAAAAR',
  '.........AAA....',
  '.W......AAA.....',
  '.AAAAAAAAAA.....',
  '.AAAAAAAAAA.....',
  '..AWWWWWWAA.....',
];

const LEGS_STAND = ['..A.A....A.A....', '..A.A....A.A....', '..A.A....A.A....'];
const LEGS_FLY = ['..AA......AA....', '.AA........AA...', 'AA...........A..'];
const LEGS_TUCK = ['..AA.....AA.....', '...AA.....AA....', '................'];

const reindeer = (fr: Uint8Array, x: number, y: number, legs: string[]) => put(put(fr, REINDEER, x, y), legs, x, y + REINDEER.length);

function reindeerFlying(f: number, fr: Uint8Array) {
  stars(fr, 21, 12, f, [WHITE]);
  const x = f - 16, y = 3 + Math.round(Math.sin(f / 2) * 1.5);
  reindeer(fr, x, y, f % 2 ? LEGS_FLY : LEGS_TUCK);
}

// ---------------------------------------------------------------- elves
const ELF_FACE = [
  '...............YY...',
  '.............GGYY...',
  '...........GGGG.....',
  '.........GGGGGG.....',
  '.......GGGGGGGG.....',
  '.....GGGGGGGGGG.....',
  '....RRRRRRRRRRRR....',
  'S...RRRRRRRRRRRR...S',
  'SS..SSSSSSSSSSSS..SS',
  '.SSSSSSSSSSSSSSSSSS.',
  '...SSSBSSSSSSBSSS...',
  '...SSSSSSSSSSSSSS...',
  '...SRSSSSSSSSSSRS...',
  '...SSSSRSSSSRSSSS...',
  '....SSSSRRRRSSSS....',
  '.....SSSSSSSSSS.....',
  '......SSSSSSSS......',
  '...GRGRGRGRGRGRGR...',
  '...GGGGGGGGGGGGGG...',
];

const ELF_HEAD = [
  '...RRRRRR...',
  '.S.SSSSSS.S.',
  '..SSBSSBSS..',
  '....SRRS....',
];

const ELF_HATS = [
  ['........Y...', '.......GG...', '......GGG...', '.....GGGG...'],
  ['.........Y..', '.......GGY..', '......GGG...', '.....GGGG...'],
  ['......Y.....', '......GG....', '.....GGGG...', '....GGGGG...'],
];

const ELF_POSES = [
  [
    '..GRGRGRGR..', '.GGGGGGGGGG.', '.GRRRYYRRRG.', '.KGGGGGGGGK.',
    '...RR..RR...', '...WW..WW...', '...RR..RR...', '..GGG..GGG..',
  ],
  [
    'K.GRGRGRGR.K', '.GGGGGGGGGG.', '..RRRYYRRR..', '..GGGGGGGG..',
    '...RR..RR...', '...WW...WW..', '...RR....RR.', '..GGG....GGG',
  ],
  [
    'K.GRGRGRGR.K', '.GGGGGGGGGG.', '..RRRYYRRR..', '..GGGGGGGG..',
    '...RR..RR...', '..WW...WW...', '.RR....RR...', 'GGG....GGG..',
  ],
];

function elf(fr: Uint8Array, x: number, y: number, pose: number) {
  put(fr, ELF_HATS[pose], x, y);
  put(fr, ELF_HEAD, x, y + 4);
  put(fr, ELF_POSES[pose], x, y + 8);
}

function elfDancing(f: number, fr: Uint8Array) {
  const pose = [0, 1, 0, 2][f % 4];
  elf(fr, 4, 2 - (pose ? 1 : 0), pose);
  particles(17, 6, [WHITE])(fr, f);
}

const ELF_PRESENT = [
  '........Y...........',
  '.......GG...........',
  '......GGG...........',
  '.....GGGG...........',
  '...RRRRRR...........',
  '.S.SSSSSS.S..Y..Y...',
  '..SSBSSBSS....YY....',
  '....SRRS....MMYYMM..',
  '..GRGRGRGRGSMMYYMM..',
  '..GGGGGGGG..MMYYMM..',
  '..RRRYYRRR..YYYYYY..',
  '..GGGGGGGGGSMMYYMM..',
  '...RR..RR...MMYYMM..',
  '...WW..WW...MMYYMM..',
  '...RR..RR...........',
  '..GGG..GGG..........',
];

// ---------------------------------------------------------------- greenery
const berry = (fr: Uint8Array, x: number, y: number) => {
  for (const [dx, dy] of [[0, 0], [1, 0], [0, 1], [1, 1]]) set(fr, x + dx, y + dy, R);
  set(fr, x, y, WHITE);
};

const HOLLY_LEAF = [
  'GG........',
  'GGGG.G....',
  '.GLGGGG.G.',
  'GGGLGGGGG.',
  '.GGGLLGGGG',
  '..GGGGLGG.',
  '.GGGGGGLG.',
  '...G.GGGL.',
  '.......GL.',
];

function holly(): Uint8Array {
  const fr = blank();
  put(fr, HOLLY_LEAF, 0, 5);
  put(fr, HOLLY_LEAF.map((r) => [...r].reverse().join('')), 10, 5);
  berry(fr, 7, 13);
  berry(fr, 11, 13);
  berry(fr, 9, 15);
  return fr;
}

function wreath(): Uint8Array {
  const fr = blank();
  for (let y = 0; y < ART_H; y++)
    for (let x = 0; x < ART_W; x++) {
      const d = Math.hypot(x - 9.5, y - 9.5);
      if (d >= 5 && d <= 9) fr[at(x, y)] = (x * 7 + y * 3) % 5 === 0 ? L : G;
    }
  for (let k = 0; k < 9; k++) {
    const a = (k / 10) * Math.PI * 2 - Math.PI * 0.3;
    set(fr, 9.5 + Math.cos(a) * 7, 9.5 + Math.sin(a) * 7, k % 2 ? R : Y);
  }
  for (let y = 12; y <= 19; y++) for (let x = 5; x <= 14; x++) fr[at(x, y)] = OFF;
  put(fr, ['RR....RR', 'RRR..RRR', 'RRRYYRRR', 'RRR..RRR', 'RR.RR.RR', '..R..R..', '.R....R.'], 6, 12);
  return fr;
}

const MISTLETOE = [
  '.........RR.........',
  '.........RR.........',
  '.........RR.........',
  '......RRRRRRRR......',
  '.....RRR.RR.RRR.....',
  '......RRRRRRRR......',
  '........RLLR........',
  '.......L.LL.L.......',
  '..GGG.L..LL..L.GGG..',
  '.GGGGL...LL...LGGGG.',
  '..GGG.WW.LL.WW.GGG..',
  '......WW.LL.WW......',
  '...GGG..WWWW..GGG...',
  '..GGGGG.WWWW.GGGGG..',
  '...GGGGG....GGGGG...',
  '.....GGG....GGG.....',
];

// ---------------------------------------------------------------- treats and decorations
const GINGERBREAD = [
  '.......OOOOOO.......',
  '......OOOOOOOO......',
  '......OWOOOOWO......',
  '......OOOOOOOO......',
  '......OWOOOOWO......',
  '.......OWWWWO.......',
  '...OOOOOOOOOOOOOO...',
  '..OOOOOOOOOOOOOOOO..',
  '..WOWOOOOROOOOWOWO..',
  '...OOOOOOOOOOOOOO...',
  '.......OOOGOOO......',
  '.......OOOOOOO......',
  '.......OOOROOO......',
  '......OOOOOOOOO.....',
  '......OOOO.OOOO.....',
  '.....OOOO...OOOO....',
  '.....WOWO...OWOW....',
  '.....OOO.....OOO....',
];

const GINGERBREAD_DANCE_POSES = [
  // Neutral standing pose (arms out)
  GINGERBREAD,
  // Left arm up, right arm down, right leg kicked out
  [
    '.......OOOOOO.......',
    '......OOOOOOOO......',
    '..OO..OWOOOOWO......',
    '.OWWO.OOOOOOOO......',
    '..OOO.OWOOOOWO......',
    '...OO..OWWWWO.......',
    '....OOOOOOOOOOO.....',
    '.....OOOOOOOOOOOO...',
    '......OOOROOOOOOWO..',
    '......OOOOOOOOOOWO..',
    '......OOOGOOOO..OO..',
    '......OOOOOOOO......',
    '......OOOROOOO......',
    '.....OOOOOOOOOO.....',
    '.....OOOO..OOOOO....',
    '....OOOO....OOOOO...',
    '....WOWO.....OWOW...',
    '....OOO.......OOO...',
  ],
  // Right arm up, left arm down, left leg kicked out
  [
    '.......OOOOOO.......',
    '......OOOOOOOO......',
    '......OWOOOOWO..OO..',
    '......OOOOOOOO.OWWO.',
    '......OWOOOOWO.OOO..',
    '.......OWWWWO..OO...',
    '.....OOOOOOOOOOO....',
    '...OOOOOOOOOOOO.....',
    '..OWOOOOOOROOO......',
    '..OWOOOOOOOOOO......',
    '..OO..OOOOGOOO......',
    '......OOOOOOOO......',
    '......OOOOROOO......',
    '.....OOOOOOOOOO.....',
    '....OOOOO..OOOO.....',
    '...OOOOO....OOOO....',
    '...WOWO.....OWOW....',
    '...OOO.......OOO....',
  ],
];

function gingerbreadDancing(f: number, fr: Uint8Array) {
  const pose = [0, 1, 0, 2][f % 4];
  put(fr, GINGERBREAD_DANCE_POSES[pose], 0, pose ? 0 : 1);
}

const PUDDING = [
  '.......G.RR.G.......',
  '......GGGRRGGG......',
  '.......G.R..G.......',
  '......WWWWWWWW......',
  '....WWWWWWWWWWWW....',
  '...WWWWWWWWWWWWWW...',
  '..WWWOWWWWWOWWWWWW..',
  '..OWWOOWWOOOWWOWWO..',
  '.OOWOOOOWOOAOOOWOOO.',
  '.OOOOAOOOOOOOOOOAOO.',
  '.OOAOOOOOROOAOOOOOO.',
  '.OOOOOOOOOOOOOROOOO.',
  '..OOOROOOAOOOOOOOO..',
  '..OOOOOOOOOOOAOOOO..',
  '...OOOOOOOOOOOOOO...',
  '.CCCCCCCCCCCCCCCCCC.',
  '..CCCCCCCCCCCCCCCC..',
];

/** A golden bell; `skew` tilts the mouth sideways to make it swing. */
function bell(fr: Uint8Array, cx: number, top: number, skew: number, clapper: boolean) {
  const widths = [2, 4, 6, 6, 6, 6, 6, 8, 8];
  widths.forEach((w, k) => {
    const sx = Math.round(cx + (skew * k) / widths.length - w / 2);
    for (let x = 0; x < w; x++) set(fr, sx + x, top + k, k === widths.length - 1 ? A : Y);
  });
  set(fr, Math.round(cx - 2 + skew * 0.3), top + 2, WHITE);
  if (clapper) {
    const cxB = Math.round(cx + skew - 0.5);
    set(fr, cxB, top + widths.length, WHITE);
    set(fr, cxB + 1, top + widths.length, WHITE);
  }
}

function bells(swing: number, fr = blank()) {
  bell(fr, 5, 8, swing, true);
  bell(fr, 15, 8, swing, true);
  line(fr, 9, 5, 5, 7, R);
  line(fr, 10, 5, 14, 7, R);
  put(fr, ['RR....RR', 'RRR..RRR', 'RRRRRRRR', 'RRR..RRR', 'RR....RR'], 6, 2);
  return fr;
}

function bellsRinging(f: number, fr: Uint8Array) {
  const s = [0, 2, 3, 2, 0, -2, -3, -2][f % 8];
  bells(s, fr);
  if (Math.abs(s) === 3) {
    const side = s > 0 ? 1 : -1;
    for (const [x, y] of [[0, 12], [1, 14], [0, 16], [2, 18]]) set(fr, side > 0 ? 19 - x : x, y, (x + y) % 2 ? Y : WHITE);
  }
}

function candle(fr: Uint8Array, x: number, top: number, h: number, body: number, flicker: number) {
  for (let y = top; y < top + h; y++) for (let dx = 0; dx < 4; dx++) set(fr, x + dx, y, dx === 0 && y > top + 1 ? WHITE : body);
  const flames = [
    ['.Y..', 'YYY.', 'YWY.', 'OYO.', '.O..'],
    ['..Y.', '.YY.', 'YWY.', 'OYO.', '.O..'],
    ['Y...', 'YY..', 'YWY.', 'OYO.', '.O..'],
  ];
  put(fr, flames[flicker % 3].slice(0, 4), x, top - 5);
  set(fr, x + 1, top - 1, O);
}

function candleStill(): Uint8Array {
  const fr = blank();
  candle(fr, 8, 6, 11, R, 0);
  put(fr, [
    '..G.G...........G.G.',
    '.GGGGGG........GGGGG',
    '..GGGGGG......GGGGG.',
    '.G.GGG.GG....GG.GGG.',
    '..YYYYYYYYYYYYYYYY..',
    '....YYYYYYYYYYYY....',
  ], 0, 13);
  berry(fr, 6, 14);
  berry(fr, 12, 14);
  return fr;
}

function candlesFlicker(f: number, fr: Uint8Array) {
  const r = rng(100 + f);
  candle(fr, 2, 11, 7, B, Math.floor(r() * 3));
  candle(fr, 8, 7, 11, R, Math.floor(r() * 3));
  candle(fr, 14, 9, 9, G, Math.floor(r() * 3));
  for (let x = 0; x < ART_W; x++) set(fr, x, 18, Y);
  for (let x = 1; x < ART_W - 1; x++) set(fr, x, 19, Y);
}

const ANGEL = [
  '......YYYYYYYY......',
  '....................',
  '.......AAAAAA.......',
  '......AAAAAAAA......',
  '......ASSSSSSA......',
  '......ASBSSBSA......',
  '......ASSRRSSA......',
  '.WW...AASSSSAA...WW.',
  '.WWWW..A.SS.A..WWWW.',
  '..WWWWW.CCCC.WWWWW..',
  '..WWWWWSCCCCSWWWWW..',
  '...WWWWCCCCCCWWWW...',
  '....WWWCCYYCCWWW....',
  '.....WCCCYYCCCW.....',
  '......CCCCCCCC......',
  '.....CCCCCCCCCC.....',
  '....CCCCCCCCCCCC....',
  '...CCCCCCCCCCCCCC...',
  '..YYYYYYYYYYYYYYYY..',
];

const SNOWFLAKE = [
  '.........W..........',
  '.......C.W.C........',
  '........CWC.........',
  '..C......W......C...',
  '.C.C.....W.....C.C..',
  '...WW..C.W.C..WW....',
  '...W.W..CWC..W.W....',
  '.......W.W.W........',
  '........WWW.........',
  'WWWWWWWWWCWWWWWWWWW.',
  '........WWW.........',
  '.......W.W.W........',
  '...W.W..CWC..W.W....',
  '...WW..C.W.C..WW....',
  '.C.C.....W.....C.C..',
  '..C......W......C...',
  '........CWC.........',
  '.......C.W.C........',
  '.........W..........',
];

const PENGUIN = [
  '.......BBBBBB.......',
  '......BBBBBBBB......',
  '.....BBBWWWWBBB.....',
  '.....BBWBWWBWBB.....',
  '.....BBWWWWWWBB.....',
  '.....BBWWOOWWBB.....',
  '.....BBBWWWWBBB.....',
  '....RRRRRRRRRRRR....',
  '....RRWRRWRRWRRR....',
  '...BBBWWWWWWRRWBB...',
  '..BBBWWWWWWWRRWWBB..',
  '..BB.WWWWWWWRWWWBB..',
  '.BB..WWWWWWWWWWW.BB.',
  '.....WWWWWWWWWWW....',
  '.....BWWWWWWWWWB....',
  '......BWWWWWWWB.....',
  '.......BBBBBBB......',
  '.....OOOO..OOOO.....',
];

const NUTCRACKER = [
  '......BBBBBBBB......',
  '......BBBBBBBB......',
  '......BBBYYBBB......',
  '......BBBBBBBB......',
  '......YYYYYYYY......',
  '.......SSSSSS.......',
  '.......SBSSBS.......',
  '.......SSRRSS.......',
  '......WWWWWWWW......',
  '.......WRRRRW.......',
  '....YRRRRYRRRRY.....',
  '....RRRRRRRRRRR.....',
  '....RRRRRYRRRRR.....',
  '....SRRRRRRRRRS.....',
  '.....RRRRYRRRR......',
  '.....YYYYYYYYY......',
  '.....BBBB.BBBB......',
  '.....BBBB.BBBB......',
  '.....WWWW.WWWW......',
  '....BBBBB.BBBBB.....',
];

const POLAR_BEAR = [
  '...WW........WW.....',
  '..WKKW......WKKW....',
  '..WWWWWWWWWWWWWW....',
  '...WWWWWWWWWWWW.....',
  '...WWBWWWWWWBWW.....',
  '...WWWWWWWWWWWW.....',
  '....WWWWBBWWWW......',
  '.....WWWWBWWW.......',
  '.....RRRRRRRRR......',
  '...WWWRRWWWWWWW.....',
  '..WWWWRRWWWWWWWW....',
  '..WWWWRRWWWWWWWW....',
  '..WWWWWRWWWWWWWW....',
  '.WWWWWWWWWWWWWWWW...',
  '.WWWWWWWWWWWWWWWW...',
  '..WWWWWWWWWWWWWW....',
  '..WWW.WWWWWW.WWW....',
];

// ---------------------------------------------------------------- words
const GLYPHS: Record<string, string[]> = {
  H: ['X.X', 'X.X', 'XXX', 'X.X', 'X.X'],
  O: ['XXX', 'X.X', 'X.X', 'X.X', 'XXX'],
  J: ['..X', '..X', '..X', 'X.X', 'XXX'],
  Y: ['X.X', 'X.X', 'XXX', '.X.', '.X.'],
  N: ['X..X', 'XX.X', 'X.XX', 'X..X', 'X..X'],
};

function word(fr: Uint8Array, text: string, x: number, y: number, cols: number[], scale = 1, gap = scale) {
  [...text].forEach((ch, n) => {
    const g = GLYPHS[ch];
    g.forEach((row, gy) =>
      [...row].forEach((px, gx) => {
        if (px !== 'X') return;
        for (let sy = 0; sy < scale; sy++) for (let sx = 0; sx < scale; sx++) set(fr, x + gx * scale + sx, y + gy * scale + sy, cols[n % cols.length]);
      }),
    );
    x += g[0].length * scale + gap;
  });
}

function hoHoHo(): Uint8Array {
  const fr = blank();
  word(fr, 'HO', 1, 0, [R, R]);
  word(fr, 'HO', 6, 7, [WHITE, WHITE]);
  word(fr, 'HO', 12, 14, [G, G]);
  return fr;
}

const NOEL_LETTERS: Record<string, string[]> = {
  N: ['X..X', 'XX.X', 'XX.X', 'X.XX', 'X.XX', 'X..X', 'X..X'],
  O: ['.XX.', 'X..X', 'X..X', 'X..X', 'X..X', 'X..X', '.XX.'],
  E: ['XXXX', 'X...', 'X...', 'XXX.', 'X...', 'X...', 'XXXX'],
  L: ['X...', 'X...', 'X...', 'X...', 'X...', 'X...', 'XXXX'],
};

function noel(): Uint8Array {
  const fr = blank();
  const cols = [R, G, R, G];
  [...'NOEL'].forEach((ch, n) =>
    NOEL_LETTERS[ch].forEach((row, y) =>
      [...row].forEach((px, x) => {
        if (px === 'X') set(fr, 1 + n * 5 + x, 7 + y, cols[n]);
      }),
    ),
  );
  put(fr, ['..Y..', '.YYY.', 'YYWYY', '.YYY.', '..Y..'], 7, 0);
  for (let x = 0; x < ART_W; x++) {
    set(fr, x, 16, G);
    if (x % 3 === 1) set(fr, x, 17, [R, Y, B, M, C][((x - 1) / 3) % 5]);
  }
  return fr;
}

function joy(f: number, fr: Uint8Array) {
  const shown = Math.min(3, Math.floor(f / 4) + 1);
  const cols = [[R, G, Y], [G, Y, R], [Y, R, G]][Math.floor(f / 2) % 3];
  word(fr, 'JOY'.slice(0, shown), 0, 5, f < 12 ? [R, G, Y] : cols, 2, 1);
  if (f >= 12) stars(fr, 30 + f, 10, 0, [WHITE, Y, K]);
}

// ---------------------------------------------------------------- scenes
function starOfBethlehem(f: number, fr: Uint8Array) {
  stars(fr, 40, 16, f);
  const cx = 10, cy = 5, long = f % 2 ? 3 : 4;
  for (let k = 1; k <= long; k++) for (const [dx, dy] of [[0, -1], [-1, 0], [1, 0]]) set(fr, cx + dx * k, cy + dy * k, Y);
  for (let k = 1; k <= 2; k++) for (const [dx, dy] of [[1, 1], [1, -1], [-1, 1], [-1, -1]]) set(fr, cx + dx * k, cy + dy * k, f % 2 ? WHITE : Y);
  for (let y = cy + 1; y < 13; y++) set(fr, cx, y, (y + f) % 3 ? Y : WHITE);
  set(fr, cx, cy, WHITE);
  put(fr, ['.....AAAA.....', '...AAA..AAA...', '.AAA......AAA.', 'AA.A......A.AA', '...A......A...', '...A......A...'], 3, 14);
}

/** A string of lights draped in two swags; `colour(k)` picks bulb k's colour (or OFF). */
function swag(fr: Uint8Array, top: number, shift: number, colour: (k: number) => number) {
  for (let x = 0; x < ART_W; x++) {
    const y = top + Math.round(Math.sin((((x + shift) % 10) / 10) * Math.PI) * 2);
    set(fr, x, y, G);
    if ((x + shift) % 3 === 1) {
      const c = colour(Math.floor((x + shift) / 3));
      set(fr, x, y + 1, c);
      set(fr, x, y + 2, c);
    }
  }
}

function lightsChase(f: number, fr: Uint8Array) {
  const cols = [R, Y, G, B, M, C];
  [1, 8, 15].forEach((top, row) => swag(fr, top, row * 5, (k) => cols[(k + f + row) % cols.length]));
}

function fireplace(f: number, fr: Uint8Array) {
  for (let x = 0; x < ART_W; x++) {
    set(fr, x, 4, WHITE);
    set(fr, x, 5, WHITE);
  }
  for (let y = 6; y < ART_H; y++)
    for (let x = 1; x < 19; x++) {
      const row = y - 6;
      fr[at(x, y)] = row % 3 === 2 || (row % 3 === 0 && (x + (Math.floor(row / 3) % 2) * 2) % 4 === 0) ? A : R;
    }
  for (let y = 9; y < ART_H; y++) for (let x = 5; x <= 14; x++) fr[at(x, y)] = OFF;
  const r = rng(200 + f);
  for (let x = 6; x <= 13; x++) {
    const h = 4 + Math.floor(r() * 5) - Math.abs(x - 9.5) * 0.7;
    for (let k = 0; k < h; k++) set(fr, x, 17 - k, k < h / 3 ? Y : k < (2 * h) / 3 ? O : R);
    if (r() < 0.25) set(fr, x, 17 - Math.round(h) - 1 - Math.floor(r() * 2), Y);
  }
  for (let x = 5; x <= 14; x++) {
    set(fr, x, 18, O);
    set(fr, x, 19, x % 3 ? O : Y);
  }
  put(fr, ['WWW.', 'GGG.', 'GGG.', 'GGGG', '.GGG'], 2, 5);
  put(fr, ['.WWW', '.BBB', '.BBB', 'BBBB', 'BBB.'], 14, 5);
  for (const x of [4, 15]) put(fr, [r() < 0.5 ? 'Y.' : '.Y', 'YY', 'RW', 'RR'], x, 0);
  put(fr, ['.G.', 'GRG', '.G.'], 9, 1);
}

function snowGlobe(f: number, fr: Uint8Array) {
  const cx = 9.5, cy = 8, r = 7.6;
  for (let k = 0; k < 64; k++) {
    const a = (k / 64) * Math.PI * 2;
    set(fr, cx + Math.cos(a) * r, cy + Math.sin(a) * r, C);
  }
  set(fr, 6, 4, WHITE);
  set(fr, 5, 5, WHITE);
  put(fr, ['..Y..', '..G..', '.GGG.', '.GGG.', 'GGGGG', 'GGGGG', '..O..'], 8, 6);
  for (let x = 3; x <= 16; x++) if (Math.hypot(x - cx, 13 - cy) < r - 0.5) set(fr, x, 13, WHITE);
  const sr = rng(77);
  for (let k = 0; k < 16; k++) {
    const sx = 3 + Math.floor(sr() * 14), sy = Math.floor(sr() * 14), sp = sr() < 0.5 ? 1 : 2;
    const swirl = f < 8 ? Math.round(Math.sin((f + k) / 2) * 2) : 0;
    const x = sx + swirl, y = 1 + ((sy + f * sp) % 13);
    if (Math.hypot(x - cx, y - cy) < r - 0.8 && fr[at(Math.round(x), y)] === OFF) set(fr, x, y, WHITE);
  }
  put(fr, ['...RRRRRRRRRRRR...', '..RRRRRRRRRRRRRR..', '..RYYYYYYYYYYYYR..', '.RRRRRRRRRRRRRRRR.'], 1, 16);
}

/** The big snowflake with waves of colour rippling out from its centre. */
function sparklingSnowflake(f: number, fr: Uint8Array) {
  art(SNOWFLAKE, 0, 0, fr);
  for (let y = 0; y < ART_H; y++)
    for (let x = 0; x < ART_W; x++) {
      if (fr[at(x, y)] === OFF) continue;
      const d = Math.round(Math.max(Math.abs(x - 9), Math.abs(y - 9)) / 2);
      fr[at(x, y)] = [WHITE, C, B, C][(((d - f) % 4) + 4) % 4];
    }
}

const BOXES: { rows: string[]; x: number; y: number }[] = [
  { rows: ['RRRYRRRR', 'RRRYRRRR', 'YYYYYYYY', 'RRRYRRRR', 'RRRYRRRR'], x: 1, y: 15 },
  { rows: ['BBBBWBBBB', 'BBBBWBBBB', 'WWWWWWWWW', 'BBBBWBBBB', 'BBBBWBBBB', 'BBBBWBBBB', 'BBBBWBBBB'], x: 10, y: 13 },
  { rows: ['GGRGG', 'RRRRR', 'GGRGG', 'GGRGG'], x: 3, y: 11 },
  { rows: ['MMMYMMM', 'YYYYYYY', 'MMMYMMM', 'MMMYMMM'], x: 11, y: 9 },
  { rows: ['YYRYY', 'RRRRR', 'YYRYY'], x: 5, y: 8 },
  { rows: ['.R.R.', '..R..', 'CCRCC', 'RRRRR', 'CCRCC', 'CCRCC'], x: 8, y: 2 },
];

function presentsPiling(f: number, fr: Uint8Array) {
  const per = 6;
  BOXES.forEach((b, k) => {
    const start = k * per;
    if (f < start) return;
    const drop = Math.max(0, per - 1 - (f - start));
    put(fr, b.rows, b.x, b.y - drop * 3);
  });
  if (f >= BOXES.length * per) stars(fr, f, 8, 0, [WHITE, Y]);
}

function giftUnwrap(f: number, fr: Uint8Array) {
  const box = ['BBBBBYYBBBBB', 'BBBBBYYBBBBB', 'BBBBBYYBBBBB', 'BBBBBYYBBBBB', 'BBBBBYYBBBBB', 'BBBBBYYBBBBB', 'BBBBBYYBBBBB'];
  const lid = ['....YY..YY....', '.....YYYY.....', 'BBBBBBYYBBBBBB', 'BBBBBBYYBBBBBB'];
  put(fr, box, 4, 12);
  const lift = f < 6 ? 0 : Math.min(f - 6, 6);
  const shake = f < 6 ? [0, 1, 0, -1][f % 4] : 0;
  if (f >= 9) {
    const len = Math.min(f - 8, 9);
    const cols = [Y, M, C, G, R, WHITE];
    for (let k = 0; k < 7; k++) {
      const a = Math.PI * (1.1 + (k * 0.8) / 6);
      for (let d = 1; d <= len; d++) set(fr, 9.5 + Math.cos(a) * d, 11 + Math.sin(a) * d, d === len ? WHITE : cols[(k + f) % cols.length]);
    }
  }
  put(fr, lid, 3 + shake + lift, 8 - lift * 2);
}

function treeDecorating(f: number, fr: Uint8Array) {
  const plain = CHRISTMAS_TREE.map((row, y) => (y < 3 ? row.replace(/Y/g, '.') : row.replace(/[RBYW]/g, 'G')));
  art(plain, 0, 0, fr);
  const spots: [number, string][] = [];
  CHRISTMAS_TREE.forEach((row, y) => {
    if (y >= 3) [...row].forEach((ch, x) => /[RBYW]/.test(ch) && spots.push([at(x, y), ch]));
  });
  spots.sort((a, b) => b[0] - a[0]);
  const placed = Math.min(spots.length, Math.floor(f / 2));
  spots.slice(0, placed).forEach(([i, ch]) => (fr[i] = PALETTE[ch]));
  if (placed === spots.length) {
    CHRISTMAS_TREE.slice(0, 3).forEach((row, y) => [...row].forEach((ch, x) => ch === 'Y' && set(fr, x, y, (x + y + f) % 3 ? Y : WHITE)));
    if ((f >> 1) % 2) spots.forEach(([i], k) => (fr[i] = [R, B, Y, WHITE, M][(k + f) % 5]));
  }
}

export const EXTRA_CHRISTMAS: CurtainExample[] = [
  { id: 'c-xmas-x-santa-face', theme: 'christmas', name: 'Santa', animated: false, fps: 1, frames: () => [art(SANTA_FACE, 0, 0)] },
  { id: 'c-xmas-x-santa-hat', theme: 'christmas', name: "Santa's hat", animated: false, fps: 1, frames: () => [art(SANTA_HAT, 0, 0)] },
  { id: 'c-xmas-x-rudolph', theme: 'christmas', name: 'Rudolph', animated: false, fps: 1, frames: () => [art(RUDOLPH, 0, 0)] },
  { id: 'c-xmas-x-reindeer', theme: 'christmas', name: 'Reindeer', animated: false, fps: 1, frames: () => [reindeer(blank(), 2, 3, LEGS_STAND)] },
  { id: 'c-xmas-x-elf-face', theme: 'christmas', name: 'Elf', animated: false, fps: 1, frames: () => [art(ELF_FACE, 0, 0)] },
  { id: 'c-xmas-x-elf-present', theme: 'christmas', name: 'Elf with a present', animated: false, fps: 1, frames: () => [art(ELF_PRESENT, 0, 1)] },
  { id: 'c-xmas-x-holly', theme: 'christmas', name: 'Holly', animated: false, fps: 1, frames: () => [holly()] },
  { id: 'c-xmas-x-wreath', theme: 'christmas', name: 'Wreath', animated: false, fps: 1, frames: () => [wreath()] },
  { id: 'c-xmas-x-mistletoe', theme: 'christmas', name: 'Mistletoe', animated: false, fps: 1, frames: () => [art(MISTLETOE, 0, 0)] },
  { id: 'c-xmas-x-gingerbread', theme: 'christmas', name: 'Gingerbread man', animated: false, fps: 1, frames: () => [art(GINGERBREAD, 0, 0)] },
  { id: 'c-xmas-x-pudding', theme: 'christmas', name: 'Christmas pudding', animated: false, fps: 1, frames: () => [art(PUDDING, 0, 0)] },
  { id: 'c-xmas-x-bells', theme: 'christmas', name: 'Christmas bells', animated: false, fps: 1, frames: () => [bells(0)] },
  { id: 'c-xmas-x-candle', theme: 'christmas', name: 'Candle and holly', animated: false, fps: 1, frames: () => [candleStill()] },
  { id: 'c-xmas-x-angel', theme: 'christmas', name: 'Angel', animated: false, fps: 1, frames: () => [art(ANGEL, 0, 0)] },
  { id: 'c-xmas-x-snowflake', theme: 'christmas', name: 'Snowflake', animated: false, fps: 1, frames: () => [art(SNOWFLAKE, 0, 0)] },
  { id: 'c-xmas-x-penguin', theme: 'christmas', name: 'Penguin in a scarf', animated: false, fps: 1, frames: () => [art(PENGUIN, 0, 0)] },
  { id: 'c-xmas-x-nutcracker', theme: 'christmas', name: 'Nutcracker soldier', animated: false, fps: 1, frames: () => [art(NUTCRACKER, 0, 0)] },
  { id: 'c-xmas-x-polar-bear', theme: 'christmas', name: 'Polar bear', animated: false, fps: 1, frames: () => [art(POLAR_BEAR, 1, 0)] },
  { id: 'c-xmas-x-hohoho', theme: 'christmas', name: '“Ho ho ho”', animated: false, fps: 1, frames: () => [hoHoHo()] },
  { id: 'c-xmas-x-noel', theme: 'christmas', name: '“Noel”', animated: false, fps: 1, frames: () => [noel()] },

  { id: 'c-xmas-x-santa-wave', theme: 'christmas', name: 'Santa waving', animated: true, fps: 4, frames: () => anim(8, santaWaving) },
  { id: 'c-xmas-x-sleigh', theme: 'christmas', name: "Santa's sleigh flying across the sky", animated: true, fps: 8, frames: () => anim(46, sleighFlight) },
  { id: 'c-xmas-x-chimney', theme: 'christmas', name: 'Santa down the chimney', animated: true, fps: 5, frames: () => anim(28, chimney) },
  { id: 'c-xmas-x-rudolph-nose', theme: 'christmas', name: "Rudolph's glowing nose", animated: true, fps: 3, frames: () => anim(16, rudolph) },
  { id: 'c-xmas-x-reindeer-fly', theme: 'christmas', name: 'Flying reindeer', animated: true, fps: 6, frames: () => anim(36, reindeerFlying) },
  { id: 'c-xmas-x-elf-dance', theme: 'christmas', name: 'Dancing elf', animated: true, fps: 4, frames: () => anim(4, elfDancing) },
  { id: 'c-xmas-x-gingerbread-dance', theme: 'christmas', name: 'Dancing gingerbread man', animated: true, fps: 4, frames: () => anim(4, gingerbreadDancing) },
  { id: 'c-xmas-x-bells-ring', theme: 'christmas', name: 'Bells ringing', animated: true, fps: 6, frames: () => anim(16, bellsRinging) },
  { id: 'c-xmas-x-star', theme: 'christmas', name: 'Star over Bethlehem', animated: true, fps: 3, frames: () => anim(12, starOfBethlehem) },
  { id: 'c-xmas-x-lights', theme: 'christmas', name: 'Chasing Christmas lights', animated: true, fps: 5, frames: () => anim(12, lightsChase) },
  { id: 'c-xmas-x-fireplace', theme: 'christmas', name: 'Crackling fireplace', animated: true, fps: 6, frames: () => anim(16, fireplace) },
  { id: 'c-xmas-x-snow-globe', theme: 'christmas', name: 'Snow globe', animated: true, fps: 5, frames: () => anim(26, snowGlobe) },
  { id: 'c-xmas-x-snowflake-sparkle', theme: 'christmas', name: 'Sparkling snowflake', animated: true, fps: 6, frames: () => anim(8, sparklingSnowflake) },
  { id: 'c-xmas-x-presents', theme: 'christmas', name: 'Presents piling up', animated: true, fps: 6, frames: () => anim(48, presentsPiling) },
  { id: 'c-xmas-x-unwrap', theme: 'christmas', name: 'Unwrapping a gift', animated: true, fps: 5, frames: () => anim(24, giftUnwrap) },
  { id: 'c-xmas-x-decorate', theme: 'christmas', name: 'Decorating the tree', animated: true, fps: 5, frames: () => anim(40, treeDecorating) },
  { id: 'c-xmas-x-candles', theme: 'christmas', name: 'Flickering candles', animated: true, fps: 6, frames: () => anim(12, candlesFlicker) },
  { id: 'c-xmas-x-joy', theme: 'christmas', name: '“Joy”', animated: true, fps: 4, frames: () => anim(24, joy) },
  { id: 'c-xmas-x-hohoho-scroll', theme: 'christmas', name: '“Ho ho ho!” message', animated: true, fps: 10, frames: () => scrollText('Ho ho ho!', [R, WHITE, G], (fr, f) => particles(3, 10, [WHITE])(fr, f)) },
];
