import { OFF, WHITE } from '../protocol/colour';
import { ART_W, CurtainExample, PALETTE } from './curtain';
import { anim, at, inside } from './curtain-more';

const R = 0, O = 12, Y = 28, L = 45, G = 60, C = 90, B = 120, P = 135, M = 150;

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

function twinkle(fr: Uint8Array, pts: [number, number][], f: number, cols = [Y, WHITE, P]) {
  pts.forEach(([x, y], i) => {
    if ((i + f) % 2 === 0 && fr[at(x, y)] === OFF) set(fr, x, y, cols[i % cols.length]);
  });
}

// 1. Flickering Jack-o'-lantern (4f)
const PUMPKIN = [
  '......GG......',
  '.....GGG......',
  '..OOOOOOOOOO..',
  '.OOOOOOOOOOOO.',
  'OOOOOOOOOOOOOO',
  'OOOYYOOOOYYOOO',
  'OOOYYOOOOYYOOO',
  'OOOOOOYYOOOOOO',
  'OOOOOOOOOOOOOO',
  'OOOYOYYYYOYOOO',
  '.OOYYYYYYYYOO.',
  '..OOOOOOOOOO..',
];

function jackOLantern(f: number, fr: Uint8Array) {
  const glow = [Y, WHITE, Y, O][f];
  PUMPKIN.forEach((row, dy) => {
    for (let dx = 0; dx < row.length; dx++) {
      const ch = row[dx];
      if (ch !== '.') set(fr, 3 + dx, 4 + dy, ch === 'Y' ? glow : PALETTE[ch]);
    }
  });
  twinkle(fr, [[1, 3], [18, 4], [2, 17], [17, 16]], f, [P, O]);
}

// 2. Floating ghost (4f)
const GHOST_A = [
  '...WWWWWW...',
  '..WWWWWWWW..',
  '.WWWWWWWWWW.',
  '.WWBWWWWBWW.',
  '.WWBWWWWBWW.',
  '.WWWWWWWWWW.',
  '.WWWWBBWWWW.',
  '.WWWWWWWWWW.',
  '.WWWWWWWWWW.',
  '.WW..WW..WW.',
];

const GHOST_B = [
  '...WWWWWW...',
  '..WWWWWWWW..',
  '.WWWWWWWWWW.',
  '.WWBWWWWBWW.',
  '.WWBWWWWBWW.',
  '.WWWWWWWWWW.',
  '.WWWWBBWWWW.',
  '.WWWWWWWWWW.',
  '.WWWWWWWWWW.',
  '..WW..WW..W.',
];

function floatingGhostShort(f: number, fr: Uint8Array) {
  const dy = [0, -1, 0, 1][f];
  put(fr, f % 2 === 0 ? GHOST_A : GHOST_B, 4, 5 + dy);
  twinkle(fr, [[1, 3], [18, 4], [2, 16], [17, 15]], f, [P, C]);
}

// 3. Flapping bat (4f)
const BAT_UP = [
  'P............P',
  'PP...P..P...PP',
  'PPP.PPPPPP.PPP',
  'PPPPPRPPPRPPPP',
  '.PPPPPPPPPPPP.',
  '...PPPPPPPP...',
  '.....PPPP.....',
];

const BAT_DOWN = [
  '.....P..P.....',
  '....PPPPPP....',
  '..PPPRPPPRPP..',
  '.PPPPPPPPPPPP.',
  'PPPP.PPPP.PPPP',
  'PP..........PP',
  'P............P',
];

function flappingBat(f: number, fr: Uint8Array) {
  const y = [6, 5, 6, 7][f];
  put(fr, f % 2 === 0 ? BAT_UP : BAT_DOWN, 3, y);
  twinkle(fr, [[2, 2], [17, 2], [3, 17], [16, 16]], f, [Y, O]);
}

// 4. Spider dropping on a web (5f)
const SPIDER = [
  'P..PPPP..P',
  '.PPPPPPPP.',
  '..PPRRPP..',
  '.PPPPPPPP.',
  'P..PPPP..P',
];

function spiderDropShort(f: number, fr: Uint8Array) {
  const y = [2, 6, 10, 13, 8][f];
  for (let wy = 0; wy < y; wy++) set(fr, 9, wy, WHITE);
  put(fr, SPIDER, 5, y);
}

// 5. Blinking black cat (4f)
const CAT = [
  '.P........P.',
  '.PP......PP.',
  '.PPPPPPPPPP.',
  'PPPPPPPPPPPP',
  'PPGGPPPPGGPP',
  'PPPPPPPPPPPP',
  'PPPPPKKPPPPP',
  '.PPPPPPPPPP.',
  '..PPPPPPPP..',
];

function blinkingCatShort(f: number, fr: Uint8Array) {
  put(fr, CAT, 4, 6);
  if (f === 2) {
    // Blink eyes shut
    fillRect(fr, 6, 10, 2, 1, P);
    fillRect(fr, 12, 10, 2, 1, P);
  }
  // Twitching whiskers
  const wy = f % 2 ? 12 : 11;
  set(fr, 2, wy, WHITE); set(fr, 17, wy, WHITE);
  set(fr, 2, 13, WHITE); set(fr, 17, 13, WHITE);
}

// 6. Bubbling cauldron (4f)
function bubblingCauldronShort(f: number, fr: Uint8Array) {
  // Cauldron pot
  fillRect(fr, 4, 10, 12, 2, P);
  fillRect(fr, 3, 12, 14, 5, P);
  fillRect(fr, 5, 17, 10, 2, P);
  // Green brew rim
  fillRect(fr, 5, 9, 10, 2, G);
  // Rising green/lime bubbles
  const b: [number, number][] = [[6, 7], [10, 5], [13, 8], [8, 3], [12, 6]];
  b.forEach(([x, y], i) => {
    const by = y - ((f + i) % 3);
    set(fr, x, by, (i + f) % 2 ? L : G);
    if ((i + f) % 3 === 0) set(fr, x + 1, by, WHITE);
  });
  // Fire underneath
  for (let x = 6; x <= 13; x++) set(fr, x, 19, (x + f) % 2 ? O : Y);
}

// 7. Dancing skeleton (4f)
const SKEL_HEAD = [
  '.WWWW.',
  'W.WW.W',
  '.WWWW.',
];

function dancingSkeletonShort(f: number, fr: Uint8Array) {
  const shift = [0, 1, 0, -1][f];
  put(fr, SKEL_HEAD, 7 + shift, 2);
  // Spine & ribs
  for (let y = 5; y <= 12; y++) set(fr, 9 + shift, y, WHITE);
  fillRect(fr, 7 + shift, 7, 5, 1, WHITE);
  fillRect(fr, 7 + shift, 9, 5, 1, WHITE);
  // Waving arms
  const armL = f % 2 === 0 ? 5 : 8;
  const armR = f % 2 === 0 ? 8 : 5;
  set(fr, 5 + shift, armL, WHITE); set(fr, 6 + shift, armL + 1, WHITE);
  set(fr, 13 + shift, armR, WHITE); set(fr, 12 + shift, armR + 1, WHITE);
  // Kicking legs
  set(fr, 8 + shift, 13, WHITE); set(fr, 10 + shift, 13, WHITE);
  set(fr, 7 + shift, 15, WHITE); set(fr, 11 + shift, 15, WHITE);
  set(fr, (f % 2 ? 6 : 8) + shift, 17, WHITE); set(fr, (f % 2 ? 12 : 10) + shift, 17, WHITE);
}

// 8. Flashing BOO! (4f)
const BOO_ART = [
  'OOO...OOO...OOO.',
  'O..O.O...O.O...O',
  'OOO..O...O.O...O',
  'O..O.O...O.O...O',
  'OOO...OOO...OOO.',
];

function flashingBoo(f: number, fr: Uint8Array) {
  const col = [O, WHITE, G, P][f];
  BOO_ART.forEach((row, dy) => {
    for (let dx = 0; dx < row.length; dx++) {
      if (row[dx] !== '.') set(fr, 2 + dx, 7 + dy, col);
    }
  });
  twinkle(fr, [[2, 3], [10, 3], [17, 3], [3, 15], [10, 16], [16, 15]], f, [P, O, G]);
}

// 9. Eyeball looking around (4f)
function eyeballLookingShort(f: number, fr: Uint8Array) {
  for (let y = 3; y <= 16; y++) {
    for (let x = 3; x <= 16; x++) {
      const d = Math.hypot(x - 9.5, y - 9.5);
      if (d <= 6.8) set(fr, x, y, d > 5.8 ? R : WHITE);
    }
  }
  const offsets: [number, number][] = [[-2, 0], [0, -2], [2, 0], [0, 2]];
  const [ox, oy] = offsets[f];
  fillRect(fr, 8 + ox, 8 + oy, 4, 4, G);
  fillRect(fr, 9 + ox, 9 + oy, 2, 2, B);
}

// 10. Witch hat sparkling (4f)
function witchHatShort(f: number, fr: Uint8Array) {
  // Brim
  fillRect(fr, 2, 14, 16, 2, P);
  // Cone
  for (let dy = 0; dy < 10; dy++) {
    const w = 12 - dy;
    fillRect(fr, 4 + Math.floor(dy / 2), 13 - dy, Math.max(2, w), 1, P);
  }
  // Orange band & gold buckle
  fillRect(fr, 4, 12, 12, 2, O);
  fillRect(fr, 8, 12, 4, 2, f % 2 ? Y : WHITE);
  twinkle(fr, [[2, 4], [16, 5], [3, 10], [17, 11], [10, 1]], f, [Y, G, WHITE]);
}

// 11. Haunted house & lightning (4f)
function hauntedHouseLightning(f: number, fr: Uint8Array) {
  // Roof & house
  for (let dy = 0; dy < 5; dy++) fillRect(fr, 3 + dy, 10 - dy, 14 - dy * 2, 1, P);
  fillRect(fr, 4, 11, 12, 8, P);
  // Glowing windows
  const wc = f === 2 ? WHITE : Y;
  fillRect(fr, 6, 13, 2, 2, wc);
  fillRect(fr, 12, 13, 2, 2, wc);
  fillRect(fr, 9, 16, 2, 3, O);
  // Lightning bolt on frame 2
  if (f === 2) {
    for (const [x, y] of [[15, 0], [14, 1], [13, 2], [14, 3], [15, 3], [14, 4], [13, 5], [12, 6]]) set(fr, x, y, WHITE);
  } else {
    twinkle(fr, [[2, 2], [16, 3], [18, 8]], f, [Y, WHITE]);
  }
}

// 12. Candy corn bounce (4f)
function candyCornShort(f: number, fr: Uint8Array) {
  const dy = [0, -1, 0, 1][f];
  for (let row = 0; row < 12; row++) {
    const half = Math.floor(row * 0.55) + 1;
    const c = row < 4 ? WHITE : row < 8 ? O : Y;
    fillRect(fr, 10 - half, 4 + row + dy, half * 2, 1, c);
  }
  twinkle(fr, [[2, 3], [17, 4], [2, 16], [17, 15]], f, [P, G]);
}

// 13. Zombie hand rising (5f)
function zombieHandShort(f: number, fr: Uint8Array) {
  fillRect(fr, 0, 17, 20, 3, P);
  const top = 16 - f * 3;
  // Arm
  fillRect(fr, 8, top + 4, 4, Math.max(0, 17 - (top + 4)), G);
  // Fingers
  set(fr, 7, top + 1, G); set(fr, 7, top + 2, G); set(fr, 7, top + 3, G);
  set(fr, 9, top, G); set(fr, 9, top + 1, G); set(fr, 9, top + 2, G); set(fr, 9, top + 3, G);
  set(fr, 11, top, G); set(fr, 11, top + 1, G); set(fr, 11, top + 2, G); set(fr, 11, top + 3, G);
  set(fr, 13, top + 2, G); set(fr, 13, top + 3, G);
  fillRect(fr, 7, top + 3, 6, 2, L);
}

// 14. Glowing skull (4f)
const SKULL = [
  '..WWWWWW..',
  '.WWWWWWWW.',
  'WWWWWWWWWW',
  'WW..WW..WW',
  'WW..WW..WW',
  'WWWW..WWWW',
  '.WWWWWWWW.',
  '..W.WW.W..',
  '..W.WW.W..',
];

function glowingSkull(f: number, fr: Uint8Array) {
  put(fr, SKULL, 5, 5);
  const eye = [R, G, P, O][f];
  fillRect(fr, 7, 8, 2, 2, eye);
  fillRect(fr, 11, 8, 2, 2, eye);
}

// 15. Mummy eyes peeking (4f)
function mummyEyesShort(f: number, fr: Uint8Array) {
  for (let y = 3; y < 17; y++) {
    if (y === 9 || y === 10) continue;
    fillRect(fr, 4, y, 12, 1, y % 2 ? WHITE : Y);
  }
  const ex = f === 1 ? -1 : f === 3 ? 1 : 0;
  if (f !== 2) {
    fillRect(fr, 7 + ex, 9, 2, 2, R);
    fillRect(fr, 12 + ex, 9, 2, 2, R);
  }
}

// 16. Spooky owl blinking (4f)
const OWL = [
  '.O......O.',
  '.OOOOOOOO.',
  'OOYYOOYYOO',
  'OOYYOOYYOO',
  'OOOOAOOOOO',
  '.OOOOOOOO.',
  '.OOOWWOOO.',
  '..OOOOOO..',
  '...Y..Y...',
];

function spookyOwlShort(f: number, fr: Uint8Array) {
  put(fr, OWL, 5, 6);
  if (f === 2) {
    fillRect(fr, 7, 8, 2, 2, O);
    fillRect(fr, 11, 8, 2, 2, O);
  }
  fillRect(fr, 2, 15, 16, 1, P);
  twinkle(fr, [[2, 2], [17, 3]], f, [Y, WHITE]);
}

// 17. Potion bottle glowing (4f)
function potionBottle(f: number, fr: Uint8Array) {
  fillRect(fr, 8, 3, 4, 2, O);
  fillRect(fr, 8, 5, 4, 3, C);
  fillRect(fr, 5, 8, 10, 9, C);
  const liq = [G, P, M, L][f];
  fillRect(fr, 6, 10, 8, 6, liq);
  // Floating sparkles inside
  set(fr, 8 + (f % 3), 12, WHITE);
  set(fr, 11 - (f % 3), 14, WHITE);
  twinkle(fr, [[3, 6], [16, 7], [9, 1]], f, [liq, WHITE]);
}

// 18. Vampire fangs chomping (4f)
function vampireFangs(f: number, fr: Uint8Array) {
  const open = [0, 1, 2, 1][f];
  // Upper lip
  fillRect(fr, 3, 6 - open, 14, 2, R);
  // Fangs
  fillRect(fr, 5, 8 - open, 2, 4, WHITE);
  fillRect(fr, 13, 8 - open, 2, 4, WHITE);
  fillRect(fr, 8, 8 - open, 4, 2, WHITE);
  // Lower lip
  fillRect(fr, 4, 12 + open, 12, 2, R);
  if (f === 2) { set(fr, 5, 12, R); set(fr, 14, 12, R); }
}

// 19. UFO beaming up a pumpkin (5f)
function ufoPumpkinShort(f: number, fr: Uint8Array) {
  // UFO at top
  fillRect(fr, 7, 2, 6, 2, C);
  fillRect(fr, 4, 4, 12, 2, P);
  for (let x = 5; x <= 14; x += 3) set(fr, x, 4, f % 2 ? Y : G);
  // Beam
  for (let y = 6; y < 18; y++) {
    const half = 2 + Math.floor((y - 6) / 3);
    set(fr, 10 - half, y, L);
    set(fr, 9 + half, y, L);
  }
  // Pumpkin rising up the beam
  const py = 15 - f * 2;
  fillRect(fr, 8, py, 4, 3, O);
  set(fr, 9, py - 1, G);
}

// 20. Graveyard mist & moon (4f)
function graveyardShort(f: number, fr: Uint8Array) {
  // Full moon top-right
  fillRect(fr, 14, 2, 4, 4, Y);
  // Tombstone
  fillRect(fr, 6, 9, 6, 8, WHITE);
  fillRect(fr, 7, 8, 4, 1, WHITE);
  set(fr, 8, 11, P); set(fr, 9, 11, P); set(fr, 9, 10, P); set(fr, 9, 12, P); set(fr, 9, 13, P);
  // Drifting green mist at bottom
  for (let x = 0; x < ART_W; x++) {
    set(fr, x, 17, (x + f) % 2 ? G : P);
    set(fr, x, 18, (x + f) % 3 === 0 ? C : G);
    set(fr, x, 19, P);
  }
}

export const SHORT_HALLOWEEN: CurtainExample[] = [
  { id: 'c-hw-s-pumpkin', theme: 'halloween', name: "Flickering Jack-o'-lantern (short)", animated: true, fps: 3, frames: () => anim(4, jackOLantern) },
  { id: 'c-hw-s-ghost', theme: 'halloween', name: 'Floating ghost (short)', animated: true, fps: 3, frames: () => anim(4, floatingGhostShort) },
  { id: 'c-hw-s-bat', theme: 'halloween', name: 'Flapping bat', animated: true, fps: 4, frames: () => anim(4, flappingBat) },
  { id: 'c-hw-s-spider', theme: 'halloween', name: 'Spider dropping (short)', animated: true, fps: 3, frames: () => anim(5, spiderDropShort) },
  { id: 'c-hw-s-cat', theme: 'halloween', name: 'Blinking black cat (short)', animated: true, fps: 2, frames: () => anim(4, blinkingCatShort) },
  { id: 'c-hw-s-cauldron', theme: 'halloween', name: 'Bubbling cauldron (short)', animated: true, fps: 3, frames: () => anim(4, bubblingCauldronShort) },
  { id: 'c-hw-s-skeleton', theme: 'halloween', name: 'Dancing skeleton (short)', animated: true, fps: 3, frames: () => anim(4, dancingSkeletonShort) },
  { id: 'c-hw-s-boo', theme: 'halloween', name: 'Flashing “BOO”', animated: true, fps: 2, frames: () => anim(4, flashingBoo) },
  { id: 'c-hw-s-eyeball', theme: 'halloween', name: 'Eyeball looking around (short)', animated: true, fps: 2, frames: () => anim(4, eyeballLookingShort) },
  { id: 'c-hw-s-witch-hat', theme: 'halloween', name: 'Sparkling witch hat', animated: true, fps: 3, frames: () => anim(4, witchHatShort) },
  { id: 'c-hw-s-house', theme: 'halloween', name: 'Haunted house & lightning (short)', animated: true, fps: 3, frames: () => anim(4, hauntedHouseLightning) },
  { id: 'c-hw-s-candycorn', theme: 'halloween', name: 'Bouncing candy corn', animated: true, fps: 3, frames: () => anim(4, candyCornShort) },
  { id: 'c-hw-s-zombie', theme: 'halloween', name: 'Zombie hand rising (short)', animated: true, fps: 2, frames: () => anim(5, zombieHandShort) },
  { id: 'c-hw-s-skull', theme: 'halloween', name: 'Glowing skull', animated: true, fps: 3, frames: () => anim(4, glowingSkull) },
  { id: 'c-hw-s-mummy', theme: 'halloween', name: 'Mummy eyes peeking (short)', animated: true, fps: 2, frames: () => anim(4, mummyEyesShort) },
  { id: 'c-hw-s-owl', theme: 'halloween', name: 'Spooky owl blinking (short)', animated: true, fps: 2, frames: () => anim(4, spookyOwlShort) },
  { id: 'c-hw-s-potion', theme: 'halloween', name: 'Glowing potion bottle', animated: true, fps: 3, frames: () => anim(4, potionBottle) },
  { id: 'c-hw-s-fangs', theme: 'halloween', name: 'Vampire fangs chomping', animated: true, fps: 3, frames: () => anim(4, vampireFangs) },
  { id: 'c-hw-s-ufo', theme: 'halloween', name: 'UFO beaming up a pumpkin (short)', animated: true, fps: 3, frames: () => anim(5, ufoPumpkinShort) },
  { id: 'c-hw-s-graveyard', theme: 'halloween', name: 'Graveyard mist & moon', animated: true, fps: 3, frames: () => anim(4, graveyardShort) },
];
