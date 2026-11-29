/**
 * Hello Fairy wire format: every command and reply is `AA TYPE LEN payload... SUM`,
 * where SUM is the low byte of the sum of every earlier byte.
 */
export const HEADER = 0xaa;

export function frame(type: number, payload: ArrayLike<number> = []): Uint8Array {
  const out = new Uint8Array(payload.length + 4);
  out[0] = HEADER;
  out[1] = type & 0xff;
  out[2] = payload.length & 0xff;
  out.set(Array.from(payload, (b) => b & 0xff), 3);
  let sum = 0;
  for (let i = 0; i < out.length - 1; i++) sum += out[i];
  out[out.length - 1] = sum & 0xff;
  return out;
}

export interface Frame {
  type: number;
  payload: Uint8Array;
}

/** Splits a notification buffer into frames. Bytes that don't form a valid frame are skipped. */
export function parseFrames(data: Uint8Array): Frame[] {
  const frames: Frame[] = [];
  let i = 0;
  while (i + 4 <= data.length) {
    if (data[i] !== HEADER) {
      i++;
      continue;
    }
    const len = data[i + 2];
    const end = i + 3 + len;
    if (end >= data.length) break;
    let sum = 0;
    for (let j = i; j < end; j++) sum += data[j];
    if ((sum & 0xff) === data[end]) {
      frames.push({ type: data[i + 1], payload: data.slice(i + 3, end) });
      i = end + 1;
    } else {
      i++;
    }
  }
  return frames;
}

export function toHex(bytes: ArrayLike<number>): string {
  return Array.from(bytes, (b) => b.toString(16).padStart(2, '0')).join('').toUpperCase();
}

export function fromHex(hex: string): Uint8Array {
  const clean = hex.replace(/^0x/i, '').replace(/[^0-9a-f]/gi, '');
  if (clean.length % 2) throw new Error('Hex string must have an even number of digits');
  const out = new Uint8Array(clean.length / 2);
  for (let i = 0; i < out.length; i++) out[i] = parseInt(clean.slice(i * 2, i * 2 + 2), 16);
  return out;
}

export interface DeviceInfo {
  firmware?: string;
  model?: string;
  raw: string;
}

/**
 * Parses the reply to command 0x00. Observed replies are ASCII firmware followed by the model,
 * e.g. "3.2.3PBESL14" from a star string. Extra binary bytes are kept in `raw`.
 */
export function parseDeviceInfo(payload: Uint8Array): DeviceInfo {
  let ascii = '';
  for (const b of payload) {
    if (b < 0x20 || b > 0x7e) break;
    ascii += String.fromCharCode(b);
  }
  const m = /^(\d+\.\d+\.\d+)(.*)$/.exec(ascii);
  return {
    firmware: m?.[1],
    model: m ? m[2] || undefined : ascii || undefined,
    raw: toHex(payload),
  };
}
