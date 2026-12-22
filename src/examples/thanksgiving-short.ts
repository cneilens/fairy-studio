import { OFF, WHITE } from '../protocol/colour';
import { ART_H, ART_W, CurtainExample, PALETTE } from './curtain';
import { anim, at, inside } from './curtain-more';

const R = 0, O = 12, A = 20, Y = 28, G = 60, B = 120;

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

function twinkle(fr: Uint8Array, pts: [number, number][], f: number, cols = [Y, WHITE, O]) {
  pts.forEach(([x, y], i) => {
    if ((i + f) % 2 === 0 && fr[at(x, y)] === OFF) set(fr, x, y, cols[i % cols.length]);
  });
}

// 1. Gobbling turkey (4f)
function gobblingTurkeyShort(f: number, fr: Uint8Array) {
  // Fanning tail feathers
  const cols = [R, O, Y, A];
  for (let k = 0; k < 7; k++) {
    const a = -Math.PI + ((k + 0.5) * Math.PI) / 7;
    const r = f % 2 === 0 ? 7 : 8;
    for (let d = 4; d <= r; d++) {
      set(fr, Math.round(9.5 + Math.cos(a) * d), Math.round(13 + Math.sin(a) * d), cols[(k + f) % cols.length]);
    }
  }
  // Body & head
  fillRect(fr, 7, 10, 6, 6, O);
  fillRect(fr, 8, 7, 4, 4, A);
  set(fr, 9, 8, WHITE); set(fr, 11, 8, WHITE);
  set(fr, 10, 9, Y); // beak
  set(fr, 10, 10 + (f % 2), R); // wiggling wattle
  // Feet
  set(fr, 8, 16, Y); set(fr, 8, 17, Y);
  set(fr, 11, 16, Y); set(fr, 11, 17, Y);
}

// 2. Steaming pumpkin pie (4f)
function steamingPieShort(f: number, fr: Uint8Array) {
  // Pie tin & crust
  fillRect(fr, 3, 14, 14, 3, A);
  fillRect(fr, 4, 13, 12, 2, O);
  fillRect(fr, 8, 11, 4, 2, WHITE); // whipped cream
  // Rising steam wisps
  for (let s = 0; s < 3; s++) {
    const sx = 6 + s * 4;
    for (let dy = 0; dy < 5; dy++) {
      const wx = sx + (((dy + f + s) % 2) === 0 ? 0 : 1);
      set(fr, wx, 10 - dy, WHITE);
    }
  }
}

// 3. Falling autumn leaves (4f)
function fallingLeavesShort(f: number, fr: Uint8Array) {
  const cols = [R, O, Y, A];
  const leaves: [number, number][] = [[2, 1], [7, 4], [13, 2], [17, 6], [4, 10], [11, 9], [16, 13], [8, 15]];
  leaves.forEach(([lx, ly], i) => {
    const x = (lx + (f % 2 === 0 ? 0 : 1)) % ART_W;
    const y = (ly + f * 5) % ART_H;
    const c = cols[i % cols.length];
    set(fr, x, y, c);
    set(fr, (x + 1) % ART_W, y, c);
    set(fr, x, (y + 1) % ART_H, c);
  });
}

// 4. Flickering harvest candle (4f)
function harvestCandleShort(f: number, fr: Uint8Array) {
  // Holder & wax
  fillRect(fr, 6, 17, 8, 2, Y);
  fillRect(fr, 8, 9, 4, 8, WHITE);
  // Flickering flame
  const fx = [0, 1, 0, -1][f];
  fillRect(fr, 9, 6, 2, 3, Y);
  set(fr, 9 + fx, 5, O);
  set(fr, 10 + fx, 4, R);
  twinkle(fr, [[4, 6], [15, 6], [5, 11], [14, 11]], f, [Y, O]);
}

// 5. Pilgrim hat sparkling (4f)
function pilgrimHatShort(f: number, fr: Uint8Array) {
  fillRect(fr, 2, 14, 16, 2, O);
  fillRect(fr, 5, 6, 10, 8, O);
  fillRect(fr, 5, 12, 10, 2, R);
  fillRect(fr, 8, 11, 4, 3, f % 2 ? Y : WHITE);
  fillRect(fr, 9, 12, 2, 1, O);
  twinkle(fr, [[2, 3], [17, 4], [2, 10], [17, 10]], f, [Y, WHITE]);
}

// 6. Swaying wheat stalks (4f)
function swayingWheatShort(f: number, fr: Uint8Array) {
  const sway = [0, 1, 0, -1][f];
  fillRect(fr, 0, 18, 20, 2, O);
  for (const baseX of [4, 10, 16]) {
    for (let y = 6; y < 18; y++) {
      const dx = y < 12 ? sway : 0;
      set(fr, baseX + dx, y, y < 11 ? Y : A);
      if (y >= 5 && y <= 10 && y % 2 === 0) {
        set(fr, baseX + dx - 1, y, Y);
        set(fr, baseX + dx + 1, y, Y);
      }
    }
  }
}

// 7. Turning sunflower (4f)
function turningSunflowerShort(f: number, fr: Uint8Array) {
  // Stem & leaves
  fillRect(fr, 9, 13, 2, 7, G);
  fillRect(fr, 6, 16, 3, 2, G);
  fillRect(fr, 11, 15, 3, 2, G);
  // Petals rotating
  for (let k = 0; k < 8; k++) {
    const a = (k * Math.PI) / 4 + f * 0.2;
    const x = Math.round(9.5 + Math.cos(a) * 5);
    const y = Math.round(8 + Math.sin(a) * 5);
    fillRect(fr, x - 1, y - 1, 2, 2, k % 2 ? Y : A);
  }
  fillRect(fr, 8, 6, 4, 4, O);
}

// 8. Cornucopia overflowing (5f)
function cornucopiaShort(f: number, fr: Uint8Array) {
  // Horn
  for (let i = 0; i < 9; i++) {
    const h = Math.max(2, 8 - i);
    fillRect(fr, 10 + i, 10 - Math.floor(h / 2) + Math.floor(i / 3), 1, h, i % 2 ? O : A);
  }
  // Fruit spilling out left
  if (f >= 1) fillRect(fr, 7, 10, 3, 3, R); // apple
  if (f >= 2) fillRect(fr, 4, 11, 3, 3, Y); // corn
  if (f >= 3) fillRect(fr, 6, 7, 3, 3, G);  // grapes
  if (f >= 4) {
    fillRect(fr, 2, 13, 3, 3, O); // mini pumpkin
    twinkle(fr, [[3, 5], [10, 3], [16, 5]], 0, [Y, WHITE]);
  }
}

// 9. Harvest moon & twinkling stars (4f)
function harvestMoonShort(f: number, fr: Uint8Array) {
  // Large golden harvest moon
  for (let y = 2; y <= 12; y++) {
    for (let x = 5; x <= 15; x++) {
      if (Math.hypot(x - 10, y - 7) <= 4.8) set(fr, x, y, f % 2 ? Y : A);
    }
  }
  // Rolling autumn hills
  fillRect(fr, 0, 15, 20, 5, O);
  fillRect(fr, 2, 14, 10, 1, R);
  fillRect(fr, 11, 14, 8, 1, A);
  twinkle(fr, [[1, 2], [3, 6], [17, 3], [18, 8], [2, 11], [17, 12]], f, [WHITE, Y]);
}

// 10. Scarecrow waving (4f)
function scarecrowShort(f: number, fr: Uint8Array) {
  // Hat
  fillRect(fr, 5, 3, 10, 1, O);
  fillRect(fr, 7, 1, 6, 2, O);
  // Head
  fillRect(fr, 7, 4, 6, 4, Y);
  set(fr, 8, 5, B); set(fr, 11, 5, B);
  // Shirt & post
  fillRect(fr, 7, 8, 6, 5, R);
  fillRect(fr, 9, 13, 2, 7, O);
  // Waving straw arms
  const dy = f % 2 === 0 ? 0 : -1;
  fillRect(fr, 3, 9 + dy, 4, 2, A);
  fillRect(fr, 13, 9 - dy, 4, 2, A);
  set(fr, 2, 9 + dy, Y); set(fr, 17, 9 - dy, Y);
}

// 11. Maple leaf colour shift (4f)
const MAPLE = [
  '......R......',
  '.....RRR.....',
  '.R..RRRRR..R.',
  'RRR.RRRRR.RRR',
  '.RRRRRRRRRRR.',
  '..RRRRRRRRR..',
  '...RRRRRRR...',
  '.....RRR.....',
  '......R......',
  '......R......',
];

function mapleLeafShift(f: number, fr: Uint8Array) {
  const col = [G, Y, O, R][f];
  MAPLE.forEach((row, dy) => {
    for (let dx = 0; dx < row.length; dx++) {
      if (row[dx] !== '.') set(fr, 3 + dx, 5 + dy, col);
    }
  });
  twinkle(fr, [[1, 2], [18, 3], [2, 17], [17, 16]], f, [Y, O]);
}

// 12. Acorn bouncing (4f)
const ACORN = [
  '...OO...',
  '.OOOOOO.',
  'OOOOOOOO',
  '.AAAAAA.',
  '.AAAAAA.',
  '..AAAA..',
  '...AA...',
];

function acornBounce(f: number, fr: Uint8Array) {
  const dy = [0, -2, -1, 0][f];
  put(fr, ACORN, 6, 8 + dy);
  fillRect(fr, 0, 17, 20, 3, G);
  twinkle(fr, [[2, 4], [17, 4], [3, 13], [16, 13]], f, [Y, O]);
}

// 13. Pumpkin patch glowing (4f)
function pumpkinPatch(f: number, fr: Uint8Array) {
  fillRect(fr, 0, 16, 20, 4, G);
  const cols = [O, A, Y];
  const ps: [number, number, number][] = [[2, 11, 5], [8, 10, 6], [14, 12, 5]];
  ps.forEach(([x, y, w], i) => {
    fillRect(fr, x, y, w, 5, cols[(i + f) % cols.length]);
    set(fr, x + Math.floor(w / 2), y - 1, G);
  });
  twinkle(fr, [[3, 3], [10, 2], [16, 4], [6, 6], [14, 7]], f, [Y, WHITE]);
}

// 14. Autumn tree shedding leaves (5f)
function autumnTreeShort(f: number, fr: Uint8Array) {
  fillRect(fr, 8, 12, 4, 8, O);
  fillRect(fr, 4, 3, 12, 9, f % 2 ? R : O);
  fillRect(fr, 6, 2, 8, 2, Y);
  // Falling leaves from canopy
  for (let i = 0; i < 4; i++) {
    const x = 3 + i * 4;
    const y = 11 + ((f * 2 + i) % 8);
    set(fr, x, y, i % 2 ? Y : R);
  }
}

// 15. Cozy dinner candles (4f)
function dinnerCandlesShort(f: number, fr: Uint8Array) {
  fillRect(fr, 0, 17, 20, 3, R);
  const xs = [4, 9, 14];
  xs.forEach((x, i) => {
    fillRect(fr, x, 10, 2, 7, WHITE);
    const fx = (f + i) % 2 === 0 ? 0 : 1;
    set(fr, x, 9, Y);
    set(fr, x + fx, 8, O);
    set(fr, x + fx, 7, R);
  });
}

// 16. Hopping squirrel (4f)
const SQUIRREL = [
  'O....OO.',
  'OO..OOOO',
  'OO.OOOOO',
  '.OOOOOO.',
  '..OOOO..',
  '..O..O..',
];

function hoppingSquirrelShort(f: number, fr: Uint8Array) {
  fillRect(fr, 0, 17, 20, 3, G);
  const x = 2 + f * 3;
  const y = 11 - (f % 2 === 1 ? 2 : 0);
  put(fr, SQUIRREL, x, y);
  set(fr, x + 6, y + 1, WHITE); // eye
}

// 17. Geese flying south (5f)
function geeseFlyingShort(f: number, fr: Uint8Array) {
  const bx = 2 + f * 3;
  const pts: [number, number][] = [[bx + 4, 9], [bx + 2, 6], [bx + 2, 12], [bx, 3], [bx, 15]];
  for (const [x, y] of pts) {
    set(fr, x, y, WHITE);
    set(fr, x - 1, y + (f % 2 ? -1 : 1), A);
    set(fr, x + 1, y, O);
  }
  fillRect(fr, 0, 18, 20, 2, O);
}

// 18. Autumn colour waves (4f)
function autumnWavesShort(f: number, fr: Uint8Array) {
  const cols = [R, O, A, Y];
  for (let y = 0; y < ART_H; y++) {
    for (let x = 0; x < ART_W; x++) {
      const band = Math.floor((x + y + f * 2) / 3) % cols.length;
      set(fr, x, y, cols[band]);
    }
  }
}

// 19. Warm apple cider mug (4f)
function appleCiderMug(f: number, fr: Uint8Array) {
  fillRect(fr, 5, 9, 8, 8, R);
  fillRect(fr, 6, 10, 6, 2, O); // cider top
  fillRect(fr, 13, 11, 2, 4, R); // handle
  set(fr, 13, 12, OFF); set(fr, 13, 13, OFF);
  // Steam
  for (let dy = 0; dy < 4; dy++) {
    set(fr, 7 + ((dy + f) % 2), 8 - dy, WHITE);
    set(fr, 10 + ((dy + f + 1) % 2), 8 - dy, Y);
  }
}

// 20. Flashing "THX" (4f)
const THX = [
  'YYYY.O..O.R..R',
  '.YY..O..O..RR.',
  '.YY..OOOO..RR.',
  '.YY..O..O..RR.',
  '.YY..O..O.R..R',
];

function flashingThx(f: number, fr: Uint8Array) {
  const cols = [Y, O, R, A];
  for (let i = 0; i < ART_W; i++) {
    set(fr, i, 0, cols[(i + f) % cols.length]);
    set(fr, i, ART_H - 1, cols[(i + f + 2) % cols.length]);
  }
  put(fr, THX, 3, 7);
  twinkle(fr, [[2, 3], [10, 3], [17, 3], [2, 15], [10, 16], [17, 15]], f, [Y, WHITE, O]);
}

export const SHORT_THANKSGIVING: CurtainExample[] = [
  { id: 'c-tg-s-turkey', theme: 'thanksgiving', name: 'Gobbling turkey (short)', animated: true, fps: 3, frames: () => anim(4, gobblingTurkeyShort) },
  { id: 'c-tg-s-pie', theme: 'thanksgiving', name: 'Steaming pumpkin pie (short)', animated: true, fps: 3, frames: () => anim(4, steamingPieShort) },
  { id: 'c-tg-s-leaves', theme: 'thanksgiving', name: 'Falling autumn leaves (short)', animated: true, fps: 3, frames: () => anim(4, fallingLeavesShort) },
  { id: 'c-tg-s-candle', theme: 'thanksgiving', name: 'Flickering harvest candle', animated: true, fps: 3, frames: () => anim(4, harvestCandleShort) },
  { id: 'c-tg-s-hat', theme: 'thanksgiving', name: 'Sparkling pilgrim hat', animated: true, fps: 3, frames: () => anim(4, pilgrimHatShort) },
  { id: 'c-tg-s-wheat', theme: 'thanksgiving', name: 'Swaying wheat stalks (short)', animated: true, fps: 3, frames: () => anim(4, swayingWheatShort) },
  { id: 'c-tg-s-sunflower', theme: 'thanksgiving', name: 'Turning sunflower (short)', animated: true, fps: 3, frames: () => anim(4, turningSunflowerShort) },
  { id: 'c-tg-s-cornucopia', theme: 'thanksgiving', name: 'Overflowing cornucopia', animated: true, fps: 2, frames: () => anim(5, cornucopiaShort) },
  { id: 'c-tg-s-moon', theme: 'thanksgiving', name: 'Harvest moon & stars', animated: true, fps: 2, frames: () => anim(4, harvestMoonShort) },
  { id: 'c-tg-s-scarecrow', theme: 'thanksgiving', name: 'Scarecrow waving (short)', animated: true, fps: 3, frames: () => anim(4, scarecrowShort) },
  { id: 'c-tg-s-maple', theme: 'thanksgiving', name: 'Maple leaf colour shift', animated: true, fps: 2, frames: () => anim(4, mapleLeafShift) },
  { id: 'c-tg-s-acorn', theme: 'thanksgiving', name: 'Bouncing acorn', animated: true, fps: 3, frames: () => anim(4, acornBounce) },
  { id: 'c-tg-s-patch', theme: 'thanksgiving', name: 'Glowing pumpkin patch', animated: true, fps: 3, frames: () => anim(4, pumpkinPatch) },
  { id: 'c-tg-s-tree', theme: 'thanksgiving', name: 'Autumn tree shedding leaves', animated: true, fps: 3, frames: () => anim(5, autumnTreeShort) },
  { id: 'c-tg-s-candles', theme: 'thanksgiving', name: 'Cozy dinner candles', animated: true, fps: 3, frames: () => anim(4, dinnerCandlesShort) },
  { id: 'c-tg-s-squirrel', theme: 'thanksgiving', name: 'Hopping squirrel (short)', animated: true, fps: 3, frames: () => anim(4, hoppingSquirrelShort) },
  { id: 'c-tg-s-geese', theme: 'thanksgiving', name: 'Geese flying south (short)', animated: true, fps: 3, frames: () => anim(5, geeseFlyingShort) },
  { id: 'c-tg-s-waves', theme: 'thanksgiving', name: 'Autumn colour waves', animated: true, fps: 3, frames: () => anim(4, autumnWavesShort) },
  { id: 'c-tg-s-cider', theme: 'thanksgiving', name: 'Steaming apple cider', animated: true, fps: 3, frames: () => anim(4, appleCiderMug) },
  { id: 'c-tg-s-thx', theme: 'thanksgiving', name: 'Flashing “THX”', animated: true, fps: 2, frames: () => anim(4, flashingThx) },
];
