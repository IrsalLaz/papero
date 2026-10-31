import { describe, expect, it } from 'vitest';
import type { Quad } from '@/core/document/types';
import { detectDocument } from './detect';
import { createRaster, type Raster } from './raster';

type Corner = [number, number];

function inside(corners: Corner[], x: number, y: number): boolean {
  return corners.every((a, i) => {
    const b = corners[(i + 1) % corners.length] as Corner;
    return (b[0] - a[0]) * (y - a[1]) - (b[1] - a[1]) * (x - a[0]) >= 0;
  });
}

/**
 * A photo-like scene: a light sheet with dark text lines on a darker, slightly noisy table.
 * `corners` are in pixels, clockwise from top-left.
 */
function scene(width: number, height: number, corners: Corner[], table = 70, paper = 235): Raster {
  const raster = createRaster(width, height);
  let seed = 7;
  const noise = () => {
    seed = (seed * 1103515245 + 12345) % 2 ** 31;
    return (seed / 2 ** 31 - 0.5) * 20;
  };
  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      const onPaper = inside(corners, x + 0.5, y + 0.5);
      const textLine = onPaper && y % 24 < 3 && x % 50 < 40;
      const value = textLine ? 40 : (onPaper ? paper : table) + noise();
      const o = (y * width + x) * 4;
      raster.data[o] = value;
      raster.data[o + 1] = value;
      raster.data[o + 2] = value;
    }
  }
  return raster;
}

function expectNear(quad: Quad | null, corners: Corner[], width: number, height: number) {
  expect(quad).not.toBeNull();
  quad?.forEach((point, i) => {
    const [x, y] = corners[i] as Corner;
    // PRD: corners within ±2% of the image width.
    expect(Math.abs(point.x * width - x)).toBeLessThan(0.02 * width);
    expect(Math.abs(point.y * height - y)).toBeLessThan(0.02 * width);
  });
}

describe('detectDocument', () => {
  it('finds a sheet photographed at an angle', () => {
    const corners: Corner[] = [
      [130, 60],
      [500, 95],
      [470, 560],
      [90, 520],
    ];
    expectNear(detectDocument(scene(600, 640, corners)), corners, 600, 640);
  });

  it('finds a sheet lying straight', () => {
    const corners: Corner[] = [
      [80, 50],
      [420, 50],
      [420, 520],
      [80, 520],
    ];
    expectNear(detectDocument(scene(500, 600, corners)), corners, 500, 600);
  });

  it('finds a darker sheet on a light table', () => {
    const corners: Corner[] = [
      [100, 90],
      [380, 110],
      [360, 470],
      [70, 450],
    ];
    expectNear(detectDocument(scene(480, 560, corners, 245, 150)), corners, 480, 560);
  });

  it('gives up on a photo without a clear sheet', () => {
    expect(detectDocument(createRaster(300, 300, 128))).toBeNull();
    // Paper filling the whole frame: nothing to crop.
    expect(
      detectDocument(
        scene(300, 300, [
          [0, 0],
          [300, 0],
          [300, 300],
          [0, 300],
        ]),
      ),
    ).toBeNull();
  });
});
