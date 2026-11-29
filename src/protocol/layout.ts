/** How x/y positions on the picture map to LED numbers on the string. */
export interface Layout {
  width: number;
  height: number;
  /** `column`: LEDs run down each column then move right (the common curtain wiring). */
  order: 'column' | 'row';
  /** Alternate columns (or rows) run in the opposite direction. */
  serpentine: boolean;
  flipX: boolean;
  flipY: boolean;
}

export const DEFAULT_CURTAIN_LAYOUT: Layout = {
  width: 40,
  height: 20,
  order: 'column',
  serpentine: false,
  flipX: false,
  flipY: false,
};

export const GRID_PRESETS: { label: string; width: number; height: number }[] = [
  { label: '40 × 20 (800 LEDs)', width: 40, height: 20 },
  { label: '20 × 20 (400 LEDs)', width: 20, height: 20 },
  { label: '30 × 30 (900 LEDs)', width: 30, height: 30 },
  { label: '32 × 14 (448 LEDs)', width: 32, height: 14 },
  { label: '60 × 6 (360 LEDs)', width: 60, height: 6 },
  { label: '100 × 6 (600 LEDs)', width: 100, height: 6 },
];

export function ledIndex(l: Layout, x: number, y: number): number {
  let px = l.flipX ? l.width - 1 - x : x;
  let py = l.flipY ? l.height - 1 - y : y;
  if (l.order === 'column') {
    if (l.serpentine && px % 2 === 1) py = l.height - 1 - py;
    return px * l.height + py;
  }
  if (l.serpentine && py % 2 === 1) px = l.width - 1 - px;
  return py * l.width + px;
}

/** Converts a row-major picture (index y * width + x) into LED order for sending. */
export function toLedOrder(l: Layout, picture: ArrayLike<number>): Uint8Array {
  const out = new Uint8Array(l.width * l.height);
  for (let y = 0; y < l.height; y++) for (let x = 0; x < l.width; x++) out[ledIndex(l, x, y)] = picture[y * l.width + x];
  return out;
}
