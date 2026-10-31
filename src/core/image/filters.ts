import type { FilterSettings } from '@/core/document/types';
import { boxBlur, type Raster } from '@/core/geometry/raster';

/**
 * Applies a colour treatment in place (PRD F12). Pure pixel math, so it runs in a worker and in
 * tests. Brightness and contrast are applied last, on top of the preset.
 */
export function applyFilter(raster: Raster, filter: FilterSettings): void {
  switch (filter.preset) {
    case 'gray':
      toGrayscale(raster);
      break;
    case 'bw':
      toBlackAndWhite(raster);
      break;
    case 'paper':
      flattenBackground(raster);
      // Ink a bit darker, paper a warm white, like a good photocopy.
      levels(raster, 0.08, 0.93, [1, 0.985, 0.95]);
      break;
    case 'white':
      flattenBackground(raster);
      // A lower white point pushes near-white paper to pure white; colours of the ink stay.
      levels(raster, 0.1, 0.85, [1, 1, 1]);
      break;
    case 'original':
      break;
  }
  if (filter.brightness !== 0 || filter.contrast !== 0) {
    adjust(raster, filter.brightness, filter.contrast);
  }
}

function luma(data: Uint8ClampedArray, o: number): number {
  return 0.2126 * (data[o] ?? 0) + 0.7152 * (data[o + 1] ?? 0) + 0.0722 * (data[o + 2] ?? 0);
}

function toGrayscale({ data }: Raster): void {
  for (let o = 0; o < data.length; o += 4) {
    const value = luma(data, o);
    data[o] = value;
    data[o + 1] = value;
    data[o + 2] = value;
  }
}

/** Adaptive threshold: a pixel is ink when it is clearly darker than its neighbourhood. */
function toBlackAndWhite(raster: Raster): void {
  const { width, height, data } = raster;
  const gray = new Float32Array(width * height);
  for (let i = 0; i < gray.length; i++) gray[i] = luma(data, i * 4);
  const radius = Math.max(7, Math.round(Math.min(width, height) / 30));
  const mean = boxBlur(gray, width, height, radius, 1);
  // Ink must be this much darker than its surroundings; keeps paper texture from speckling.
  const offset = 12;
  for (let i = 0; i < gray.length; i++) {
    const value = (gray[i] ?? 0) < (mean[i] ?? 0) - offset ? 0 : 255;
    const o = i * 4;
    data[o] = value;
    data[o + 1] = value;
    data[o + 2] = value;
  }
}

/**
 * Removes shadows and uneven light: estimates the paper colour around every pixel (a dilated,
 * blurred, downscaled copy, so dark ink drops out) and divides by it, per channel.
 */
function flattenBackground(raster: Raster): void {
  const { width, height, data } = raster;
  const factor = Math.max(1, Math.round(Math.min(width, height) / 200));
  const w = Math.max(1, Math.floor(width / factor));
  const h = Math.max(1, Math.floor(height / factor));

  // Average every factor × factor block, all three channels in one pass.
  const sums = [new Float32Array(w * h), new Float32Array(w * h), new Float32Array(w * h)];
  for (let y = 0; y < h * factor; y++) {
    const row = Math.floor(y / factor) * w;
    for (let x = 0; x < w * factor; x++) {
      const cell = row + Math.floor(x / factor);
      const o = (y * width + x) * 4;
      for (let c = 0; c < 3; c++) {
        const sum = sums[c] as Float32Array;
        sum[cell] = (sum[cell] ?? 0) + (data[o + c] ?? 0);
      }
    }
  }
  const area = factor * factor;
  const backgrounds = sums.map((sum) => {
    for (let i = 0; i < sum.length; i++) sum[i] = (sum[i] ?? 0) / area;
    return boxBlur(dilate(sum, w, h, 3), w, h, 4, 2);
  });

  // Bilinear weights per column, computed once and shared by every row and channel.
  const x0s = new Int32Array(width);
  const x1s = new Int32Array(width);
  const txs = new Float32Array(width);
  for (let x = 0; x < width; x++) {
    const fx = Math.min(w - 1, Math.max(0, (x + 0.5) / factor - 0.5));
    x0s[x] = Math.floor(fx);
    x1s[x] = Math.min(w - 1, (x0s[x] ?? 0) + 1);
    txs[x] = fx - (x0s[x] ?? 0);
  }

  for (let y = 0; y < height; y++) {
    const fy = Math.min(h - 1, Math.max(0, (y + 0.5) / factor - 0.5));
    const row0 = Math.floor(fy) * w;
    const row1 = Math.min(h - 1, Math.floor(fy) + 1) * w;
    const ty = fy - Math.floor(fy);
    for (let x = 0; x < width; x++) {
      const x0 = x0s[x] ?? 0;
      const x1 = x1s[x] ?? 0;
      const tx = txs[x] ?? 0;
      const o = (y * width + x) * 4;
      for (let c = 0; c < 3; c++) {
        const bg = backgrounds[c] as Float32Array;
        const top = (bg[row0 + x0] ?? 255) * (1 - tx) + (bg[row0 + x1] ?? 255) * tx;
        const bottom = (bg[row1 + x0] ?? 255) * (1 - tx) + (bg[row1 + x1] ?? 255) * tx;
        const paper = Math.max(1, top * (1 - ty) + bottom * ty);
        data[o + c] = ((data[o + c] ?? 0) / paper) * 255;
      }
    }
  }
}

/** Grey-level dilation (local maximum) with a square window. */
function dilate(values: Float32Array, width: number, height: number, radius: number): Float32Array {
  const rows = new Float32Array(values.length);
  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      let max = 0;
      for (let k = Math.max(0, x - radius); k <= Math.min(width - 1, x + radius); k++) {
        max = Math.max(max, values[y * width + k] ?? 0);
      }
      rows[y * width + x] = max;
    }
  }
  const out = new Float32Array(values.length);
  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      let max = 0;
      for (let k = Math.max(0, y - radius); k <= Math.min(height - 1, y + radius); k++) {
        max = Math.max(max, rows[k * width + x] ?? 0);
      }
      out[y * width + x] = max;
    }
  }
  return out;
}

/** Maps [black, white] (0..1) to the full range, then tints the white by `tint` per channel. */
function levels(
  { data }: Raster,
  black: number,
  white: number,
  tint: readonly [number, number, number],
): void {
  const span = white - black;
  for (let o = 0; o < data.length; o += 4) {
    for (let c = 0; c < 3; c++) {
      const value = Math.min(1, Math.max(0, ((data[o + c] ?? 0) / 255 - black) / span));
      data[o + c] = value * 255 * (tint[c] ?? 1);
    }
  }
}

function adjust({ data }: Raster, brightness: number, contrast: number): void {
  const gain = 1 + contrast / 100;
  const lift = brightness * 1.28;
  for (let o = 0; o < data.length; o += 4) {
    for (let c = 0; c < 3; c++) {
      data[o + c] = ((data[o + c] ?? 0) - 128) * gain + 128 + lift;
    }
  }
}
