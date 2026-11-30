import { describe, expect, it } from 'vitest';
import { CURTAIN_EXAMPLES, THEMES } from '../examples';

import { DEFAULT_CONVERT, convertPixels, placement } from './convert';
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

describe('examples', () => {
  it('builds every curtain example at 20×20 with unique ids and enough designs per theme', () => {
    expect(new Set(CURTAIN_EXAMPLES.map((e) => e.id)).size).toBe(CURTAIN_EXAMPLES.length);
    for (const e of CURTAIN_EXAMPLES) {
      const frames = e.frames();
      expect(frames.length > 1, e.id).toBe(e.animated);
      for (const f of frames) expect(f.length).toBe(400);
    }
    for (const t of Object.keys(THEMES)) {
      const curtain = CURTAIN_EXAMPLES.filter((e) => e.theme === t);
      expect(curtain.filter((e) => e.animated).length, `${t} animated`).toBeGreaterThanOrEqual(20);
      expect(curtain.filter((e) => !e.animated).length, `${t} still`).toBeGreaterThanOrEqual(20);
    }
  });

});
