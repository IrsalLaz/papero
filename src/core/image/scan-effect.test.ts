import { describe, expect, it } from 'vitest';
import { DEFAULT_EDITS } from '@/core/document/edits';
import type { ScanSettings } from '@/core/document/types';
import { createRaster, type Raster } from '@/core/geometry/raster';
import { samePixels } from '@/test/same-pixels';
import { applyScanEffect, mulberry32 } from './scan-effect';

const ON: ScanSettings = { ...DEFAULT_EDITS.scan, intensity: 70, seed: 42 };

function page(fill = 240): Raster {
  const raster = createRaster(200, 280, fill);
  // A dark block in the middle, like a paragraph.
  for (let y = 100; y < 180; y++) raster.data.fill(30, (y * 200 + 40) * 4, (y * 200 + 160) * 4);
  return raster;
}

describe('mulberry32', () => {
  it('repeats the same sequence for the same seed', () => {
    const a = mulberry32(7);
    const b = mulberry32(7);
    expect([a(), a(), a()]).toEqual([b(), b(), b()]);
    expect(mulberry32(8)()).not.toBe(mulberry32(7)());
  });
});

describe('applyScanEffect', () => {
  it('does nothing at intensity 0', () => {
    const raster = page();
    expect(applyScanEffect(raster, { ...ON, intensity: 0 })).toBe(raster);
  });

  it('gives identical pixels for the same seed, so preview equals export', () => {
    const first = applyScanEffect(page(), ON);
    const second = applyScanEffect(page(), ON);
    expect(samePixels(first.data, second.data)).toBe(true);
  });

  it('gives a different pattern for another seed', () => {
    const first = applyScanEffect(page(), ON);
    const other = applyScanEffect(page(), { ...ON, seed: 43 });
    expect(samePixels(first.data, other.data)).toBe(false);
  });

  it('keeps the page size and leaves the input untouched', () => {
    const input = page();
    const before = input.data.slice();
    const out = applyScanEffect(input, ON);
    expect([out.width, out.height]).toEqual([200, 280]);
    expect(samePixels(input.data, before)).toBe(true);
  });

  it('tilts the page, filling the uncovered corners with white', () => {
    const black = createRaster(200, 280, 0);
    const out = applyScanEffect(black, {
      ...ON,
      intensity: 100,
      grain: false,
      dust: false,
      blur: false,
    });
    // A dark page turned by a degree uncovers at least one corner pixel.
    const corners = [
      [0, 0],
      [199, 0],
      [0, 279],
      [199, 279],
    ].map(([x, y]) => out.data[((y ?? 0) * 200 + (x ?? 0)) * 4] ?? 0);
    expect(Math.max(...corners)).toBeGreaterThan(150);
  });

  it('only adds the enabled parts', () => {
    const plain = applyScanEffect(page(), {
      ...ON,
      grain: false,
      dust: false,
      skew: false,
      blur: false,
    });
    // Tone and lamp light still apply, but no pixel-level noise: flat paper stays smooth.
    const row = Array.from({ length: 10 }, (_, x) => plain.data[(10 * 200 + x) * 4] ?? 0);
    expect(Math.max(...row) - Math.min(...row)).toBeLessThan(2);
  });
});
