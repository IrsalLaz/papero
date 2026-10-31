import { describe, expect, it } from 'vitest';
import { createRaster, type Raster } from './raster';
import { applyHomography, type Corners, homography, warpPerspective } from './warp';

function pixel(raster: Raster, x: number, y: number): number {
  return raster.data[(y * raster.width + x) * 4] ?? -1;
}

describe('homography', () => {
  it('maps each corner onto its target', () => {
    const from: Corners = [
      [0, 0],
      [100, 0],
      [100, 50],
      [0, 50],
    ];
    const to: Corners = [
      [10, 5],
      [90, 15],
      [80, 70],
      [20, 60],
    ];
    const h = homography(from, to);
    from.forEach((corner, i) => {
      const [x, y] = applyHomography(h, corner[0], corner[1]);
      expect(x).toBeCloseTo(to[i]?.[0] ?? 0, 6);
      expect(y).toBeCloseTo(to[i]?.[1] ?? 0, 6);
    });
  });
});

describe('warpPerspective', () => {
  /** Left half black, right half white. */
  function halves(width: number, height: number): Raster {
    const raster = createRaster(width, height);
    for (let y = 0; y < height; y++) {
      for (let x = 0; x < width / 2; x++)
        raster.data.fill(0, (y * width + x) * 4, (y * width + x) * 4 + 3);
    }
    return raster;
  }

  it('returns the same image for the full-frame corners', () => {
    const src = halves(40, 20);
    const out = warpPerspective(
      src,
      [
        [0, 0],
        [40, 0],
        [40, 20],
        [0, 20],
      ],
      40,
      20,
    );
    expect(pixel(out, 5, 10)).toBe(0);
    expect(pixel(out, 35, 10)).toBe(255);
  });

  it('crops and scales a region into the output rectangle', () => {
    const src = halves(40, 20);
    // The right half only: the result is all white.
    const out = warpPerspective(
      src,
      [
        [21, 0],
        [40, 0],
        [40, 20],
        [21, 20],
      ],
      10,
      10,
    );
    for (let x = 0; x < 10; x++) expect(pixel(out, x, 5)).toBe(255);
  });

  it('fills area outside the source with white', () => {
    const src = createRaster(10, 10, 0);
    const out = warpPerspective(
      src,
      [
        [-10, -10],
        [20, -10],
        [20, 20],
        [-10, 20],
      ],
      30,
      30,
    );
    expect(pixel(out, 1, 1)).toBe(255);
    expect(pixel(out, 15, 15)).toBe(0);
  });
});
