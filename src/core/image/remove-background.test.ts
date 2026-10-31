import { describe, expect, it } from 'vitest';
import { createRaster } from '@/core/geometry/raster';
import { opaqueBounds, removeBackground } from './remove-background';

describe('removeBackground', () => {
  it('clears paper white and keeps dark ink', () => {
    const raster = createRaster(3, 1);
    raster.data.set([250, 248, 245, 255, 20, 20, 60, 255, 190, 190, 190, 255]);
    removeBackground(raster, 220);
    expect(raster.data[3]).toBe(0);
    expect(raster.data[7]).toBe(255);
    // Light grey near the threshold fades instead of cutting off.
    expect(raster.data[11]).toBeGreaterThan(0);
    expect(raster.data[11]).toBeLessThan(255);
  });

  it('finds the box around what is left', () => {
    const raster = createRaster(10, 10, 255);
    removeBackground(raster, 220);
    expect(opaqueBounds(raster)).toBeNull();
    raster.data.set([0, 0, 0, 255], (4 * 10 + 3) * 4);
    raster.data.set([0, 0, 0, 255], (6 * 10 + 7) * 4);
    expect(opaqueBounds(raster)).toEqual({ x: 3, y: 4, width: 5, height: 3 });
  });
});
