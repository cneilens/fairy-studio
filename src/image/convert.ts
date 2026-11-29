import { OFF, WHITE, hueToByte, rgbToHsv } from '../protocol/colour';

export interface ConvertOptions {
  width: number;
  height: number;
  /** `cover` crops to fill the grid, `contain` letterboxes with off pixels, `stretch` ignores aspect ratio. */
  fit: 'cover' | 'contain' | 'stretch';
  /** Pixels darker than this (0-1) become off. */
  offBelow: number;
  /** Pixels less saturated than this (0-1) become white. */
  whiteBelow: number;
  /** -1..1, applied before thresholding. */
  contrast: number;
  /** 0..2 multiplier applied to saturation before thresholding. */
  saturation: number;
  /** Spreads the on/off rounding error to neighbours, so gradients show as patterns of lit pixels. */
  dither: boolean;
  invert: boolean;
}

export const DEFAULT_CONVERT: Omit<ConvertOptions, 'width' | 'height'> = {
  fit: 'cover',
  offBelow: 0.18,
  whiteBelow: 0.22,
  contrast: 0.1,
  saturation: 1.2,
  dither: false,
  invert: false,
};

export interface Rgba {
  data: ArrayLike<number>;
  width: number;
  height: number;
}

/** Where the source image lands on the grid, in grid pixels. */
export function placement(srcW: number, srcH: number, w: number, h: number, fit: ConvertOptions['fit']) {
  if (fit === 'stretch') return { dx: 0, dy: 0, dw: w, dh: h };
  const scale = fit === 'cover' ? Math.max(w / srcW, h / srcH) : Math.min(w / srcW, h / srcH);
  const dw = srcW * scale, dh = srcH * scale;
  return { dx: (w - dw) / 2, dy: (h - dh) / 2, dw, dh };
}

/**
 * Converts an RGBA image that is already scaled to the grid size into hue bytes (row-major).
 * Kept free of DOM APIs so it can be unit tested.
 */
export function convertPixels(img: Rgba, o: ConvertOptions): Uint8Array {
  const { width: w, height: h } = img;
  const out = new Uint8Array(w * h);
  const values = new Float32Array(w * h);
  const hues = new Float32Array(w * h);
  const sats = new Float32Array(w * h);
  const k = Math.tan(((o.contrast + 1) * Math.PI) / 4);
  for (let i = 0; i < w * h; i++) {
    const a = img.data[i * 4 + 3] / 255;
    let [r, g, b] = [img.data[i * 4] * a, img.data[i * 4 + 1] * a, img.data[i * 4 + 2] * a];
    if (o.invert) [r, g, b] = [255 - r, 255 - g, 255 - b];
    const [hh, s, v] = rgbToHsv(r, g, b);
    hues[i] = hh;
    sats[i] = Math.min(1, s * o.saturation);
    values[i] = Math.max(0, Math.min(1, (v - 0.5) * k + 0.5));
  }
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      const i = y * w + x;
      // Anything below the off threshold counts as black, even when dithering.
      const v = values[i] < o.offBelow ? 0 : values[i];
      const lit = v > 0;
      if (o.dither) {
        // Floyd–Steinberg on brightness only: each pixel is either fully lit or off.
        const on = v >= 0.5;
        const err = v - (on ? 1 : 0);
        const spread = (dx: number, dy: number, f: number) => {
          const nx = x + dx, ny = y + dy;
          if (nx >= 0 && nx < w && ny < h) values[ny * w + nx] += err * f;
        };
        spread(1, 0, 7 / 16);
        spread(-1, 1, 3 / 16);
        spread(0, 1, 5 / 16);
        spread(1, 1, 1 / 16);
        out[i] = on ? (sats[i] < o.whiteBelow ? WHITE : hueToByte(hues[i])) : OFF;
      } else {
        out[i] = !lit ? OFF : sats[i] < o.whiteBelow ? WHITE : hueToByte(hues[i]);
      }
    }
  }
  return out;
}

/** Draws any image source onto a grid-sized canvas and converts it. Browser only. */
export function convertImage(
  src: CanvasImageSource & { width: number; height: number },
  o: ConvertOptions,
): Uint8Array {
  const canvas = document.createElement('canvas');
  canvas.width = o.width;
  canvas.height = o.height;
  const ctx = canvas.getContext('2d', { willReadFrequently: true })!;
  ctx.imageSmoothingEnabled = true;
  ctx.imageSmoothingQuality = 'high';
  ctx.fillStyle = '#000';
  ctx.fillRect(0, 0, o.width, o.height);
  const p = placement(src.width, src.height, o.width, o.height, o.fit);
  ctx.drawImage(src, p.dx, p.dy, p.dw, p.dh);
  const data = ctx.getImageData(0, 0, o.width, o.height);
  return convertPixels({ data: data.data, width: o.width, height: o.height }, o);
}

export function loadImage(file: Blob): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const url = URL.createObjectURL(file);
    const img = new Image();
    img.onload = () => resolve(img);
    img.onerror = () => reject(new Error('Could not read that image'));
    img.src = url;
  });
}
