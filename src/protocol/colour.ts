/**
 * The lights take one byte per pixel: hue / 2 (0-179), 0xFF white, 0xFE off.
 * There is no per-pixel brightness, so "dark" colours can only be shown as off.
 */
export const OFF = 0xfe;
export const WHITE = 0xff;
export const MAX_HUE_BYTE = 179;

export type RGB = [number, number, number];

export function rgbToHsv(r: number, g: number, b: number): [number, number, number] {
  const rn = r / 255, gn = g / 255, bn = b / 255;
  const max = Math.max(rn, gn, bn), min = Math.min(rn, gn, bn);
  const d = max - min;
  let h = 0;
  if (d) {
    if (max === rn) h = ((gn - bn) / d) % 6;
    else if (max === gn) h = (bn - rn) / d + 2;
    else h = (rn - gn) / d + 4;
    h *= 60;
    if (h < 0) h += 360;
  }
  return [h, max ? d / max : 0, max];
}

export function hsvToRgb(h: number, s: number, v: number): RGB {
  const c = v * s;
  const x = c * (1 - Math.abs(((h / 60) % 2) - 1));
  const m = v - c;
  const [r, g, b] =
    h < 60 ? [c, x, 0] : h < 120 ? [x, c, 0] : h < 180 ? [0, c, x] : h < 240 ? [0, x, c] : h < 300 ? [x, 0, c] : [c, 0, x];
  return [Math.round((r + m) * 255), Math.round((g + m) * 255), Math.round((b + m) * 255)];
}

export interface ColourThresholds {
  /** Pixels darker than this (0-1) become off. */
  offBelow: number;
  /** Pixels less saturated than this (0-1) become white. */
  whiteBelow: number;
}

export const DEFAULT_THRESHOLDS: ColourThresholds = { offBelow: 0.15, whiteBelow: 0.2 };

export function rgbToByte(r: number, g: number, b: number, t: ColourThresholds = DEFAULT_THRESHOLDS): number {
  const [h, s, v] = rgbToHsv(r, g, b);
  if (v < t.offBelow) return OFF;
  if (s < t.whiteBelow) return WHITE;
  return hueToByte(h);
}

export function hueToByte(hue: number): number {
  return Math.min(Math.round((((hue % 360) + 360) % 360) / 2), MAX_HUE_BYTE);
}

export function byteToRgb(byte: number): RGB {
  if (byte === OFF) return [0, 0, 0];
  if (byte === WHITE) return [255, 255, 255];
  return hsvToRgb(Math.min(byte, MAX_HUE_BYTE) * 2, 1, 1);
}

export function byteToCss(byte: number): string {
  const [r, g, b] = byteToRgb(byte);
  return `rgb(${r},${g},${b})`;
}

export function cssToByte(hex: string): number {
  const h = hex.replace('#', '');
  return rgbToByte(parseInt(h.slice(0, 2), 16), parseInt(h.slice(2, 4), 16), parseInt(h.slice(4, 6), 16));
}

/** Handy palette of evenly spaced hues plus white and off. */
export const PALETTE: number[] = [0, 8, 15, 22, 30, 45, 60, 75, 90, 105, 120, 135, 150, 165, WHITE, OFF];
