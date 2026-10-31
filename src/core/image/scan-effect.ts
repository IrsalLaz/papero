import type { ScanSettings } from '@/core/document/types';
import { boxBlur, type Raster } from '@/core/geometry/raster';
import { warpPerspective } from '@/core/geometry/warp';

/** Seeded PRNG: the same seed always gives the same sequence. */
export function mulberry32(seed: number): () => number {
  let state = seed >>> 0;
  return () => {
    state = (state + 0x6d2b79f5) >>> 0;
    let t = state;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** A deterministic value in [0, 1) for a grid cell, independent of drawing order. */
function cellNoise(seed: number, x: number, y: number): number {
  let h =
    Math.imul(seed ^ 0x9e3779b9, 0x85ebca6b) ^ Math.imul(x, 0xc2b2ae35) ^ Math.imul(y, 0x27d4eb2f);
  h = Math.imul(h ^ (h >>> 16), 0x7feb352d);
  h = Math.imul(h ^ (h >>> 15), 0x846ca68b);
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
}

/** Grain cells across the page width. Fixed, so a preview and a 300 DPI export share one pattern. */
const GRAIN_CELLS_ACROSS = 1400;

/**
 * Makes a page look like it went through a scanner (PRD F13): tone, slight blur, a small random
 * tilt, uneven lamp light, grain and dust, in that order. Every random choice comes from
 * `settings.seed` and is placed in page-relative units, so the effect looks the same at any
 * resolution. Returns the input untouched at intensity 0.
 */
export function applyScanEffect(raster: Raster, settings: ScanSettings): Raster {
  const strength = Math.min(1, Math.max(0, settings.intensity / 100));
  if (strength === 0) return raster;
  const random = mulberry32(settings.seed);
  // Draw every random number up front, in a fixed order, whatever options are enabled.
  const tilt = (0.5 + random()) * strength * (random() < 0.5 ? -1 : 1);
  const lightAngle = random() * Math.PI * 2;
  const specks = Array.from({ length: Math.round(70 * strength) }, () => ({
    x: random(),
    y: random(),
    radius: 0.0005 + random() * 0.001,
    darkness: 0.35 + random() * 0.45,
  }));

  const { width, height } = raster;
  let out: Raster = { width, height, data: raster.data.slice() };
  tone(out, settings.tone, strength);
  if (settings.blur) blur(out, strength);
  if (settings.skew) out = rotate(out, tilt);
  lamp(out, lightAngle, strength);
  if (settings.grain) grain(out, settings.seed, strength);
  if (settings.dust) dust(out, specks);
  return out;
}

/** Photocopy grey or aged warm paper: partly desaturated, blacks lifted a little. */
function tone({ data }: Raster, kind: ScanSettings['tone'], strength: number): void {
  const tint = kind === 'warm' ? [1, 0.965, 0.87] : [0.97, 0.97, 0.975];
  const lift = 18 * strength;
  for (let o = 0; o < data.length; o += 4) {
    const gray =
      0.2126 * (data[o] ?? 0) + 0.7152 * (data[o + 1] ?? 0) + 0.0722 * (data[o + 2] ?? 0);
    for (let c = 0; c < 3; c++) {
      const mixed = (data[o + c] ?? 0) * (1 - 0.6 * strength) + gray * 0.6 * strength;
      const tinted = mixed * (1 - strength + strength * (tint[c] ?? 1));
      data[o + c] = lift + tinted * (1 - lift / 255);
    }
  }
}

function blur(raster: Raster, strength: number): void {
  const radius = Math.round((raster.width / 1400) * strength);
  if (radius < 1) return;
  const { width, height, data } = raster;
  const channel = new Float32Array(width * height);
  for (let c = 0; c < 3; c++) {
    for (let i = 0; i < channel.length; i++) channel[i] = data[i * 4 + c] ?? 0;
    const blurred = boxBlur(channel, width, height, radius, 1);
    for (let i = 0; i < channel.length; i++) data[i * 4 + c] = blurred[i] ?? 0;
  }
}

/** Turns the page `degrees` clockwise around its centre; uncovered corners become white. */
function rotate(raster: Raster, degrees: number): Raster {
  const { width, height } = raster;
  const radians = (degrees * Math.PI) / 180;
  const cos = Math.cos(radians);
  const sin = Math.sin(radians);
  const cx = width / 2;
  const cy = height / 2;
  // Where each output corner comes from in the source: the inverse rotation.
  const source = (x: number, y: number) =>
    [cx + (x - cx) * cos + (y - cy) * sin, cy - (x - cx) * sin + (y - cy) * cos] as const;
  return warpPerspective(
    raster,
    [source(0, 0), source(width, 0), source(width, height), source(0, height)],
    width,
    height,
  );
}

/** A lamp off to one side: up to 10% darker on the far edge. */
function lamp({ width, height, data }: Raster, angle: number, strength: number): void {
  const dx = Math.cos(angle);
  const dy = Math.sin(angle);
  const span = Math.abs(dx) + Math.abs(dy);
  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      const t = ((x / width - 0.5) * dx + (y / height - 0.5) * dy) / span + 0.5;
      const factor = 1 - 0.1 * strength * t;
      const o = (y * width + x) * 4;
      data[o] = (data[o] ?? 0) * factor;
      data[o + 1] = (data[o + 1] ?? 0) * factor;
      data[o + 2] = (data[o + 2] ?? 0) * factor;
    }
  }
}

function grain({ width, height, data }: Raster, seed: number, strength: number): void {
  const amplitude = 22 * strength;
  const cells = GRAIN_CELLS_ACROSS / width;
  for (let y = 0; y < height; y++) {
    const cy = Math.floor(y * cells);
    for (let x = 0; x < width; x++) {
      // Two uniforms summed: a cheap bell-shaped noise around zero.
      const cx = Math.floor(x * cells);
      const noise = (cellNoise(seed, cx, cy) + cellNoise(seed + 1, cx, cy) - 1) * amplitude;
      const o = (y * width + x) * 4;
      data[o] = (data[o] ?? 0) + noise;
      data[o + 1] = (data[o + 1] ?? 0) + noise;
      data[o + 2] = (data[o + 2] ?? 0) + noise;
    }
  }
}

function dust(
  { width, height, data }: Raster,
  specks: readonly { x: number; y: number; radius: number; darkness: number }[],
): void {
  for (const speck of specks) {
    const r = Math.max(0.6, speck.radius * width);
    const cx = speck.x * width;
    const cy = speck.y * height;
    for (let y = Math.floor(cy - r); y <= Math.ceil(cy + r); y++) {
      for (let x = Math.floor(cx - r); x <= Math.ceil(cx + r); x++) {
        if (x < 0 || y < 0 || x >= width || y >= height) continue;
        const distance = Math.hypot(x + 0.5 - cx, y + 0.5 - cy);
        if (distance > r) continue;
        const keep = 1 - speck.darkness * (1 - distance / (r + 0.5));
        const o = (y * width + x) * 4;
        data[o] = (data[o] ?? 0) * keep;
        data[o + 1] = (data[o + 1] ?? 0) * keep;
        data[o + 2] = (data[o + 2] ?? 0) * keep;
      }
    }
  }
}
