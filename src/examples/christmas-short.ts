import { OFF, WHITE } from '../protocol/colour';
import { ART_H, ART_W, CurtainExample, PALETTE } from './curtain';
import { anim, at, inside } from './curtain-more';

const R = 0, O = 12, Y = 28, G = 60, C = 90, B = 120, S = 24;

const set = (fr: Uint8Array, x: number, y: number, c: number) => {
  if (inside(x, y)) fr[at(x, y)] = c;
};

function put(fr: Uint8Array, rows: string[], x: number, y: number) {
  rows.forEach((row, dy) => {
    for (let dx = 0; dx < row.length; dx++) {
      const ch = row[dx];
      if (ch !== '.') set(fr, x + dx, y + dy, PALETTE[ch]);
    }
  });
}

function fillRect(fr: Uint8Array, x: number, y: number, w: number, h: number, c: number) {
  for (let dy = 0; dy < h; dy++) for (let dx = 0; dx < w; dx++) set(fr, x + dx, y + dy, c);
}

/** Alternates a red/green/gold marquee border around the 20×20 curtain. */
function border(fr: Uint8Array, f: number, cols = [R, G, Y, WHITE]) {
  for (let i = 0; i < ART_W; i++) {
    set(fr, i, 0, cols[(i + f) % cols.length]);
    set(fr, i, ART_H - 1, cols[(i + f + 2) % cols.length]);
  }
  for (let j = 1; j < ART_H - 1; j++) {
    set(fr, 0, j, cols[(j + f + 1) % cols.length]);
    set(fr, ART_W - 1, j, cols[(j + f + 3) % cols.length]);
  }
}

function twinkle(fr: Uint8Array, pts: [number, number][], f: number, cols = [WHITE, Y]) {
  pts.forEach(([x, y], i) => {
    if ((i + f) % 2 === 0 && fr[at(x, y)] === OFF) set(fr, x, y, cols[i % cols.length]);
  });
}

// ---------------------------------------------------------------- countdowns & anticipation
const BIG_3 = [
  '.RRRRRR.',
  'RRRRRRRR',
  '......RR',
  '..RRRRR.',
  '..RRRRR.',
  '......RR',
  'RRRRRRRR',
  '.RRRRRR.',
];

const BIG_2 = [
  '.YYYYYY.',
  'YYYYYYYY',
  'YY....YY',
  '.....YY.',
  '...YYY..',
  '.YYY....',
  'YYYYYYYY',
  'YYYYYYYY',
];

const BIG_1 = [
  '...GG...',
  '..GGG...',
  '.GGGG...',
  '...GG...',
  '...GG...',
  '...GG...',
  '.GGGGGG.',
  '.GGGGGG.',
];

const MINI_HAT = [
  '.....WW...',
  '....RRRR..',
  '...RRRRRR.',
  '..WWWWWWWW',
];

const MINI_SANTA_FACE = [
  '....WW....',
  '...RRRR...',
  '..RRRRRR..',
  '.WWWWWWWW.',
  '.WSBSSBSW.',
  '.WWSSRRWW.',
  '..WWWWWW..',
  '...WWWW...',
];

function sleepsCountdown(digit: string[], f: number, fr: Uint8Array) {
  border(fr, f, [R, G, WHITE, Y]);
  put(fr, MINI_HAT, 5, 2 + (f % 2 === 0 ? 0 : 1));
  put(fr, digit, 6, 8);
  // Sparkles around the number
  twinkle(fr, [[3, 4], [16, 4], [3, 14], [16, 14], [4, 9], [15, 9]], f, [WHITE, Y, C]);
}

function countdown321Santa(f: number, fr: Uint8Array) {
  border(fr, f, [R, G, Y]);
  if (f === 0) put(fr, BIG_3, 6, 6);
  else if (f === 1) put(fr, BIG_2, 6, 6);
  else if (f === 2) put(fr, BIG_1, 6, 6);
  else if (f === 3) put(fr, MINI_SANTA_FACE, 5, 6);
  else {
    put(fr, MINI_SANTA_FACE, 5, 5);
    twinkle(fr, [[3, 3], [16, 3], [3, 15], [16, 15], [10, 2], [2, 10], [17, 10]], 0, [Y, WHITE]);
  }
}

const HO_WORD = [
  'RR..RR..YYYY.',
  'RR..RR.YY..YY',
  'RRRRRR.YY..YY',
  'RR..RR.YY..YY',
  'RR..RR..YYYY.',
];

function hoHoFlashing(f: number, fr: Uint8Array) {
  border(fr, f, [R, WHITE, G]);
  if (f % 2 === 0) {
    put(fr, HO_WORD, 3, 4);
    put(fr, MINI_HAT, 5, 11);
  } else {
    put(fr, MINI_HAT, 5, 3);
    put(fr, HO_WORD, 3, 10);
  }
  twinkle(fr, [[2, 3], [17, 3], [2, 16], [17, 16]], f);
}

// ---------------------------------------------------------------- Santa & sleigh
const COMPACT_SLEIGH = [
  '.......Y.Y.',
  '.W......OO.',
  'RRR...OOOO.',
  'RRRRR.OOOR.',
  'RRRRR..OO..',
  'YYYYY.O..O.',
];

function sleighShort(f: number, fr: Uint8Array) {
  twinkle(fr, [[2, 2], [7, 3], [14, 2], [18, 4], [4, 15], [11, 16], [17, 14], [1, 9]], f, [WHITE, Y]);
  // Tiny rooftop silhouettes at the bottom
  fillRect(fr, 1, 17, 5, 3, B);
  fillRect(fr, 8, 16, 4, 4, B);
  fillRect(fr, 14, 17, 5, 3, B);
  set(fr, 3, 18, Y);
  set(fr, 9, 18, Y);
  set(fr, 16, 18, Y);
  const x = -2 + f * 3;
  const y = 6 + (f % 2 === 0 ? 0 : -1);
  put(fr, COMPACT_SLEIGH, x, y);
  // Magic stardust trail behind the sleigh
  for (let k = 1; k <= 3; k++) set(fr, x - k, y + 3 + (k % 2), k % 2 ? Y : WHITE);
}

// ---------------------------------------------------------------- Chimney scenes
const CHIMNEY_BASE = [
  '..WWWWWWWWWWWWWW..',
  '..RRRRRRRRRRRRRR..',
  '...RR.RRRR.RRRR...',
  '...RRRR.RRRR.RR...',
  '...RR.RRRR.RRRR...',
  '...RRRR.RRRR.RR...',
  '...RR.RRRR.RRRR...',
  '...RRRR.RRRR.RR...',
];

const SANTA_PEEK = [
  '.....WW.....',
  '....RRRR....',
  '...RRRRRR...',
  '..WWWWWWWW..',
  '..WSBSSBSW..',
  '..WWSSRRWW..',
  '...WWWWWW...',
];

function santaPeekingChimney(f: number, fr: Uint8Array) {
  const lift = [5, 2, 0, 1, 4][f];
  put(fr, SANTA_PEEK, 4, 4 + lift);
  if (f === 2) {
    // Little waving gloved hand
    set(fr, 16, 6, R);
    set(fr, 16, 7, R);
    set(fr, 15, 8, WHITE);
  }
  put(fr, CHIMNEY_BASE, 1, 12);
  twinkle(fr, [[2, 2], [17, 2], [1, 7], [18, 6]], f, [WHITE, C]);
}

const BOOTS_L = [
  '..YY....YY..',
  '..OO....OO..',
  '...RR..RR...',
  '...RR..RR...',
  '...WWWWWW...',
];

const BOOTS_R = [
  '....YY....YY',
  '....OO....OO',
  '...RR..RR...',
  '..RR..RR....',
  '...WWWWWW...',
];

function santaBootsChimney(f: number, fr: Uint8Array) {
  const y = 7 + (f % 2 === 0 ? 0 : 1);
  put(fr, f < 2 ? BOOTS_L : BOOTS_R, 4, y);
  put(fr, CHIMNEY_BASE, 1, 12);
  twinkle(fr, [[2, 2], [10, 2], [17, 3], [3, 6], [16, 5]], f, [WHITE, Y]);
}

// ---------------------------------------------------------------- Santa close-up waving & winking
const SANTA_CLOSEUP = [
  '........WW..........',
  '.......RRRR.........',
  '......RRRRRR........',
  '.....RRRRRRRR.......',
  '....WWWWWWWWWW......',
  '....WSSWSSWSSW......',
  '....WSBSSSSBSW......',
  '...WSSSSRSSSSW......',
  '..WWWWWWWWWWWW......',
  '..WWWWWRRWWWWW......',
  '...WWWWWWWWWW.......',
  '....WWWWWWWW........',
  '...RRRRRRRRRR.......',
  '..RRRRRYYRRRRR......',
  '..RRRRRRRRRRRR......',
];

function santaWavingWinking(f: number, fr: Uint8Array) {
  put(fr, SANTA_CLOSEUP, 0, 3);
  // Wink right eye on frames 1 & 2
  if (f === 1 || f === 2) set(fr, 11, 9, S);
  // Waving arm on right
  const wy = f % 2 === 0 ? 11 : 13;
  set(fr, 15, 15, R);
  set(fr, 16, 14, R);
  set(fr, 17, wy + 1, WHITE);
  set(fr, 17, wy, S);
  // Twinkling hat pom-pom & stars
  if (f % 2 === 1) set(fr, 8, 3, Y);
  twinkle(fr, [[2, 3], [17, 3], [2, 12], [18, 8]], f);
}

// ---------------------------------------------------------------- Santa checking his list
function santaList(f: number, fr: Uint8Array) {
  // Parchment scroll
  fillRect(fr, 3, 2, 14, 2, Y);
  fillRect(fr, 4, 4, 12, 12, WHITE);
  fillRect(fr, 3, 16, 14, 2, Y);
  // Three list rows
  for (let row = 0; row < 3; row++) {
    const y = 6 + row * 3;
    fillRect(fr, 9, y, 5, 1, O);
    if (f > row) {
      // Bright green checkmark
      set(fr, 5, y, G);
      set(fr, 6, y + 1, G);
      set(fr, 7, y - 1, G);
    } else {
      set(fr, 6, y, R);
    }
  }
  if (f === 3) {
    twinkle(fr, [[1, 3], [18, 3], [1, 16], [18, 16], [10, 0]], 0, [Y, R]);
  }
}

// ---------------------------------------------------------------- Milk & cookies for Santa
function milkAndCookies(f: number, fr: Uint8Array) {
  // Table line
  fillRect(fr, 1, 17, 18, 2, R);
  // Glass of milk on the left (x: 3..8, y: 6..16)
  for (let y = 6; y <= 16; y++) {
    set(fr, 3, y, C);
    set(fr, 8, y, C);
  }
  fillRect(fr, 3, 16, 6, 1, C);
  const milkTop = 8 + Math.min(f, 3) * 2;
  if (f < 4) fillRect(fr, 4, milkTop, 4, 16 - milkTop, WHITE);

  // Cookie on a plate on the right (x: 11..17, y: 10..15)
  fillRect(fr, 10, 16, 9, 1, WHITE);
  const cookie = [
    '.AAAAA.',
    'AAOAAOA',
    'AAAAAAA',
    'AOAAOAA',
    '.AAAAA.',
  ];
  if (f < 4) {
    put(fr, cookie, 11, 11);
    // Bites taken out of the cookie each frame
    if (f >= 1) fillRect(fr, 16, 11, 2, 2, OFF);
    if (f >= 2) fillRect(fr, 14, 11, 4, 3, OFF);
    if (f >= 3) fillRect(fr, 12, 11, 6, 4, OFF);
  }
  // Thank-you sparkles when Santa finishes!
  if (f === 4) {
    twinkle(fr, [[5, 3], [14, 6], [10, 4], [15, 11], [6, 10]], 0, [Y, WHITE]);
  } else {
    twinkle(fr, [[5, 3], [14, 5]], f, [Y, WHITE]);
  }
}

// ---------------------------------------------------------------- Rudolph blinking nose
const RUDOLPH_FACE = [
  '..A..........A..',
  '..A.A......A.A..',
  '...AA......AA...',
  '....AA....AA....',
  '....OOOOOOOO....',
  '...OOOOOOOOOO...',
  '...OOWOOOOOWO...',
  '...OOBOOOOOBO...',
  '...OOOOOOOOOO...',
  '....OOOOOOOO....',
  '.....OOOOOO.....',
  '......OOOO......',
];

function rudolphBlink(f: number, fr: Uint8Array) {
  put(fr, RUDOLPH_FACE, 2, 4);
  // Red nose at (9..10, 12..13)
  if (f === 0) {
    fillRect(fr, 9, 12, 2, 2, O);
  } else if (f === 1 || f === 3) {
    fillRect(fr, 9, 12, 2, 2, R);
  } else {
    fillRect(fr, 9, 12, 2, 2, R);
    // Glowing halo
    for (const [dx, dy] of [[8, 12], [11, 12], [9, 11], [10, 11], [9, 14], [10, 14]]) set(fr, dx, dy, Y);
    set(fr, 9, 12, WHITE);
  }
  twinkle(fr, [[1, 2], [18, 2], [1, 17], [18, 17]], f, [WHITE, C]);
}

// ---------------------------------------------------------------- Prancing reindeer
const REINDEER_A = [
  '.........A.A..',
  '..........AA..',
  '.........OOOO.',
  '.........OOBO.',
  '........OOOOR.',
  '..OOOOOOOOO...',
  '.OOOOOOOOOO...',
  '..OOOOOOOO....',
  '..OO....OO....',
  '.OO......OO...',
  '.O........O...',
];

const REINDEER_B = [
  '........A.A...',
  '.........AA...',
  '.........OOOO.',
  '.........OOBO.',
  '........OOOOR.',
  '..OOOOOOOOO...',
  '.OOOOOOOOOO...',
  '..OOOOOOOO....',
  '...OO..OO.....',
  '..OO....OO....',
  '....O..O......',
];

function reindeerPrancing(f: number, fr: Uint8Array) {
  const y = 6 + (f % 2 === 0 ? 0 : -1);
  put(fr, f % 2 === 0 ? REINDEER_A : REINDEER_B, 3, y);
  fillRect(fr, 0, 18, 20, 2, WHITE);
  twinkle(fr, [[2, 2], [7, 3], [16, 2], [18, 8], [1, 11]], f, [WHITE, C]);
}

// ---------------------------------------------------------------- Santa radar (approaching!)
function santaRadar(f: number, fr: Uint8Array) {
  const cx = 9.5, cy = 9.5;
  // Expanding green radar rings
  const ringR = 2 + f * 2;
  for (let y = 0; y < ART_H; y++) {
    for (let x = 0; x < ART_W; x++) {
      const d = Math.hypot(x - cx, y - cy);
      if (Math.abs(d - 8.5) < 0.6) set(fr, x, y, G);
      else if (Math.abs(d - ringR) < 0.65) set(fr, x, y, G);
    }
  }
  // House at the centre
  fillRect(fr, 9, 9, 2, 2, Y);
  // Red Santa blip closing in from top-right!
  const bx = 16 - f * 1.5;
  const by = 3 + f * 1.3;
  const rx = Math.round(bx), ry = Math.round(by);
  set(fr, rx, ry, R);
  if (f % 2 === 0) {
    set(fr, rx - 1, ry, R);
    set(fr, rx + 1, ry, R);
    set(fr, rx, ry - 1, R);
    set(fr, rx, ry + 1, R);
  }
}

// ---------------------------------------------------------------- North Pole signpost
function northPoleSign(f: number, fr: Uint8Array) {
  // Snow ground
  fillRect(fr, 0, 17, 20, 3, WHITE);
  // Red & white striped pole
  for (let y = 4; y < 17; y++) {
    const c = (y + f) % 2 === 0 ? R : WHITE;
    set(fr, 9, y, c);
    set(fr, 10, y, c);
  }
  // Golden finial
  fillRect(fr, 9, 2, 2, 2, Y);
  // Wooden sign pointing right
  fillRect(fr, 5, 6, 11, 4, G);
  fillRect(fr, 6, 7, 9, 2, WHITE);
  // Glowing lantern hanging off the left
  set(fr, 6, 10, O);
  fillRect(fr, 5, 11, 3, 3, f % 2 === 0 ? Y : WHITE);
  if (f % 2 === 1) {
    set(fr, 4, 12, Y);
    set(fr, 8, 12, Y);
    set(fr, 6, 14, Y);
  }
  twinkle(fr, [[2, 3], [16, 3], [3, 14], [17, 13]], f, [WHITE, C]);
}

// ---------------------------------------------------------------- Stockings filling with gifts
const STOCKING = [
  '.WWWW.',
  '.RRRR.',
  '.RRRR.',
  '.RRRR.',
  'RRRRR.',
  'RRRRR.',
];

function stockingsFilling(f: number, fr: Uint8Array) {
  // Mantle
  fillRect(fr, 0, 6, 20, 2, O);
  put(fr, STOCKING, 3, 8);
  put(fr, STOCKING, 11, 8);
  // Candy cane pops into left stocking (f >= 1)
  if (f >= 1) {
    set(fr, 5, 5, R);
    set(fr, 5, 4, WHITE);
    set(fr, 6, 3, R);
    set(fr, 7, 4, WHITE);
  }
  // Gift box pops into right stocking (f >= 2)
  if (f >= 2) {
    fillRect(fr, 12, 3, 4, 3, G);
    set(fr, 13, 3, Y);
    set(fr, 13, 4, Y);
    set(fr, 13, 5, Y);
  }
  // Toy star pops into left stocking (f >= 3)
  if (f >= 3) {
    fillRect(fr, 2, 3, 3, 3, B);
    set(fr, 3, 3, Y);
  }
  // Full celebration sparkle (f === 4)
  if (f === 4) {
    twinkle(fr, [[1, 1], [10, 2], [18, 1], [10, 11], [2, 16], [17, 16]], 0, [Y, WHITE]);
  } else {
    twinkle(fr, [[10, 2], [18, 2]], f, [Y, WHITE]);
  }
}

// ---------------------------------------------------------------- Jingle bells ringing
const BELL = [
  '..YY..',
  '.YYYY.',
  '.YYYY.',
  'YYYYYY',
  '..OO..',
];

function jingleBells(f: number, fr: Uint8Array) {
  // Holly bow at top
  fillRect(fr, 7, 3, 6, 2, G);
  fillRect(fr, 9, 4, 2, 2, R);
  const swing = [0, -1, 0, 1][f];
  put(fr, BELL, 3 + swing, 6 + (swing < 0 ? -1 : 0));
  put(fr, BELL, 11 + swing, 6 + (swing > 0 ? -1 : 0));
  // Ringing lines
  if (f === 1) {
    set(fr, 1, 7, WHITE);
    set(fr, 1, 9, Y);
  } else if (f === 3) {
    set(fr, 18, 7, WHITE);
    set(fr, 18, 9, Y);
  }
  twinkle(fr, [[3, 15], [10, 16], [16, 15]], f, [Y, WHITE]);
}

// ---------------------------------------------------------------- Presents shaking with excitement
const GIFT_RED = [
  '..Y..Y..',
  'RRRRRRRR',
  'RRRYYRRR',
  'YYYYYYYY',
  'RRRYYRRR',
  'RRRRRRRR',
];

const GIFT_GREEN = [
  '.R..R.',
  'GGGGGG',
  'GGRRGG',
  'RRRRRR',
  'GGRRGG',
  'GGGGGG',
];

function presentsShaking(f: number, fr: Uint8Array) {
  // Tree boughs hanging across top
  fillRect(fr, 0, 0, 20, 3, G);
  for (let x = 1; x < 19; x += 4) set(fr, x, 2, x % 8 === 1 ? R : Y);
  // Floor
  fillRect(fr, 0, 18, 20, 2, WHITE);
  const dx1 = [0, -1, 0, 1][f];
  const dy1 = f % 2 === 1 ? -1 : 0;
  const dx2 = [0, 1, 0, -1][f];
  const dy2 = f % 2 === 0 ? -1 : 0;
  put(fr, GIFT_RED, 2 + dx1, 12 + dy1);
  put(fr, GIFT_GREEN, 12 + dx2, 12 + dy2);
  twinkle(fr, [[5, 6], [14, 6], [10, 8]], f, [Y, WHITE]);
}

// ---------------------------------------------------------------- Twinkling Christmas tree (4f)
function twinklingTreeShort(f: number, fr: Uint8Array) {
  // Star topper
  set(fr, 9, 1, Y);
  set(fr, 10, 1, Y);
  fillRect(fr, 8, 2, 4, 2, f % 2 === 0 ? Y : WHITE);
  // Tree layers
  for (let y = 4; y <= 15; y++) {
    const half = Math.floor((y - 3) * 0.72) + 1;
    fillRect(fr, 10 - half, y, half * 2, 1, G);
  }
  // Trunk
  fillRect(fr, 8, 16, 4, 3, O);
  // Alternating fairy lights
  const bulbs: [number, number, number][] = [
    [9, 5, R], [10, 7, B], [8, 8, Y], [12, 9, WHITE],
    [7, 11, R], [10, 11, Y], [13, 12, B], [6, 14, WHITE],
    [9, 14, R], [12, 14, Y], [14, 15, R],
  ];
  bulbs.forEach(([x, y, c], i) => {
    set(fr, x, y, (i + f) % 2 === 0 ? c : WHITE);
  });
  twinkle(fr, [[2, 3], [17, 4], [2, 13], [17, 12]], f, [WHITE, C]);
}

// ---------------------------------------------------------------- Cozy fireplace & stockings (4f)
function cozyFireplace(f: number, fr: Uint8Array) {
  // Brick surround
  fillRect(fr, 1, 5, 18, 2, O);
  fillRect(fr, 2, 7, 3, 12, R);
  fillRect(fr, 15, 7, 3, 12, R);
  fillRect(fr, 2, 18, 16, 2, R);
  // Mini stockings on mantle
  fillRect(fr, 4, 2, 2, 3, G);
  fillRect(fr, 9, 2, 2, 3, R);
  fillRect(fr, 14, 2, 2, 3, G);
  set(fr, 4, 2, WHITE);
  set(fr, 9, 2, WHITE);
  set(fr, 14, 2, WHITE);
  // Dancing fire
  fillRect(fr, 6, 16, 8, 2, O);
  const heights = [
    [4, 6, 5, 3],
    [5, 4, 6, 4],
    [3, 5, 4, 6],
    [6, 5, 3, 4],
  ][f];
  heights.forEach((h, i) => {
    const x = 6 + i * 2;
    for (let dy = 0; dy < h; dy++) {
      const c = dy < 2 ? Y : dy < 4 ? O : R;
      set(fr, x, 15 - dy, c);
      set(fr, x + 1, 15 - dy, dy < 1 ? WHITE : c);
    }
  });
}

// ---------------------------------------------------------------- Elves wrapping gifts (4f)
const MINI_ELF = [
  '..GG..',
  '.RRRR.',
  '.SBSB.',
  '.GGGG.',
  '.GGGG.',
  '.R..R.',
];

function elfWrapping(f: number, fr: Uint8Array) {
  put(fr, MINI_ELF, 2, 10 - (f % 2));
  // Gift box being wrapped on the right
  fillRect(fr, 10, 10, 8, 7, R);
  if (f >= 1) fillRect(fr, 13, 10, 2, 7, Y); // vertical ribbon
  if (f >= 2) fillRect(fr, 10, 13, 8, 2, Y); // horizontal ribbon
  if (f >= 3) {
    // Bow pops on top + sparkles
    set(fr, 12, 9, Y);
    set(fr, 15, 9, Y);
    set(fr, 13, 8, Y);
    set(fr, 14, 8, Y);
    twinkle(fr, [[9, 6], [18, 6], [14, 5]], 0, [WHITE, Y]);
  }
  fillRect(fr, 0, 17, 20, 3, G);
}

// ---------------------------------------------------------------- Snowman waving (4f)
const SNOWMAN_BODY = [
  '...RRRRRR...',
  '..RRRRRRRR..',
  '...WWWWWW...',
  '..WWBWWBWW..',
  '..WWWOOWWW..',
  '...WWWWWW...',
  '..GGGGGGGG..',
  '..WWWWWWWW..',
  '.WWWWBWWWWW.',
  '.WWWWWWWWWW.',
  '.WWWWBWWWWW.',
  '..WWWWWWWW..',
];

function snowmanWaving(f: number, fr: Uint8Array) {
  put(fr, SNOWMAN_BODY, 4, 5);
  // Stick arms waving up and down
  const up = f % 2 === 1;
  set(fr, 3, up ? 11 : 13, O);
  set(fr, 2, up ? 10 : 14, O);
  set(fr, 16, up ? 13 : 11, O);
  set(fr, 17, up ? 14 : 10, O);
  fillRect(fr, 0, 18, 20, 2, WHITE);
  twinkle(fr, [[1, 2], [18, 2], [2, 6], [17, 6]], f, [WHITE, C]);
}

export const SHORT_CHRISTMAS: CurtainExample[] = [
  { id: 'c-xmas-s-2-sleeps', theme: 'christmas', name: '2 sleeps till Santa!', animated: true, fps: 2, frames: () => anim(4, (f, fr) => sleepsCountdown(BIG_2, f, fr)) },
  { id: 'c-xmas-s-1-sleep', theme: 'christmas', name: '1 sleep till Santa!', animated: true, fps: 2, frames: () => anim(4, (f, fr) => sleepsCountdown(BIG_1, f, fr)) },
  { id: 'c-xmas-s-321-santa', theme: 'christmas', name: 'Countdown 3, 2, 1, Santa!', animated: true, fps: 2, frames: () => anim(5, countdown321Santa) },
  { id: 'c-xmas-s-hoho', theme: 'christmas', name: '“HO HO” flashing', animated: true, fps: 2, frames: () => anim(4, hoHoFlashing) },
  { id: 'c-xmas-s-sleigh', theme: 'christmas', name: "Santa's sleigh (short)", animated: true, fps: 3, frames: () => anim(5, sleighShort) },
  { id: 'c-xmas-s-chimney-peek', theme: 'christmas', name: 'Santa peeking in the chimney', animated: true, fps: 3, frames: () => anim(5, santaPeekingChimney) },
  { id: 'c-xmas-s-chimney-boots', theme: 'christmas', name: "Santa's boots in the chimney", animated: true, fps: 3, frames: () => anim(4, santaBootsChimney) },
  { id: 'c-xmas-s-santa-wink', theme: 'christmas', name: 'Santa waving & winking', animated: true, fps: 3, frames: () => anim(4, santaWavingWinking) },
  { id: 'c-xmas-s-list', theme: 'christmas', name: 'Santa checking his list', animated: true, fps: 2, frames: () => anim(4, santaList) },
  { id: 'c-xmas-s-milk-cookies', theme: 'christmas', name: 'Milk & cookies for Santa', animated: true, fps: 2, frames: () => anim(5, milkAndCookies) },
  { id: 'c-xmas-s-rudolph', theme: 'christmas', name: "Rudolph's blinking red nose", animated: true, fps: 3, frames: () => anim(4, rudolphBlink) },
  { id: 'c-xmas-s-reindeer', theme: 'christmas', name: 'Prancing reindeer', animated: true, fps: 3, frames: () => anim(4, reindeerPrancing) },
  { id: 'c-xmas-s-radar', theme: 'christmas', name: 'Santa radar (approaching!)', animated: true, fps: 3, frames: () => anim(5, santaRadar) },
  { id: 'c-xmas-s-north-pole', theme: 'christmas', name: 'North Pole signpost', animated: true, fps: 3, frames: () => anim(4, northPoleSign) },
  { id: 'c-xmas-s-stockings', theme: 'christmas', name: 'Stockings filling with gifts', animated: true, fps: 2, frames: () => anim(5, stockingsFilling) },
  { id: 'c-xmas-s-bells', theme: 'christmas', name: 'Jingle bells ringing', animated: true, fps: 3, frames: () => anim(4, jingleBells) },
  { id: 'c-xmas-s-presents', theme: 'christmas', name: 'Presents shaking with excitement', animated: true, fps: 3, frames: () => anim(4, presentsShaking) },
  { id: 'c-xmas-s-tree', theme: 'christmas', name: 'Twinkling Christmas tree (short)', animated: true, fps: 3, frames: () => anim(4, twinklingTreeShort) },
  { id: 'c-xmas-s-fireplace', theme: 'christmas', name: 'Cozy fireplace & stockings', animated: true, fps: 3, frames: () => anim(4, cozyFireplace) },
  { id: 'c-xmas-s-elf-wrap', theme: 'christmas', name: 'Elf wrapping a gift', animated: true, fps: 3, frames: () => anim(4, elfWrapping) },
  { id: 'c-xmas-s-snowman-wave', theme: 'christmas', name: 'Snowman waving', animated: true, fps: 3, frames: () => anim(4, snowmanWaving) },
];
