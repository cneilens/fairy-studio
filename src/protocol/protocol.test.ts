import { describe, expect, it } from 'vitest';
import { fromHex, frame, parseDeviceInfo, parseFrames, toHex } from './frame';
import {
  Direction,
  PicKind,
  SMALL_PACKET,
  SMALL_PACKET_DELAY_MS,
  diff,
  fitFrames,
  ledsPerPacket,
  livePixels,
  parseStatus,
  picParam,
  sceneSpeed,
  parseTopper,
  topperMode,
  runStored,
  storedFps,
  storedSpeedFor,
  pixelPackets,
  power,
  scene,
  solidHsv,
  textSequence,
  uploadSequence,
} from './commands';
import { ledIndex, toLedOrder, DEFAULT_CURTAIN_LAYOUT } from './layout';
import { OFF, WHITE, rgbToByte, byteToRgb } from './colour';
import { TreeLayout, fitTree, inferTree, rotate, slide, strandIndex, toStrandOrder, topperIndex, treeCount, treePositions } from './tree';

// Golden packets were captured from the vendor app by github.com/yamatt/curtains (NOTES.md)
// and github.com/Craterbrain/fairy-lights (PROTOCOL.md), or from a real 8D1A star string.
describe('frames', () => {
  it('builds the device info request', () => expect(toHex(frame(0x00))).toBe('AA0000AA'));
  it('builds power packets', () => {
    expect(toHex(power(true))).toBe('AA020101AE');
    expect(toHex(power(false))).toBe('AA020100AD');
  });
  it('matches captured solid colours', () => {
    expect(toHex(solidHsv(0, 1000, 1000))).toBe('AA030701000003E803E88B');
    expect(toHex(solidHsv(0, 1000, 400))).toBe('AA030701000003E8019031');
    expect(toHex(solidHsv(240, 1000, 1000))).toBe('AA03070100F003E803E87B');
    expect(toHex(solidHsv(0, 0, 1000))).toBe('AA0307010000000003E8A0');
  });
  it('parses frames and rejects bad checksums', () => {
    const data = fromHex('AA000C332E322E33504245534C313485' + 'AA0100AC');
    const frames = parseFrames(data);
    expect(frames).toHaveLength(1);
    expect(frames[0].type).toBe(0);
  });
  it('decodes the star string device info reply', () => {
    const [f] = parseFrames(fromHex('AA000C332E322E33504245534C313485'));
    expect(parseDeviceInfo(f.payload)).toMatchObject({ firmware: '3.2.3', model: 'PBESL14' });
  });
});

describe('star on top', () => {
  it('maps animation speed to the stored-animation speed value measured on the star light', () => {
    // Counted on the light: speed 50 ≈ 0.45 changes/s, 75 ≈ 1/s, 85 ≈ 1.6/s.
    expect(storedFps(50)).toBeCloseTo(0.5, 1);
    expect(storedFps(75)).toBeCloseTo(1, 1);
    expect(storedFps(85)).toBeCloseTo(1.6, 1);
    expect(storedSpeedFor(1)).toBe(75);
    expect(storedSpeedFor(1000)).toBe(100);
    expect(storedSpeedFor(0.01)).toBe(1);
    expect(toHex(runStored(50, 100)[0].data)).toBe('AAD0040164320217');
  });
  it('can leave out the hue-mode step, which the star light rejects', () => {
    const f = [new Uint8Array(3).fill(0)];
    const kinds = (o: { hueModeStep?: boolean }) =>
      uploadSequence(f, { speed: 50, direction: Direction.Static, brightness: 100, ...o }).filter((s) => s.data[1] === 0xd0).map((s) => s.data[6]);
    expect(kinds({})).toEqual([6, 3, 0, 4, 1]);
    expect(kinds({ hueModeStep: false })).toEqual([3, 0, 4, 1]);
  });
  it('fits long animations to a frame limit and paces 20-byte uploads', () => {
    expect(fitFrames([0, 1, 2, 3], 5)).toEqual([0, 1, 2, 3]);
    expect(fitFrames([0, 1, 2, 3, 4, 5, 6, 7, 8, 9], 5)).toEqual([0, 2, 4, 6, 8]);
    expect(fitFrames([0, 1, 2], 1)).toEqual([0]);
    const steps = uploadSequence([new Uint8Array(10).fill(0)], { speed: 50, direction: Direction.Static, brightness: 100, maxPacket: SMALL_PACKET });
    const pixelDelays = steps.filter((s) => s.data[1] === 0xda).map((s) => s.delayMs);
    expect(pixelDelays).toEqual([SMALL_PACKET_DELAY_MS, SMALL_PACKET_DELAY_MS]);
  });
  it('sets and reads the topper mode', () => {
    expect(toHex(topperMode('off'))).toBe(toHex(frame(0xa5, [2])));
    expect(toHex(topperMode('warm'))).toBe(toHex(frame(0xa5, [0])));
    const [f] = parseFrames(fromHex('AAA5010151'));
    expect(parseTopper(f.payload)).toBe('colour');
  });
});

describe('scenes', () => {
  it('matches the scene command verified on a real curtain', () => expect(toHex(scene(5, 40, 50, 'wide'))).toBe('AA03040205019049'));
  it('builds the speed command', () => {
    expect(toHex(sceneSpeed(16))).toBe('AA0C0110C7');
    expect(toHex(sceneSpeed(0))).toBe(toHex(frame(0x0c, [1])));
  });
  it('parses the status reply', () => {
    const [f] = parseFrames(fromHex('AA010801FFFF0102050028E2'));
    expect(parseStatus(f.payload)).toEqual({ on: true, mode: 2, scene: 5, brightness: 40 });
  });
  it('encodes wide brightness', () => expect(toHex(scene(5, 100, 50, 'wide'))).toBe(toHex(frame(3, [2, 5, 0x03, 0xe8]))));
  it('encodes byte brightness and speed', () => expect(toHex(scene(2, 100, 100, 'bytes'))).toBe(toHex(frame(3, [2, 2, 255, 10]))));
});

describe('pictures', () => {
  it('matches the captured clear-and-edit commands', () => {
    expect(toHex(picParam(0, 100, 100, PicKind.NewStatic))).toBe('AAD0040064640349');
    expect(toHex(picParam(0, 100, 100, PicKind.Edit))).toBe('AAD0040064640046');
    expect(toHex(picParam(0, 100, 100, PicKind.Save))).toBe('AAD004006464044A');
    expect(toHex(picParam(0, 100, 100, PicKind.ShowStatic))).toBe('AAD0040064640147');
  });
  it('splits a 400-LED frame into the same packets as the vendor app', () => {
    const packets = pixelPackets(1, new Array(400).fill(0x3c));
    expect(packets).toHaveLength(6);
    expect(packets[0][2]).toBe(0xee);
    expect(toHex(packets[5])).toBe('AADA1001018B3C018C3C018D3C018E3C018F3C87');
  });
  it('fits 20-byte writes when needed', () => {
    expect(ledsPerPacket(20, true)).toBe(5);
    const packets = pixelPackets(1, new Array(12).fill(0), 20);
    expect(packets.every((p) => p.length <= 20)).toBe(true);
    expect(packets).toHaveLength(3);
  });
  it('builds the static picture sequence', () => {
    const steps = uploadSequence([new Uint8Array(400).fill(0x3c)], { speed: 100, direction: Direction.Static, brightness: 100 });
    const hex = steps.map((s) => toHex(s.data));
    expect(hex.slice(0, 3)).toEqual([toHex(picParam(0, 100, 100, PicKind.HueMode)), 'AAD0040064640349', 'AAD0040064640046']);
    expect(hex.slice(-2)).toEqual(['AAD004006464044A', 'AAD0040064640147']);
    expect(hex).toHaveLength(3 + 6 + 2);
  });
  it('builds the animation sequence with frame bookkeeping', () => {
    const f = new Uint8Array(4).fill(OFF);
    const hex = uploadSequence([f, f], { speed: 50, direction: Direction.Static, brightness: 100 }).map((s) => toHex(s.data));
    expect(hex).toContain(toHex(frame(0xd7, [1, 0])));
    expect(hex).toContain(toHex(frame(0xd7, [1, 2])));
    expect(hex).toContain(toHex(frame(0xd7, [2, 0])));
    expect(hex).toContain(toHex(frame(0xd7, [2, 2])));
    expect(hex.at(-1)).toBe(toHex(picParam(1, 100, 50, PicKind.RunAnimation)));
  });
});

describe('live pixels', () => {
  it('matches the captured single pixel', () => expect(toHex(livePixels([{ index: 0, colour: 0 }])[0])).toBe('AAD1030000007E'));
  it('batches five pixels per 20-byte packet', () => {
    const packets = livePixels(Array.from({ length: 11 }, (_, i) => ({ index: i, colour: WHITE })));
    expect(packets.map((p) => p.length)).toEqual([19, 19, 7]);
  });
  it('sends only changed pixels', () => {
    expect(diff([1, 2, 3], [1, 9, 3])).toEqual([{ index: 1, colour: 9 }]);
    expect(diff(undefined, [5])).toEqual([{ index: 0, colour: 5 }]);
  });
});

describe('text', () => {
  it('sends short text one character at a time', () => {
    const hex = textSequence('HI', { mode: 'left', speed: 50, brightness: 100, colours: [0] }).map((s) => toHex(s.data));
    expect(hex).toEqual([
      toHex(frame(0xd3, [3, 100, 50, OFF])),
      toHex(frame(0xd4, [21, 2, 0])),
      toHex(frame(0xd4, [1, 72, 0])),
      toHex(frame(0xd4, [2, 73, 0])),
    ]);
  });
  it('rejects characters the light cannot draw', () =>
    expect(() => textSequence('héllo', { mode: 'left', speed: 50, brightness: 100, colours: [0] })).toThrow());
});

describe('layout', () => {
  it('maps column-major like the curtain wiring', () => {
    expect(ledIndex(DEFAULT_CURTAIN_LAYOUT, 0, 0)).toBe(0);
    expect(ledIndex(DEFAULT_CURTAIN_LAYOUT, 0, 19)).toBe(19);
    expect(ledIndex(DEFAULT_CURTAIN_LAYOUT, 1, 0)).toBe(20);
  });
  it('handles serpentine and flips', () => {
    const l = { ...DEFAULT_CURTAIN_LAYOUT, width: 2, height: 3, serpentine: true };
    expect(ledIndex(l, 1, 0)).toBe(5);
    expect(ledIndex({ ...l, serpentine: false, flipX: true }, 0, 0)).toBe(3);
  });
  it('reorders a row-major picture', () => {
    const l = { ...DEFAULT_CURTAIN_LAYOUT, width: 2, height: 2 };
    expect(Array.from(toLedOrder(l, [1, 2, 3, 4]))).toEqual([1, 3, 2, 4]);
  });
});

describe('colour', () => {
  it('maps to hue bytes, white and off', () => {
    expect(rgbToByte(255, 0, 0)).toBe(0);
    expect(rgbToByte(0, 255, 0)).toBe(60);
    expect(rgbToByte(0, 0, 255)).toBe(120);
    expect(rgbToByte(250, 250, 250)).toBe(WHITE);
    expect(rgbToByte(10, 10, 10)).toBe(OFF);
  });
  it('round-trips hue bytes for previews', () => expect(byteToRgb(60)).toEqual([0, 255, 0]));
});

describe('tree layout', () => {
  const t = { topper: 24, strands: 9, perStrand: 40, topperFirst: true, strandOrder: 'down' as const };
  it('counts 384 LEDs and maps positions both ways', () => {
    const pos = treePositions(t);
    expect(treeCount(t)).toBe(384);
    expect(pos[0]).toEqual({ part: 'topper', i: 0 });
    expect(pos[24]).toEqual({ part: 'strand', strand: 0, depth: 0 });
    expect(strandIndex(t, 1, 0)).toBe(64);
    pos.forEach((p, i) => p.part === 'strand' && expect(strandIndex(t, p.strand, p.depth)).toBe(i));
  });
  it('sends only the strands, in wiring order', () => {
    const depthOf = (tt: TreeLayout) => treePositions(tt).map((p) => (p.part === 'topper' ? 255 : p.depth));
    const out = toStrandOrder(t, depthOf(t));
    expect(out.length).toBe(360);
    expect(Array.from(out.slice(0, 3))).toEqual([0, 1, 2]);
    const up = { ...t, strandOrder: 'up' as const };
    expect(Array.from(toStrandOrder(up, depthOf(up)).slice(0, 3))).toEqual([39, 38, 37]);
  });
  it('fits a pattern from 9 strands of 35 onto 9 strands of 25, keeping strands and relative height', () => {
    const big: TreeLayout = { topper: 24, strands: 9, perStrand: 35, topperFirst: true, strandOrder: 'down' };
    const small: TreeLayout = { ...big, perStrand: 25 };
    // Each light's colour is its strand number, plus 100 for the bottom half of the strand.
    const f = Uint8Array.from(treePositions(big), (p) => (p.part === 'topper' ? 200 : p.strand + (p.depth >= 17.5 ? 100 : 0)));
    const out = fitTree(big, small, f);
    expect(out.length).toBe(treeCount(small));
    treePositions(small).forEach((p, i) => {
      if (p.part === 'topper') expect(out[i]).toBe(200);
      else expect(out[i]).toBe(p.strand + (p.depth >= 12.5 ? 100 : 0));
    });
    expect(inferTree(treeCount(small))).toEqual(small);
    expect(inferTree(100)).toBeUndefined();
  });
  it('rotates colours round the strands and slides them down', () => {
    const small: TreeLayout = { topper: 2, strands: 3, perStrand: 2, topperFirst: true, strandOrder: 'down' };
    const f = Uint8Array.from(treePositions(small), (p) => (p.part === 'topper' ? 9 : p.strand * 10 + p.depth));
    const r = f.slice();
    rotate(small, r, 1);
    expect(Array.from(r)).toEqual([9, 9, 20, 21, 0, 1, 10, 11]);
    const d = f.slice();
    slide(small, d, 1);
    expect(Array.from(d)).toEqual([9, 9, 1, 0, 11, 10, 21, 20]);
  });
  it('handles zig-zag strands and a star wired last', () => {
    const z = { ...t, topperFirst: false, strandOrder: 'zigzag' as const };
    expect(strandIndex(z, 0, 0)).toBe(0);
    expect(strandIndex(z, 1, 0)).toBe(79);
    expect(topperIndex(z, 0)).toBe(360);
  });
});