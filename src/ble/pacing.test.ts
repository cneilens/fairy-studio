import { describe, expect, it } from 'vitest';
import { DEFAULT_PACKET_MS, liveFps, packetsPerFrame } from './lights';

describe('live animation pacing', () => {
  const all = (c: number) => new Uint8Array(315).fill(c);
  it('counts only the lights that change, wrapping from the last frame to the first', () => {
    const a = all(0), b = all(0);
    b[3] = 60;
    expect(packetsPerFrame([a, b])).toEqual([1, 1]);
    expect(packetsPerFrame([all(0), all(60)])).toEqual([63, 63]);
  });
  it('slows busy animations to an even speed Bluetooth can keep up with', () => {
    expect(liveFps([all(0), all(60)], 10)).toBeCloseTo(1000 / (63 * DEFAULT_PACKET_MS));
    const a = all(0), b = all(0);
    b[0] = 60;
    expect(liveFps([a, b], 10)).toBe(10);
    expect(liveFps([all(0), all(60)], 10, undefined, () => true)).toBe(10);
  });
});
