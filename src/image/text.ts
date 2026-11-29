import { OFF } from '../protocol/colour';

export interface TextRenderOptions {
  width: number;
  height: number;
  font: string;
  bold?: boolean;
  /** Hue byte per character (repeats), e.g. one value for a single colour. */
  colours: number[];
  background: number;
  /** Pixels moved per frame. */
  step: number;
  /** Treat anti-aliased edges above this alpha (0-1) as lit. */
  threshold: number;
}

/**
 * Renders text with any browser font into a strip, then slices it into scrolling frames
 * (right to left). Returns row-major hue-byte frames. Browser only.
 */
export function scrollingTextFrames(text: string, o: TextRenderOptions, maxFrames = 400): Uint8Array[] {
  const measure = document.createElement('canvas').getContext('2d')!;
  const weight = o.bold ? 'bold ' : '';
  // Size the font so capital letters fill about 70% of the height, then centre the capitals.
  measure.font = `${weight}100px ${o.font}`;
  const capAt100 = measure.measureText('H').actualBoundingBoxAscent || 70;
  const capPx = Math.max(5, Math.round(o.height * 0.7));
  const fontPx = Math.max(6, Math.round((capPx * 100) / capAt100));
  const font = `${weight}${fontPx}px ${o.font}`;
  measure.font = font;
  const baseline = Math.round((o.height + capPx) / 2);
  const chars = [...text];
  const widths = chars.map((c) => Math.ceil(measure.measureText(c).width));
  const textW = widths.reduce((a, b) => a + b, 0);
  const stripW = textW + o.width * 2;
  const strip = document.createElement('canvas');
  strip.width = stripW;
  strip.height = o.height;
  const ctx = strip.getContext('2d', { willReadFrequently: true })!;
  ctx.font = font;
  ctx.textBaseline = 'alphabetic';
  ctx.fillStyle = '#fff';
  const charAt = new Int16Array(stripW).fill(-1);
  let x = o.width;
  chars.forEach((c, i) => {
    ctx.fillText(c, x, baseline);
    for (let k = 0; k < widths[i]; k++) charAt[x + k] = i;
    x += widths[i];
  });
  const px = ctx.getImageData(0, 0, stripW, o.height).data;
  const colourAt = (sx: number) => {
    const i = charAt[sx];
    return o.colours.length ? o.colours[Math.max(0, i) % o.colours.length] : 0;
  };
  const frames: Uint8Array[] = [];
  for (let off = 0; off + o.width <= stripW && frames.length < maxFrames; off += Math.max(1, o.step)) {
    const f = new Uint8Array(o.width * o.height).fill(o.background ?? OFF);
    for (let y = 0; y < o.height; y++) {
      for (let fx = 0; fx < o.width; fx++) {
        const sx = off + fx;
        if (px[(y * stripW + sx) * 4 + 3] / 255 > o.threshold) f[y * o.width + fx] = colourAt(sx);
      }
    }
    frames.push(f);
  }
  return frames;
}
