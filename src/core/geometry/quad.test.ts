import { describe, expect, it } from 'vitest';
import type { Quad } from '@/core/document/types';
import {
  addTurns,
  editedSize,
  FULL_QUAD,
  isAxisAligned,
  isConvexQuad,
  quadOutputSize,
  rotatedSize,
  rotateQuad,
} from './quad';

const crop: Quad = [
  { x: 0.1, y: 0.2 },
  { x: 0.6, y: 0.2 },
  { x: 0.6, y: 0.9 },
  { x: 0.1, y: 0.9 },
];

describe('quad geometry', () => {
  it('swaps width and height for sideways turns', () => {
    expect(rotatedSize({ width: 3, height: 4 }, 90)).toEqual({ width: 4, height: 3 });
    expect(rotatedSize({ width: 3, height: 4 }, 180)).toEqual({ width: 3, height: 4 });
  });

  it('adds quarter turns modulo a full turn', () => {
    expect(addTurns(270, 1)).toBe(0);
    expect(addTurns(0, -1)).toBe(270);
  });

  it('keeps a crop on the same content when the page turns clockwise', () => {
    const turned = rotateQuad(crop, 1);
    // The crop's old bottom-left corner (0.1, 0.9) is now top-left at (1 - 0.9, 0.1).
    expect(turned[0].x).toBeCloseTo(0.1);
    expect(turned[0].y).toBeCloseTo(0.1);
    expect(turned[2].x).toBeCloseTo(0.8);
    expect(turned[2].y).toBeCloseTo(0.6);
    expect(isAxisAligned(turned)).toBe(true);
    expect(rotateQuad(crop, 4)).toEqual(crop);
  });

  it('detects axis-aligned crops and convex corner orders', () => {
    expect(isAxisAligned(crop)).toBe(true);
    expect(isConvexQuad(FULL_QUAD)).toBe(true);
    const twisted: Quad = [crop[0], crop[2], crop[1], crop[3]];
    expect(isConvexQuad(twisted)).toBe(false);
  });

  it('measures the straightened size from the longer opposite edges', () => {
    const skewed: Quad = [
      { x: 0, y: 0 },
      { x: 1, y: 0.1 },
      { x: 0.9, y: 1 },
      { x: 0.1, y: 0.9 },
    ];
    const size = quadOutputSize(skewed, { width: 100, height: 100 });
    expect(size.width).toBeCloseTo(Math.hypot(100, 10));
    expect(size.height).toBeCloseTo(Math.hypot(10, 90));
  });

  it('computes the edited size after turning and cropping', () => {
    expect(editedSize({ width: 600, height: 800 }, { rotation: 90, quad: crop })).toEqual({
      width: 400,
      height: 420,
    });
    expect(editedSize({ width: 600, height: 800 }, { rotation: 0 })).toEqual({
      width: 600,
      height: 800,
    });
  });
});
