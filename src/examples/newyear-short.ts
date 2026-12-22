import { OFF, WHITE } from '../protocol/colour';
import { ART_H, ART_W, CurtainExample, PALETTE } from './curtain';
import { anim, at, inside } from './curtain-more';

const R = 0, O = 12, Y = 28, G = 60, C = 90, B = 120, P = 135, M = 150;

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

function border(fr: Uint8Array, f: number, cols = [Y, WHITE, C, M]) {
  for (let i = 0; i < ART_W; i++) {
    set(fr, i, 0, cols[(i + f) % cols.length]);
    set(fr, i, ART_H - 1, cols[(i + f + 2) % cols.length]);
  }
  for (let j = 1; j < ART_H - 1; j++) {
    set(fr, 0, j, cols[(j + f + 1) % cols.length]);
    set(fr, ART_W - 1, j, cols[(j + f + 3) % cols.length]);
  }
}

function twinkle(fr: Uint8Array, pts: [number, number][], f: number, cols = [WHITE, Y, C, M]) {
  pts.forEach(([x, y], i) => {
    if ((i + f) % 2 === 0 && fr[at(x, y)] === OFF) set(fr, x, y, cols[i % cols.length]);
  });
}

function ring(fr: Uint8Array, cx: number, cy: number, r: number, c: number) {
  for (let y = 0; y < ART_H; y++) {
    for (let x = 0; x < ART_W; x++) {
      const d = Math.hypot(x - cx, y - cy);
      if (Math.abs(d - r) < 0.65) set(fr, x, y, c);
    }
  }
}

// 1. Countdown 3, 2, 1, 2027! (5f)
const D3 = ['YYYYYY', '....YY', '..YYYY', '....YY', 'YYYYYY'];
const D2 = ['CCCCCC', '....CC', 'CCCCCC', 'CC....', 'CCCCCC'];
const D1 = ['..MM..', '.MMM..', '..MM..', '..MM..', 'MMMMMM'];
const Y2027 = [
  'YY..YY..YY..YYY',
  '.Y.Y..Y..Y....Y',
  'YY.Y..Y.YY...Y.',
  'Y..Y..Y.Y...Y..',
  'YY..YY..YY..Y..',
];

function countdown2027(f: number, fr: Uint8Array) {
  border(fr, f, [Y, C, M, WHITE]);
  if (f === 0) put(fr, D3, 7, 7);
  else if (f === 1) put(fr, D2, 7, 7);
  else if (f === 2) put(fr, D1, 7, 7);
  else if (f === 3) put(fr, Y2027, 2, 7);
  else {
    put(fr, Y2027, 2, 7);
    twinkle(fr, [[3, 3], [9, 3], [16, 3], [4, 15], [10, 16], [16, 15]], 0, [WHITE, Y, M, C]);
  }
}

// 2. Fireworks burst (5f)
function fireworkBurst(f: number, fr: Uint8Array) {
  const cx = 10, cy = 8;
  if (f === 0) {
    set(fr, cx, 17, Y); set(fr, cx, 16, WHITE); set(fr, cx, 15, Y);
  } else if (f === 1) {
    set(fr, cx, 12, Y); set(fr, cx, 11, WHITE); set(fr, cx, 10, WHITE);
  } else {
    const r = (f - 1) * 2.5;
    const cols = [Y, M, C, WHITE, R];
    for (let k = 0; k < 12; k++) {
      const a = (k * Math.PI * 2) / 12;
      const x = Math.round(cx + Math.cos(a) * r);
      const y = Math.round(cy + Math.sin(a) * r);
      set(fr, x, y, cols[(k + f) % cols.length]);
      if (f === 2 || f === 3) {
        set(fr, Math.round(cx + Math.cos(a) * (r * 0.55)), Math.round(cy + Math.sin(a) * (r * 0.55)), WHITE);
      }
    }
    if (f === 2) set(fr, cx, cy, WHITE);
  }
}

// 3. Twin fireworks (4f)
function twinFireworks(f: number, fr: Uint8Array) {
  const bursts: [number, number, number, number][] = [
    [6, 6, f, M],
    [14, 12, (f + 2) % 4, C],
  ];
  for (const [cx, cy, phase, col] of bursts) {
    const r = 1 + phase * 1.6;
    for (let k = 0; k < 8; k++) {
      const a = (k * Math.PI * 2) / 8 + phase * 0.2;
      set(fr, Math.round(cx + Math.cos(a) * r), Math.round(cy + Math.sin(a) * r), k % 2 ? col : Y);
    }
    if (phase < 2) set(fr, cx, cy, WHITE);
  }
}

// 4. Champagne pop! (5f)
const BOTTLE = [
  '..YY..',
  '..GG..',
  '.GGGG.',
  'GGGGGG',
  'GGYYGG',
  'GGGGGG',
  'GGGGGG',
  'GGGGGG',
];

function champagnePop(f: number, fr: Uint8Array) {
  put(fr, BOTTLE, 7, 11);
  if (f === 0) {
    fillRect(fr, 9, 9, 2, 2, O);
  } else {
    const corkY = Math.max(1, 9 - f * 2);
    fillRect(fr, 9, corkY, 2, 2, O);
    // Spraying golden & white bubbles
    for (let k = 0; k < f * 2 + 2; k++) {
      const dx = ((k % 5) - 2) * (f > 2 ? 2 : 1);
      const dy = 1 + (k % (f * 2 + 1));
      set(fr, 9 + dx, 10 - dy, k % 2 ? WHITE : Y);
    }
  }
}

// 5. Clinking champagne glasses (4f)
const GLASS = [
  'CCCC',
  'CYYC',
  'CYYC',
  '.CC.',
  '..C.',
  '..C.',
  '.CCC',
];

function clinkingGlasses(f: number, fr: Uint8Array) {
  const gap = f === 1 || f === 2 ? 0 : 2;
  put(fr, GLASS, 5 - gap / 2, 8);
  put(fr, GLASS, 11 + gap / 2, 8);
  if (f === 1 || f === 2) {
    // Clink starburst between glasses
    set(fr, 9, 6, Y); set(fr, 10, 6, WHITE);
    set(fr, 8, 5, WHITE); set(fr, 11, 5, Y);
    set(fr, 9, 4, Y); set(fr, 10, 4, Y);
  }
  twinkle(fr, [[2, 4], [17, 4], [3, 15], [16, 15]], f, [Y, WHITE]);
}

// 6. Midnight ball drop (5f)
function ballDrop(f: number, fr: Uint8Array) {
  // Pole
  fillRect(fr, 9, 1, 2, 16, C);
  // Building base
  fillRect(fr, 4, 16, 12, 4, B);
  fillRect(fr, 6, 17, 8, 2, Y);
  // Descending glowing ball
  const cy = 3 + f * 3;
  fillRect(fr, 8, cy - 1, 4, 4, f % 2 ? WHITE : Y);
  set(fr, 9, cy, M); set(fr, 10, cy + 1, C);
  if (f === 4) {
    twinkle(fr, [[3, 4], [16, 4], [2, 10], [17, 10], [5, 13], [14, 13]], 0, [Y, M, C, WHITE]);
  }
}

// 7. Clock striking midnight (5f)
function clockMidnight(f: number, fr: Uint8Array) {
  ring(fr, 9.5, 9.5, 7.5, Y);
  set(fr, 9, 2, WHITE); set(fr, 10, 2, WHITE);
  set(fr, 9, 17, WHITE); set(fr, 2, 9, WHITE); set(fr, 17, 9, WHITE);
  // Hour hand fixed at 12
  for (let y = 5; y <= 9; y++) set(fr, 9, y, WHITE);
  // Minute hand sweeping to 12
  const angles = [-1.2, -0.8, -0.4, 0, 0];
  const a = angles[f] - Math.PI / 2;
  for (let r = 1; r <= 6; r++) {
    set(fr, Math.round(9.5 + Math.cos(a) * r), Math.round(9.5 + Math.sin(a) * r), f === 4 ? R : C);
  }
  set(fr, 9, 9, R);
  if (f === 4) border(fr, 0, [Y, WHITE, M, C]);
}

// 8. Spinning disco ball (4f)
function discoBallShort(f: number, fr: Uint8Array) {
  fillRect(fr, 9, 0, 2, 4, WHITE);
  const cols = [C, M, Y, WHITE, P];
  for (let y = 4; y <= 14; y++) {
    for (let x = 4; x <= 15; x++) {
      if (Math.hypot(x - 9.5, y - 9) <= 5.2) {
        set(fr, x, y, cols[(x + y + f) % cols.length]);
      }
    }
  }
  // Light beams shooting out
  const rays: [number, number][] = [[1, 3], [18, 3], [1, 15], [18, 15], [2, 9], [17, 9], [9, 18]];
  rays.forEach(([x, y], i) => set(fr, x, y, (i + f) % 2 ? WHITE : cols[(i + f) % cols.length]));
}

// 9. Confetti shower (4f)
function confettiShort(f: number, fr: Uint8Array) {
  const cols = [R, Y, G, C, M, P, WHITE];
  for (let i = 0; i < 28; i++) {
    const x = (i * 7 + (f % 2)) % ART_W;
    const y = (i * 3 + f * 5) % ART_H;
    set(fr, x, y, cols[i % cols.length]);
  }
}

// 10. Rising party balloons (5f)
const BALLOON = [
  '.CC.',
  'CCCC',
  'CCCC',
  '.CC.',
  '..W.',
  '..W.',
];

function balloonsRisingShort(f: number, fr: Uint8Array) {
  const b1 = BALLOON.map((r) => r.replace(/C/g, 'M'));
  const b2 = BALLOON.map((r) => r.replace(/C/g, 'Y'));
  const b3 = BALLOON.map((r) => r.replace(/C/g, 'C'));
  put(fr, b1, 2, 13 - f * 2);
  put(fr, b2, 8, 15 - f * 2);
  put(fr, b3, 14, 12 - f * 2);
  twinkle(fr, [[6, 3], [13, 4], [1, 8], [18, 9]], f);
}

// 11. Sparkling 2027 (4f)
function sparkling2027(f: number, fr: Uint8Array) {
  const cols = [Y, C, M, WHITE];
  border(fr, f, cols);
  const c = cols[f % cols.length];
  Y2027.forEach((row, dy) => {
    for (let dx = 0; dx < row.length; dx++) {
      if (row[dx] !== '.') set(fr, 2 + dx, 7 + dy, (dx + f) % 3 === 0 ? WHITE : c);
    }
  });
  twinkle(fr, [[3, 3], [10, 3], [16, 3], [4, 15], [15, 15]], f);
}

// 12. Party popper burst (4f)
function partyPopper(f: number, fr: Uint8Array) {
  // Cone at bottom-left pointing top-right
  for (let i = 0; i < 6; i++) {
    fillRect(fr, 2 + i, 17 - i, 2, 2, i % 2 ? Y : M);
  }
  const cols = [R, Y, G, C, M, WHITE];
  if (f >= 1) {
    for (let k = 0; k < f * 5; k++) {
      const x = 8 + ((k * 3 + f) % 11);
      const y = 11 - ((k * 2 + f * 2) % 10);
      set(fr, x, y, cols[k % cols.length]);
    }
  }
}

// 13. Starburst celebration (4f)
function starburstShort(f: number, fr: Uint8Array) {
  const cx = 9.5, cy = 9.5;
  const cols = [Y, WHITE, C, M];
  for (let r = 1; r <= 8; r++) {
    const c = cols[(r + f) % cols.length];
    for (let k = 0; k < 8; k++) {
      const a = (k * Math.PI) / 4 + f * 0.15;
      set(fr, Math.round(cx + Math.cos(a) * r), Math.round(cy + Math.sin(a) * r), c);
    }
  }
  fillRect(fr, 9, 9, 2, 2, WHITE);
}

// 14. Sparkler fizzing (4f)
function sparklerShort(f: number, fr: Uint8Array) {
  // Stick
  for (let y = 10; y < 19; y++) set(fr, 10, y, O);
  // Bright core
  fillRect(fr, 9, 7, 3, 3, WHITE);
  // Flying sparks
  const dirs: [number, number][] = [
    [-4, -3], [4, -3], [-5, 0], [5, 0], [-3, 3], [3, 3], [0, -5], [-2, -5], [2, -5], [-4, -1], [4, -1],
  ];
  dirs.forEach(([dx, dy], i) => {
    const scale = (i + f) % 2 === 0 ? 1 : 0.6;
    set(fr, Math.round(10 + dx * scale), Math.round(8 + dy * scale), i % 2 ? Y : WHITE);
  });
}

// 15. Golden hourglass flipping (5f)
function hourglassShort(f: number, fr: Uint8Array) {
  fillRect(fr, 4, 2, 12, 2, Y);
  fillRect(fr, 4, 16, 12, 2, Y);
  for (let dy = 0; dy < 6; dy++) {
    const w = 10 - dy * 2;
    const x = 5 + dy;
    set(fr, x, 4 + dy, C); set(fr, x + w - 1, 4 + dy, C);
    set(fr, x, 15 - dy, C); set(fr, x + w - 1, 15 - dy, C);
  }
  // Top sand shrinks, bottom sand grows
  const topRows = 4 - f;
  for (let r = 0; r < topRows; r++) fillRect(fr, 6 + (3 - r), 8 - r, 2 + r * 2, 1, Y);
  for (let r = 0; r <= f; r++) fillRect(fr, 5 + (4 - r), 15 - r, 10 - (4 - r) * 2, 1, Y);
  if (f < 4) { set(fr, 9, 10, WHITE); set(fr, 10, 11, Y); }
}

// 16. City skyline & fireworks (4f)
function skylineFireworks(f: number, fr: Uint8Array) {
  // Buildings
  const bldgs: [number, number, number][] = [[0, 12, 4], [5, 10, 4], [10, 13, 4], [15, 11, 5]];
  for (const [x, top, w] of bldgs) {
    fillRect(fr, x, top, w, ART_H - top, B);
    for (let wy = top + 1; wy < ART_H - 1; wy += 2) {
      set(fr, x + 1, wy, (wy + f) % 3 === 0 ? Y : WHITE);
      if (w > 3) set(fr, x + w - 2, wy, Y);
    }
  }
  // Fireworks above
  const fx = [4, 10, 16, 7][f];
  const fy = [4, 3, 5, 4][f];
  const col = [M, Y, C, R][f];
  set(fr, fx, fy, WHITE);
  for (const [dx, dy] of [[-2, 0], [2, 0], [0, -2], [0, 2], [-1, -1], [1, -1], [-1, 1], [1, 1]]) {
    set(fr, fx + dx, fy + dy, col);
  }
}

// 17. Neon dance floor (4f)
function danceFloorShort(f: number, fr: Uint8Array) {
  const cols = [M, C, Y, P, G, R];
  for (let gy = 0; gy < 5; gy++) {
    for (let gx = 0; gx < 5; gx++) {
      const c = cols[(gx + gy * 2 + f) % cols.length];
      fillRect(fr, gx * 4, gy * 4, 3, 3, c);
    }
  }
}

// 18. Shooting stars (5f)
function shootingStarsShort(f: number, fr: Uint8Array) {
  twinkle(fr, [[2, 16], [8, 17], [15, 15], [3, 6], [17, 10]], f, [WHITE, C]);
  const sx = 2 + f * 3;
  const sy = 2 + f * 2;
  set(fr, sx, sy, WHITE);
  set(fr, sx - 1, sy - 1, Y);
  set(fr, sx - 2, sy - 2, C);
  const sx2 = 16 - f * 3;
  const sy2 = 5 + f * 2;
  set(fr, sx2, sy2, WHITE);
  set(fr, sx2 + 1, sy2 - 1, M);
  set(fr, sx2 + 2, sy2 - 2, P);
}

export const SHORT_NEWYEAR: CurtainExample[] = [
  { id: 'c-ny-s-countdown', theme: 'newyear', name: 'Countdown 3, 2, 1, 2027!', animated: true, fps: 2, frames: () => anim(5, countdown2027) },
  { id: 'c-ny-s-firework', theme: 'newyear', name: 'Firework burst (short)', animated: true, fps: 3, frames: () => anim(5, fireworkBurst) },
  { id: 'c-ny-s-twin-fw', theme: 'newyear', name: 'Twin fireworks', animated: true, fps: 3, frames: () => anim(4, twinFireworks) },
  { id: 'c-ny-s-champagne', theme: 'newyear', name: 'Champagne pop! (short)', animated: true, fps: 3, frames: () => anim(5, champagnePop) },
  { id: 'c-ny-s-clink', theme: 'newyear', name: 'Clinking champagne glasses', animated: true, fps: 2, frames: () => anim(4, clinkingGlasses) },
  { id: 'c-ny-s-ball-drop', theme: 'newyear', name: 'Midnight ball drop (short)', animated: true, fps: 2, frames: () => anim(5, ballDrop) },
  { id: 'c-ny-s-clock', theme: 'newyear', name: 'Clock striking midnight', animated: true, fps: 2, frames: () => anim(5, clockMidnight) },
  { id: 'c-ny-s-disco', theme: 'newyear', name: 'Spinning disco ball (short)', animated: true, fps: 3, frames: () => anim(4, discoBallShort) },
  { id: 'c-ny-s-confetti', theme: 'newyear', name: 'Confetti shower (short)', animated: true, fps: 3, frames: () => anim(4, confettiShort) },
  { id: 'c-ny-s-balloons', theme: 'newyear', name: 'Rising balloons (short)', animated: true, fps: 3, frames: () => anim(5, balloonsRisingShort) },
  { id: 'c-ny-s-2027', theme: 'newyear', name: 'Sparkling 2027', animated: true, fps: 3, frames: () => anim(4, sparkling2027) },
  { id: 'c-ny-s-popper', theme: 'newyear', name: 'Party popper burst', animated: true, fps: 3, frames: () => anim(4, partyPopper) },
  { id: 'c-ny-s-starburst', theme: 'newyear', name: 'Starburst celebration', animated: true, fps: 3, frames: () => anim(4, starburstShort) },
  { id: 'c-ny-s-sparkler', theme: 'newyear', name: 'Sparkler fizzing (short)', animated: true, fps: 4, frames: () => anim(4, sparklerShort) },
  { id: 'c-ny-s-hourglass', theme: 'newyear', name: 'Golden hourglass (short)', animated: true, fps: 2, frames: () => anim(5, hourglassShort) },
  { id: 'c-ny-s-skyline', theme: 'newyear', name: 'Skyline fireworks (short)', animated: true, fps: 3, frames: () => anim(4, skylineFireworks) },
  { id: 'c-ny-s-dancefloor', theme: 'newyear', name: 'Neon dance floor (short)', animated: true, fps: 3, frames: () => anim(4, danceFloorShort) },
  { id: 'c-ny-s-shooting', theme: 'newyear', name: 'Shooting stars (short)', animated: true, fps: 3, frames: () => anim(5, shootingStarsShort) },
];
