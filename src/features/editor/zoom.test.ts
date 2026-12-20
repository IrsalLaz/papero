import { describe, expect, it } from 'vitest';
import { clampZoom, sharpWidth, stepZoom } from './zoom';

describe('stepZoom', () => {
  it.each([
    [1, 1, 1.25],
    [1.3, 1, 1.5],
    [4, 1, 4],
    [4, -1, 3],
    [1.3, -1, 1.25],
    [1, -1, 1],
    // A pinch that ends a hair off a stop does not get stuck there.
    [1.999, 1, 3],
  ] as const)('from %d in direction %d goes to %d', (zoom, direction, expected) => {
    expect(stepZoom(zoom, direction)).toBe(expected);
  });
});

describe('clampZoom', () => {
  it('keeps zoom between fit and four times', () => {
    expect([clampZoom(0.2), clampZoom(2.2), clampZoom(9)]).toEqual([1, 2.2, 4]);
  });
});

describe('sharpWidth', () => {
  const fitted = { width: 500, height: 700 };

  it('keeps the normal preview at fit size', () => {
    expect(sharpWidth(fitted, 1, 2, 1e7)).toBeUndefined();
  });

  it('matches the screen pixels when there is room', () => {
    expect(sharpWidth(fitted, 2, 1, 1e7)).toBe(1000);
  });

  it('never goes over the pixel budget', () => {
    const width = sharpWidth(fitted, 4, 3, 8e6) ?? 0;
    expect(width).toBeLessThan(6000);
    expect(width * ((width * 700) / 500)).toBeLessThanOrEqual(8e6 * 1.001);
  });
});
