import type { Point, Quad } from '@/core/document/types';
import { clamp01, isConvexQuad } from '@/core/geometry/quad';

/** The smallest crop, as a share of the page, so a handle can never collapse the page. */
const MIN_SIZE = 0.05;

export interface Box {
  left: number;
  top: number;
  right: number;
  bottom: number;
}

export function boundingBox(quad: Quad): Box {
  const xs = quad.map((p) => p.x);
  const ys = quad.map((p) => p.y);
  return {
    left: Math.min(...xs),
    top: Math.min(...ys),
    right: Math.max(...xs),
    bottom: Math.max(...ys),
  };
}

export function boxToQuad({ left, top, right, bottom }: Box): Quad {
  return [
    { x: left, y: top },
    { x: right, y: top },
    { x: right, y: bottom },
    { x: left, y: bottom },
  ];
}

/**
 * Moves one corner of an axis-aligned crop while the opposite corner stays put. The corner cannot
 * cross over to the other side. With `aspect` (width ÷ height in page units, e.g. CSS pixels)
 * the crop keeps that shape.
 */
export function moveCropCorner(
  quad: Quad,
  corner: number,
  to: Point,
  frame: { width: number; height: number },
  aspect: number | null,
): Quad {
  const opposite = boxToQuad(boundingBox(quad))[(corner + 2) % 4] as Point;
  // +1 when the moving corner is right of (or below) the opposite one.
  const signX = corner === 1 || corner === 2 ? 1 : -1;
  const signY = corner === 2 || corner === 3 ? 1 : -1;
  const roomX = signX > 0 ? 1 - opposite.x : opposite.x;
  const roomY = signY > 0 ? 1 - opposite.y : opposite.y;

  let width = clampBetween((to.x - opposite.x) * signX, Math.min(MIN_SIZE, roomX), roomX);
  let height = clampBetween((to.y - opposite.y) * signY, Math.min(MIN_SIZE, roomY), roomY);
  if (aspect) {
    // Follow the pointer's width, derive the height, then shrink both if the page is too short.
    height = (width * frame.width) / aspect / frame.height;
    const shrink = Math.min(1, roomX / width, roomY / height);
    width *= shrink;
    height *= shrink;
  }

  const left = signX > 0 ? opposite.x : opposite.x - width;
  const top = signY > 0 ? opposite.y : opposite.y - height;
  return boxToQuad({ left, top, right: left + width, bottom: top + height });
}

function clampBetween(value: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, value));
}

/** Moves one perspective corner; refuses moves that would fold the shape over itself. */
export function movePerspectiveCorner(quad: Quad, corner: number, to: Point): Quad {
  const next = quad.map((point, i) =>
    i === corner ? { x: clamp01(to.x), y: clamp01(to.y) } : point,
  ) as Quad;
  return isConvexQuad(next) ? next : quad;
}

/** The largest crop with the given aspect (page units), centred on the page. */
export function centeredCrop(aspect: number, frame: { width: number; height: number }): Quad {
  const frameAspect = frame.width / frame.height;
  const width = aspect > frameAspect ? 1 : aspect / frameAspect;
  const height = aspect > frameAspect ? frameAspect / aspect : 1;
  return boxToQuad({
    left: (1 - width) / 2,
    top: (1 - height) / 2,
    right: (1 + width) / 2,
    bottom: (1 + height) / 2,
  });
}
