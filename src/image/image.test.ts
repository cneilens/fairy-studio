import { describe, expect, it } from 'vitest';
import { CURTAIN_EXAMPLES, STAR_EXAMPLES, THEMES } from '../examples';
import { toStrandOrder } from '../protocol/tree';

import { DEFAULT_CONVERT, convertPixels, placement } from './convert';
import { DEFAULT_PATTERN, PATTERN_KINDS, PatternKind, TREE_KINDS, generatePattern } from './patterns';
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

describe('tree patterns', () => {
  const tree = { topper: 24, strands: 9, perStrand: 40, topperFirst: true, strandOrder: 'down' as const };
  it('covers all 384 LEDs for every tree style', () => {
    for (const kind of TREE_KINDS) {
      const frames = generatePattern({ ...DEFAULT_PATTERN, kind }, 384, tree);
      expect(frames.length, kind).toBeGreaterThan(1);
      for (const f of frames) expect(f.length).toBe(384);
    }
  });
  it('keeps the star lit in the first colour while drops fall', () => {
    const [f] = generatePattern({ ...DEFAULT_PATTERN, kind: 'cascade', colours: [WHITE, 0] }, 384, tree);
    expect(Array.from(f.slice(0, 24)).every((b) => b === WHITE)).toBe(true);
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
      for (const list of [CURTAIN_EXAMPLES, STAR_EXAMPLES]) {
        const mine = list.filter((e) => e.theme === t);
        expect(mine.some((e) => e.animated) && mine.some((e) => !e.animated), t).toBe(true);
        expect(mine.length, t).toBeGreaterThanOrEqual(10);
      }
      const curtain = CURTAIN_EXAMPLES.filter((e) => e.theme === t);
      expect(curtain.filter((e) => e.animated).length, `${t} animated`).toBeGreaterThanOrEqual(20);
      expect(curtain.filter((e) => !e.animated).length, `${t} still`).toBeGreaterThanOrEqual(20);
    }
  });
  it('has 20 still and 20 animated Christmas star patterns, and every animation moves the strands', () => {
    const tree = { topper: 24, strands: 9, perStrand: 40, topperFirst: true, strandOrder: 'down' as const };
    const xmas = STAR_EXAMPLES.filter((e) => e.theme === 'christmas');
    expect(xmas.filter((e) => e.animated).length).toBeGreaterThanOrEqual(20);
    expect(xmas.filter((e) => !e.animated).length).toBeGreaterThanOrEqual(20);
    for (const e of STAR_EXAMPLES.filter((x) => x.animated)) {
      const strands = e.frames(tree).map((f) => toStrandOrder(tree, f).join());
      expect(strands.some((f) => f !== strands[0]), `${e.id} strands move`).toBe(true);
    }
  });
  it('builds every star example for the 384-LED tree', () => {
    const tree = { topper: 24, strands: 9, perStrand: 40, topperFirst: true, strandOrder: 'down' as const };
    for (const e of STAR_EXAMPLES) {
      const frames = e.frames(tree);
      expect(frames.length > 1, e.id).toBe(e.animated);
      for (const f of frames) expect(f.length).toBe(384);
    }
  });
});
