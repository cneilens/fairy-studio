import { OFF, WHITE } from '../protocol/colour';

export const PATTERN_KINDS = {
  chase: 'Chase – blocks of colour run along the string',
  stripes: 'Stripes – repeating bands that scroll',
  rainbow: 'Rainbow – a moving hue gradient',
  twinkle: 'Twinkle – random lights blink on and off',
  alternate: 'Alternate – two sets of lights swap',
  cycle: 'Colour cycle – the whole string steps through colours',
  comet: 'Comet – a bright head with a shifting tail',
  fill: 'Fill – colours pour in, then drain',
} as const;
export type PatternKind = keyof typeof PATTERN_KINDS;

export interface PatternSpec {
  kind: PatternKind;
  /** Hue bytes to use, in order. */
  colours: number[];
  /** Band, block or tail length in LEDs. */
  size: number;
  /** Twinkle: share of LEDs lit (0-1). */
  density: number;
  /** Number of frames in one loop (some kinds derive their own). */
  frames: number;
  reverse: boolean;
  seed: number;
}

export const DEFAULT_PATTERN: PatternSpec = {
  kind: 'chase',
  colours: [0, 60, 120, WHITE],
  size: 3,
  density: 0.3,
  frames: 24,
  reverse: false,
  seed: 1,
};

function rng(seed: number) {
  let s = seed >>> 0 || 1;
  return () => {
    s ^= s << 13;
    s ^= s >>> 17;
    s ^= s << 5;
    return (s >>> 0) / 0xffffffff;
  };
}

const mod = (a: number, n: number) => ((a % n) + n) % n;

/** Builds one loop of a pattern for a string of `count` LEDs. */
export function generatePattern(spec: PatternSpec, count: number): Uint8Array[] {
  const cols = spec.colours.length ? spec.colours : [0];
  const size = Math.max(1, Math.round(spec.size));
  const dir = spec.reverse ? -1 : 1;
  const frames: Uint8Array[] = [];
  const blank = () => new Uint8Array(count).fill(OFF);
  const n = Math.max(1, Math.round(spec.frames));

  switch (spec.kind) {
    case 'stripes': {
      const period = size * cols.length;
      for (let f = 0; f < period; f++) {
        const fr = blank();
        for (let i = 0; i < count; i++) fr[i] = cols[Math.floor(mod(i - dir * f, period) / size)];
        frames.push(fr);
      }
      break;
    }
    case 'chase': {
      const period = size * 2 * cols.length;
      for (let f = 0; f < period; f++) {
        const fr = blank();
        for (let i = 0; i < count; i++) {
          const p = mod(i - dir * f, period);
          if (p % (size * 2) < size) fr[i] = cols[Math.floor(p / (size * 2))];
        }
        frames.push(fr);
      }
      break;
    }
    case 'rainbow': {
      for (let f = 0; f < n; f++) {
        const fr = blank();
        for (let i = 0; i < count; i++) fr[i] = Math.floor(mod((i * 180) / Math.max(size * 6, 1) - (dir * f * 180) / n, 180));
        frames.push(fr);
      }
      break;
    }
    case 'twinkle': {
      const r = rng(spec.seed);
      for (let f = 0; f < n; f++) {
        const fr = blank();
        for (let i = 0; i < count; i++) if (r() < spec.density) fr[i] = cols[Math.floor(r() * cols.length)];
        frames.push(fr);
      }
      break;
    }
    case 'alternate': {
      const a = cols[0], b = cols[1 % cols.length];
      for (let f = 0; f < 2; f++) {
        const fr = blank();
        for (let i = 0; i < count; i++) fr[i] = (Math.floor(i / size) + f) % 2 ? b : a;
        frames.push(fr);
      }
      break;
    }
    case 'cycle': {
      for (const c of cols) frames.push(new Uint8Array(count).fill(c));
      break;
    }
    case 'comet': {
      const head = cols[0];
      const tail = cols.slice(1).length ? cols.slice(1) : [head];
      const len = size + 1;
      for (let f = 0; f < count + len; f++) {
        const fr = blank();
        for (let t = 0; t < len; t++) {
          const pos = f - t;
          if (pos < 0 || pos >= count) continue;
          const idx = spec.reverse ? count - 1 - pos : pos;
          fr[idx] = t === 0 ? head : tail[Math.min(tail.length - 1, Math.floor(((t - 1) * tail.length) / size))];
        }
        frames.push(fr);
      }
      break;
    }
    case 'fill': {
      const steps = Math.ceil(count / size);
      for (const c of cols) {
        for (let s = 0; s <= steps; s++) {
          const fr = blank();
          for (let i = 0; i < Math.min(count, s * size); i++) fr[spec.reverse ? count - 1 - i : i] = c;
          frames.push(fr);
        }
      }
      break;
    }
  }
  return frames;
}
