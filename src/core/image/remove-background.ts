import type { Raster } from '@/core/geometry/raster';

/** Pixels this much darker than the threshold are fully kept; in between they fade. */
const SOFT_EDGE = 40;

/**
 * Makes paper-white pixels transparent so a photographed signature sits on the page like ink
 * (PRD F11). Pixels at least as light as `threshold` (0..255) disappear; darker ones keep their
 * colour, with a soft edge so strokes are not jagged. Works in place.
 */
export function removeBackground({ data }: Raster, threshold: number): void {
  for (let o = 0; o < data.length; o += 4) {
    const luma =
      0.2126 * (data[o] ?? 0) + 0.7152 * (data[o + 1] ?? 0) + 0.0722 * (data[o + 2] ?? 0);
    const keep = Math.min(1, Math.max(0, (threshold - luma) / SOFT_EDGE));
    data[o + 3] = (data[o + 3] ?? 255) * keep;
  }
}

/** The bounding box of visible pixels, or null when everything is transparent. */
export function opaqueBounds({
  width,
  height,
  data,
}: Raster): { x: number; y: number; width: number; height: number } | null {
  let left = width;
  let top = height;
  let right = -1;
  let bottom = -1;
  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      if ((data[(y * width + x) * 4 + 3] ?? 0) < 16) continue;
      left = Math.min(left, x);
      right = Math.max(right, x);
      top = Math.min(top, y);
      bottom = Math.max(bottom, y);
    }
  }
  return right < 0 ? null : { x: left, y: top, width: right - left + 1, height: bottom - top + 1 };
}
