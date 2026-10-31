import { describe, expect, it } from 'vitest';
import { FULL_QUAD } from '@/core/geometry/quad';
import { boundingBox, centeredCrop, moveCropCorner, movePerspectiveCorner } from './quad-editing';

const square = { width: 100, height: 100 };

describe('crop editing', () => {
  it('moves a corner while the opposite corner stays', () => {
    const box = boundingBox(moveCropCorner(FULL_QUAD, 0, { x: 0.2, y: 0.3 }, square, null));
    expect(box.left).toBeCloseTo(0.2);
    expect(box.top).toBeCloseTo(0.3);
    expect([box.right, box.bottom]).toEqual([1, 1]);
  });

  it('keeps the chosen aspect ratio', () => {
    const quad = moveCropCorner(FULL_QUAD, 2, { x: 0.5, y: 0.9 }, square, 1);
    const box = boundingBox(quad);
    expect(box.right - box.left).toBeCloseTo(0.5);
    expect(box.bottom - box.top).toBeCloseTo(0.5);
  });

  it('keeps the corner on its own side and the crop on the page', () => {
    // Dragging the top-left corner past the bottom-right one leaves a minimal crop instead.
    const box = boundingBox(moveCropCorner(FULL_QUAD, 0, { x: 1.5, y: -2 }, square, null));
    expect(box.left).toBeCloseTo(0.95);
    expect(box.top).toBe(0);
    expect(box.right).toBe(1);
  });

  it('centres the largest crop with an aspect ratio', () => {
    const box = boundingBox(centeredCrop(0.5, square));
    expect(box).toEqual({ left: 0.25, top: 0, right: 0.75, bottom: 1 });
  });
});

describe('perspective editing', () => {
  it('moves one corner freely', () => {
    const quad = movePerspectiveCorner(FULL_QUAD, 1, { x: 0.8, y: 0.1 });
    expect(quad[1]).toEqual({ x: 0.8, y: 0.1 });
    expect(quad[0]).toEqual(FULL_QUAD[0]);
  });

  it('refuses a move that would fold the shape', () => {
    expect(movePerspectiveCorner(FULL_QUAD, 0, { x: 1, y: 1 })).toBe(FULL_QUAD);
  });
});
