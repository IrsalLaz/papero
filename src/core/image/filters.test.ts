import { describe, expect, it } from 'vitest';
import type { FilterSettings } from '@/core/document/types';
import { createRaster, type Raster } from '@/core/geometry/raster';
import { samePixels } from '@/test/same-pixels';
import { applyFilter } from './filters';

const NONE: FilterSettings = { preset: 'original', brightness: 0, contrast: 0 };

/**
 * A page photographed under uneven light: the paper goes from 120 on the left to 240 on the
 * right, with ink lines at 30% of the local paper brightness.
 */
function unevenPage(width = 300, height = 200): Raster {
  const raster = createRaster(width, height);
  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      const paper = 120 + (120 * x) / (width - 1);
      const ink = y % 20 < 3 && x % 40 < 30;
      const value = ink ? paper * 0.3 : paper;
      raster.data.fill(value, (y * width + x) * 4, (y * width + x) * 4 + 3);
    }
  }
  return raster;
}

const at = (raster: Raster, x: number, y: number) => raster.data[(y * raster.width + x) * 4] ?? -1;

describe('applyFilter', () => {
  it('leaves the page alone for "original"', () => {
    const raster = unevenPage();
    const before = raster.data.slice();
    applyFilter(raster, NONE);
    expect(samePixels(raster.data, before)).toBe(true);
  });

  it('converts to Rec. 709 grey', () => {
    const raster = createRaster(1, 1);
    raster.data.set([200, 100, 50, 255]);
    applyFilter(raster, { ...NONE, preset: 'gray' });
    expect([...raster.data]).toEqual([118, 118, 118, 255]);
  });

  it('turns ink black and paper white even where the light is dim', () => {
    const raster = unevenPage();
    applyFilter(raster, { ...NONE, preset: 'bw' });
    // Dim paper on the left and bright paper on the right both become white.
    expect(at(raster, 10, 10)).toBe(255);
    expect(at(raster, 290, 10)).toBe(255);
    // Ink on both sides becomes black.
    expect(at(raster, 15, 1)).toBe(0);
    expect(at(raster, 255, 1)).toBe(0);
  });

  it('flattens shadows into even paper for "paper" and "white"', () => {
    for (const preset of ['paper', 'white'] as const) {
      const raster = unevenPage();
      applyFilter(raster, { ...NONE, preset });
      expect(at(raster, 10, 10), preset).toBeGreaterThan(225);
      expect(at(raster, 290, 10), preset).toBeGreaterThan(225);
      expect(at(raster, 15, 1), preset).toBeLessThan(80);
    }
  });

  it('applies brightness and contrast on top of the preset', () => {
    const raster = createRaster(1, 1, 100);
    applyFilter(raster, { ...NONE, brightness: 20 });
    expect(raster.data[0]).toBe(126);

    const contrast = createRaster(1, 1, 100);
    applyFilter(contrast, { ...NONE, contrast: 50 });
    expect(contrast.data[0]).toBe(86);
  });
});
