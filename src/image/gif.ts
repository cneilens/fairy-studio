import { decompressFrames, parseGIF } from 'gifuct-js';

export interface DecodedFrame {
  canvas: HTMLCanvasElement;
  delayMs: number;
}

/** Decodes every frame of a GIF into full-size canvases, honouring frame disposal. Browser only. */
export async function decodeGif(file: Blob, maxFrames = 120): Promise<DecodedFrame[]> {
  const gif = parseGIF(await file.arrayBuffer());
  const frames = decompressFrames(gif, true);
  const w = gif.lsd.width, h = gif.lsd.height;
  const full = document.createElement('canvas');
  full.width = w;
  full.height = h;
  const ctx = full.getContext('2d')!;
  const patch = document.createElement('canvas');
  const pctx = patch.getContext('2d')!;
  const out: DecodedFrame[] = [];
  for (const f of frames.slice(0, maxFrames)) {
    const { left, top, width, height } = f.dims;
    const before = f.disposalType === 3 ? ctx.getImageData(0, 0, w, h) : undefined;
    patch.width = width;
    patch.height = height;
    pctx.putImageData(new ImageData(new Uint8ClampedArray(f.patch), width, height), 0, 0);
    ctx.drawImage(patch, left, top);
    const snap = document.createElement('canvas');
    snap.width = w;
    snap.height = h;
    snap.getContext('2d')!.drawImage(full, 0, 0);
    out.push({ canvas: snap, delayMs: Math.max(20, f.delay || 100) });
    if (f.disposalType === 2) ctx.clearRect(left, top, width, height);
    else if (before) ctx.putImageData(before, 0, 0);
  }
  return out;
}
