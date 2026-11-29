import { describe, expect, it } from 'vitest';
import { DEFAULT_CONVERT, convertPixels, placement } from './convert';
import { DEFAULT_PATTERN, PATTERN_KINDS, PatternKind, generatePattern } from './patterns';
import { OFF, WHITE } from '../protocol/colour';

const img = (px: [number, number, number][], width: number) => ({
  width,
  height: px.length / width,
  data: px.flatMap(([r, g, b]) => [r, g, b, 255]),
});

describe('image conversion', () => {
  it('turns dark pixels off, grey pixels white and colours into hues', () => {
    const out = convertPixels(img([[0, 0, 0], [200, 200, 200], [255, 0, 0], [0, 0, 255]], 4), { ...DEFAULT_CONVERT, width: 4, height: 1 });
    expect(Array.from(out)).toEqual([OFF, WHITE, 0, 120]);
  });
  it('dithers a mid grey into a mix of lit and off pixels', () => {
    const grey = Array.from({ length: 16 }, () => [128, 128, 128] as [number, number, number]);
    const out = convertPixels(img(grey, 4), { ...DEFAULT_CONVERT, contrast: 0, width: 4, height: 4, dither: true });
    const lit = Array.from(out).filter((b) => b !== OFF).length;
    expect(lit).toBeGreaterThan(4);
    expect(lit).toBeLessThan(12);
  });
  it('places images by fit mode', () => {
    expect(placement(100, 50, 40, 20, 'cover')).toEqual({ dx: 0, dy: 0, dw: 40, dh: 20 });
    expect(placement(100, 100, 40, 20, 'contain')).toEqual({ dx: 10, dy: 0, dw: 20, dh: 20 });
    expect(placement(100, 100, 40, 20, 'cover').dw).toBe(40);
  });
});

describe('patterns', () => {
  it('generates every kind with the right length', () => {
    for (const kind of Object.keys(PATTERN_KINDS) as PatternKind[]) {
      const frames = generatePattern({ ...DEFAULT_PATTERN, kind }, 30);
      expect(frames.length, kind).toBeGreaterThan(0);
      for (const f of frames) expect(f.length).toBe(30);
    }
  });
  it('chases blocks along the string', () => {
    const [a, b] = generatePattern({ ...DEFAULT_PATTERN, kind: 'chase', colours: [0], size: 2 }, 6);
    expect(Array.from(a)).toEqual([0, 0, OFF, OFF, 0, 0]);
    expect(Array.from(b)).toEqual([OFF, 0, 0, OFF, OFF, 0]);
  });
  it('is repeatable for the same seed', () => {
    const spec = { ...DEFAULT_PATTERN, kind: 'twinkle' as const, seed: 42 };
    expect(generatePattern(spec, 20)).toEqual(generatePattern(spec, 20));
  });
});
