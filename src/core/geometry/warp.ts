import { createRaster, type Raster } from './raster';

export type Vec2 = readonly [number, number];
export type Corners = readonly [Vec2, Vec2, Vec2, Vec2];

/**
 * The 3×3 projective transform (row-major, h33 = 1) that maps each `from` corner onto the matching
 * `to` corner. Solves the standard 8×8 linear system with Gaussian elimination.
 */
export function homography(from: Corners, to: Corners): number[] {
  const rows: number[][] = [];
  for (let i = 0; i < 4; i++) {
    const [x, y] = from[i] as Vec2;
    const [u, v] = to[i] as Vec2;
    rows.push([x, y, 1, 0, 0, 0, -u * x, -u * y, u]);
    rows.push([0, 0, 0, x, y, 1, -v * x, -v * y, v]);
  }

  for (let col = 0; col < 8; col++) {
    let pivot = col;
    for (let r = col + 1; r < 8; r++) {
      if (Math.abs(rows[r]?.[col] ?? 0) > Math.abs(rows[pivot]?.[col] ?? 0)) pivot = r;
    }
    [rows[col], rows[pivot]] = [rows[pivot] as number[], rows[col] as number[]];
    const pivotRow = rows[col] as number[];
    const p = pivotRow[col] ?? 0;
    if (Math.abs(p) < 1e-12) throw new Error('Degenerate corners');
    for (let c = col; c < 9; c++) pivotRow[c] = (pivotRow[c] ?? 0) / p;
    for (let r = 0; r < 8; r++) {
      if (r === col) continue;
      const row = rows[r] as number[];
      const factor = row[col] ?? 0;
      if (factor === 0) continue;
      for (let c = col; c < 9; c++) row[c] = (row[c] ?? 0) - factor * (pivotRow[c] ?? 0);
    }
  }
  return [...rows.map((row) => row[8] ?? 0), 1];
}

export function applyHomography(h: readonly number[], x: number, y: number): Vec2 {
  const w = (h[6] ?? 0) * x + (h[7] ?? 0) * y + (h[8] ?? 1);
  return [
    ((h[0] ?? 0) * x + (h[1] ?? 0) * y + (h[2] ?? 0)) / w,
    ((h[3] ?? 0) * x + (h[4] ?? 0) * y + (h[5] ?? 0)) / w,
  ];
}

/**
 * Straightens the region bounded by `corners` (source pixels: top-left, top-right, bottom-right,
 * bottom-left) into a `width` × `height` rectangle. Inverse mapping with bilinear sampling;
 * anything outside the source becomes paper white.
 */
export function warpPerspective(
  src: Raster,
  corners: Corners,
  width: number,
  height: number,
): Raster {
  const out = createRaster(width, height);
  const target: Corners = [
    [0, 0],
    [width, 0],
    [width, height],
    [0, height],
  ];
  const h = homography(target, corners);
  const { data } = src;
  const sw = src.width;
  const sh = src.height;

  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      const [sx, sy] = applyHomography(h, x + 0.5, y + 0.5);
      const fx = sx - 0.5;
      const fy = sy - 0.5;
      if (fx < -0.5 || fy < -0.5 || fx > sw - 0.5 || fy > sh - 0.5) continue;

      const x0 = Math.max(0, Math.min(sw - 1, Math.floor(fx)));
      const y0 = Math.max(0, Math.min(sh - 1, Math.floor(fy)));
      const x1 = Math.min(sw - 1, x0 + 1);
      const y1 = Math.min(sh - 1, y0 + 1);
      const ax = Math.min(1, Math.max(0, fx - x0));
      const ay = Math.min(1, Math.max(0, fy - y0));
      const i00 = (y0 * sw + x0) * 4;
      const i10 = (y0 * sw + x1) * 4;
      const i01 = (y1 * sw + x0) * 4;
      const i11 = (y1 * sw + x1) * 4;
      const o = (y * width + x) * 4;
      for (let c = 0; c < 4; c++) {
        const top = (data[i00 + c] ?? 0) * (1 - ax) + (data[i10 + c] ?? 0) * ax;
        const bottom = (data[i01 + c] ?? 0) * (1 - ax) + (data[i11 + c] ?? 0) * ax;
        out.data[o + c] = top * (1 - ay) + bottom * ay;
      }
    }
  }
  return out;
}
