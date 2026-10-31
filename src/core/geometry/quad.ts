import type { PageEdits, Point, Quad, QuarterTurn } from '@/core/document/types';

export interface Size {
  width: number;
  height: number;
}

export const FULL_QUAD: Quad = [
  { x: 0, y: 0 },
  { x: 1, y: 0 },
  { x: 1, y: 1 },
  { x: 0, y: 1 },
];

export function rotatedSize(size: Size, rotation: QuarterTurn): Size {
  return rotation === 90 || rotation === 270
    ? { width: size.height, height: size.width }
    : { width: size.width, height: size.height };
}

export function addTurns(rotation: QuarterTurn, turns: number): QuarterTurn {
  return ((((rotation + turns * 90) % 360) + 360) % 360) as QuarterTurn;
}

/**
 * The same corners after turning the page `turns` quarter turns clockwise, re-ordered so the
 * first corner is still the top-left one.
 */
export function rotateQuad(quad: Quad, turns: number): Quad {
  let result = quad;
  for (let i = 0; i < ((turns % 4) + 4) % 4; i++) {
    const [tl, tr, br, bl] = result.map(({ x, y }) => ({ x: 1 - y, y: x })) as Quad;
    result = [bl, tl, tr, br];
  }
  return result;
}

export function isAxisAligned(quad: Quad, tolerance = 1e-6): boolean {
  const [tl, tr, br, bl] = quad;
  return (
    Math.abs(tl.x - bl.x) < tolerance &&
    Math.abs(tr.x - br.x) < tolerance &&
    Math.abs(tl.y - tr.y) < tolerance &&
    Math.abs(bl.y - br.y) < tolerance
  );
}

export function isFullQuad(quad: Quad): boolean {
  return quad.every(
    (point, i) =>
      Math.abs(point.x - (FULL_QUAD[i]?.x ?? 0)) < 1e-6 &&
      Math.abs(point.y - (FULL_QUAD[i]?.y ?? 0)) < 1e-6,
  );
}

/** True when the corners form a convex quadrilateral in clockwise order (on screen). */
export function isConvexQuad(quad: Quad): boolean {
  let sign = 0;
  for (let i = 0; i < 4; i++) {
    const a = quad[i] as Point;
    const b = quad[(i + 1) % 4] as Point;
    const c = quad[(i + 2) % 4] as Point;
    const cross = (b.x - a.x) * (c.y - b.y) - (b.y - a.y) * (c.x - b.x);
    if (Math.abs(cross) < 1e-9) return false;
    if (sign === 0) sign = Math.sign(cross);
    else if (Math.sign(cross) !== sign) return false;
  }
  return sign > 0;
}

function distance(a: Point, b: Point, frame: Size): number {
  return Math.hypot((a.x - b.x) * frame.width, (a.y - b.y) * frame.height);
}

/** Size of the straightened rectangle: the longer of each pair of opposite edges. */
export function quadOutputSize(quad: Quad, frame: Size): Size {
  const [tl, tr, br, bl] = quad;
  return {
    width: Math.max(distance(tl, tr, frame), distance(bl, br, frame)),
    height: Math.max(distance(tl, bl, frame), distance(tr, br, frame)),
  };
}

/** Size of a page after its geometry edits, in the source's own units (points or pixels). */
export function editedSize(source: Size, edits: Pick<PageEdits, 'rotation' | 'quad'>): Size {
  const frame = rotatedSize(source, edits.rotation);
  return edits.quad ? quadOutputSize(edits.quad, frame) : frame;
}

export function clamp01(value: number): number {
  return Math.min(1, Math.max(0, value));
}
