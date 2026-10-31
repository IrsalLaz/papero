import type { ScanSettings } from '@/core/document/types';
import { boxBlur, type Raster } from '@/core/geometry/raster';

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

/** A deterministic 32-bit hash for a grid cell, independent of drawing order. */
function cellHash(seed: number, x: number, y: number): number {
  let h =
    Math.imul(seed ^ 0x9e3779b9, 0x85ebca6b) ^ Math.imul(x, 0xc2b2ae35) ^ Math.imul(y, 0x27d4eb2f);
  h = Math.imul(h ^ (h >>> 16), 0x7feb352d);
  h = Math.imul(h ^ (h >>> 15), 0x846ca68b);
  return (h ^ (h >>> 16)) >>> 0;
}

/** Grain cells across the page width. Fixed, so a preview and a 300 DPI export share one pattern. */
const GRAIN_CELLS_ACROSS = 1400;

/**
 * Makes a page look like it went through a scanner (PRD F13): slight blur, a small random tilt,
 * then tone, uneven lamp light and grain in one pass, then dust. Every random choice comes from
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
  if (settings.blur) blur(out, strength);
  if (settings.skew) out = rotate(out, tilt);
  shade(out, settings, strength, lightAngle);
  if (settings.dust) dust(out, specks);
  return out;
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
  const { width, height, data } = raster;
  const out = new Uint8ClampedArray(data.length).fill(255);
  const radians = (degrees * Math.PI) / 180;
  const cos = Math.cos(radians);
  const sin = Math.sin(radians);
  const cx = width / 2;
  const cy = height / 2;

  for (let y = 0; y < height; y++) {
    // Source position of this row's first pixel centre (inverse rotation), then step along x.
    const py = y + 0.5 - cy;
    let sx = cx + (0.5 - cx) * cos + py * sin - 0.5;
    let sy = cy - (0.5 - cx) * sin + py * cos - 0.5;
    for (let x = 0; x < width; x++, sx += cos, sy -= sin) {
      if (sx < 0 || sy < 0 || sx > width - 1 || sy > height - 1) continue;
      const x0 = Math.floor(sx);
      const y0 = Math.floor(sy);
      const x1 = Math.min(width - 1, x0 + 1);
      const y1 = Math.min(height - 1, y0 + 1);
      const ax = sx - x0;
      const ay = sy - y0;
      const i00 = (y0 * width + x0) * 4;
      const i10 = (y0 * width + x1) * 4;
      const i01 = (y1 * width + x0) * 4;
      const i11 = (y1 * width + x1) * 4;
      const o = (y * width + x) * 4;
      for (let c = 0; c < 3; c++) {
        const top = (data[i00 + c] ?? 0) * (1 - ax) + (data[i10 + c] ?? 0) * ax;
        const bottom = (data[i01 + c] ?? 0) * (1 - ax) + (data[i11 + c] ?? 0) * ax;
        out[o + c] = top * (1 - ay) + bottom * ay;
      }
    }
  }
  return { width, height, data: out };
}

/**
 * Tone (photocopy grey or aged warm paper: partly desaturated, blacks lifted), a lamp off to one
 * side (up to 10% darker on the far edge) and grain, in one pass over the pixels.
 */
function shade(
  { width, height, data }: Raster,
  settings: ScanSettings,
  strength: number,
  lightAngle: number,
): void {
  const tint = settings.tone === 'warm' ? [1, 0.965, 0.87] : [0.97, 0.97, 0.975];
  const keep = tint.map((t) => (1 - strength + strength * t) * (1 - (18 * strength) / 255));
  const [keepR = 1, keepG = 1, keepB = 1] = keep;
  const lift = 18 * strength;
  const mix = 0.6 * strength;

  const dx = Math.cos(lightAngle);
  const dy = Math.sin(lightAngle);
  const span = Math.abs(dx) + Math.abs(dy);
  const amplitude = settings.grain ? 22 * strength : 0;
  const cells = GRAIN_CELLS_ACROSS / width;

  for (let y = 0; y < height; y++) {
    const cy = Math.floor(y * cells);
    const rowLight = ((y / height - 0.5) * dy) / span + 0.5;
    for (let x = 0; x < width; x++) {
      const o = (y * width + x) * 4;
      const r = data[o] ?? 0;
      const g = data[o + 1] ?? 0;
      const b = data[o + 2] ?? 0;
      const gray = 0.2126 * r + 0.7152 * g + 0.0722 * b;
      const light = 1 - 0.1 * strength * (((x / width - 0.5) * dx) / span + rowLight);
      const noise = amplitude ? grainAt(settings.seed, Math.floor(x * cells), cy) * amplitude : 0;
      data[o] = (lift + (r + (gray - r) * mix) * keepR) * light + noise;
      data[o + 1] = (lift + (g + (gray - g) * mix) * keepG) * light + noise;
      data[o + 2] = (lift + (b + (gray - b) * mix) * keepB) * light + noise;
    }
  }
}

/** Bell-shaped noise in about [-1, 1] for a grain cell: two 16-bit halves of one hash, summed. */
function grainAt(seed: number, x: number, y: number): number {
  const h = cellHash(seed, x, y);
  return ((h & 0xffff) + (h >>> 16)) / 65535 - 1;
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
