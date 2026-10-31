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
      // Ink a bit darker, paper a warm white, like a good photocopy.
      flattenBackground(raster, 0.08, 0.93, [1, 0.985, 0.95]);
      break;
    case 'white':
      // A lower white point pushes near-white paper to pure white; colours of the ink stay.
      flattenBackground(raster, 0.1, 0.85, [1, 1, 1]);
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
 * blurred, downscaled copy, so dark ink drops out) and divides by it, per channel. The result then
 * goes through levels: [black, white] (0..1) stretched to the full range, white tinted by `tint`.
 * Both happen in one pass over the pixels, which is most of the cost on a full page.
 */
function flattenBackground(
  raster: Raster,
  black: number,
  white: number,
  tint: readonly [number, number, number],
): void {
  const { width, height, data } = raster;
  const factor = Math.max(1, Math.round(Math.min(width, height) / 200));
  const w = Math.max(1, Math.floor(width / factor));
  const h = Math.max(1, Math.floor(height / factor));

  // Average every factor × factor block, all three channels in one pass.
  const sumR = new Float32Array(w * h);
  const sumG = new Float32Array(w * h);
  const sumB = new Float32Array(w * h);
  for (let y = 0; y < h * factor; y++) {
    let o = y * width * 4;
    let cell = Math.floor(y / factor) * w;
    for (let bx = 0; bx < w; bx++, cell++) {
      let r = 0;
      let g = 0;
      let b = 0;
      for (let dx = 0; dx < factor; dx++, o += 4) {
        r += data[o] ?? 0;
        g += data[o + 1] ?? 0;
        b += data[o + 2] ?? 0;
      }
      sumR[cell] = (sumR[cell] ?? 0) + r;
      sumG[cell] = (sumG[cell] ?? 0) + g;
      sumB[cell] = (sumB[cell] ?? 0) + b;
    }
  }
  const area = factor * factor;
  const [bgR, bgG, bgB] = [sumR, sumG, sumB].map((sum) => {
    for (let i = 0; i < sum.length; i++) sum[i] = (sum[i] ?? 0) / area;
    return boxBlur(dilate(sum, w, h, 3), w, h, 4, 2);
  }) as [Float32Array, Float32Array, Float32Array];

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

  // (value / paper - black) / (white - black), scaled to 0..255 and tinted, capped at the tint.
  const span = white - black;
  const [gainR, gainG, gainB] = tint.map((t) => (255 * t) / span) as [number, number, number];
  const [capR, capG, capB] = tint.map((t) => 255 * t) as [number, number, number];
  // The background of the current row, interpolated vertically once per row.
  const rowR = new Float32Array(w);
  const rowG = new Float32Array(w);
  const rowB = new Float32Array(w);

  for (let y = 0; y < height; y++) {
    const fy = Math.min(h - 1, Math.max(0, (y + 0.5) / factor - 0.5));
    const row0 = Math.floor(fy) * w;
    const row1 = Math.min(h - 1, Math.floor(fy) + 1) * w;
    const ty = fy - Math.floor(fy);
    for (let i = 0; i < w; i++) {
      rowR[i] = (bgR[row0 + i] ?? 255) * (1 - ty) + (bgR[row1 + i] ?? 255) * ty;
      rowG[i] = (bgG[row0 + i] ?? 255) * (1 - ty) + (bgG[row1 + i] ?? 255) * ty;
      rowB[i] = (bgB[row0 + i] ?? 255) * (1 - ty) + (bgB[row1 + i] ?? 255) * ty;
    }
    let o = y * width * 4;
    for (let x = 0; x < width; x++, o += 4) {
      const x0 = x0s[x] ?? 0;
      const x1 = x1s[x] ?? 0;
      const tx = txs[x] ?? 0;
      const paperR = Math.max(1, (rowR[x0] ?? 255) * (1 - tx) + (rowR[x1] ?? 255) * tx);
      const paperG = Math.max(1, (rowG[x0] ?? 255) * (1 - tx) + (rowG[x1] ?? 255) * tx);
      const paperB = Math.max(1, (rowB[x0] ?? 255) * (1 - tx) + (rowB[x1] ?? 255) * tx);
      // Negative values clamp to 0 in the Uint8ClampedArray.
      data[o] = Math.min(capR, ((data[o] ?? 0) / paperR - black) * gainR);
      data[o + 1] = Math.min(capG, ((data[o + 1] ?? 0) / paperG - black) * gainG);
      data[o + 2] = Math.min(capB, ((data[o + 2] ?? 0) / paperB - black) * gainB);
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

function adjust({ data }: Raster, brightness: number, contrast: number): void {
  const gain = 1 + contrast / 100;
  const lift = brightness * 1.28;
  for (let o = 0; o < data.length; o += 4) {
    for (let c = 0; c < 3; c++) {
      data[o + c] = ((data[o + c] ?? 0) - 128) * gain + 128 + lift;
    }
  }
}
