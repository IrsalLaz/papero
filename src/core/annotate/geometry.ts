import type { Annotation } from '@/core/document/types';

/** A box in the page frame: x and width as shares of page width, y and height of page height. */
export interface Box {
  x: number;
  y: number;
  width: number;
  height: number;
}

/** The box an annotation occupies, ignoring rotation. Ink includes half its stroke width. */
export function annotationBox(annotation: Annotation, pageAspect: number): Box {
  if (annotation.kind !== 'ink') {
    return {
      x: annotation.x,
      y: annotation.y,
      width: annotation.width,
      height: annotation.height,
    };
  }
  const xs = annotation.points.filter((_, i) => i % 2 === 0);
  const ys = annotation.points.filter((_, i) => i % 2 === 1);
  const padX = annotation.width / 2;
  // Stroke width is a share of the page width; in height units it scales by the aspect.
  const padY = (annotation.width / 2) * pageAspect;
  const left = Math.min(...xs) - padX;
  const top = Math.min(...ys) - padY;
  return {
    x: left,
    y: top,
    width: Math.max(...xs) + padX - left,
    height: Math.max(...ys) + padY - top,
  };
}

/** The same annotation shifted by (dx, dy) in page shares. */
export function moveAnnotation<T extends Annotation>(annotation: T, dx: number, dy: number): T {
  if (annotation.kind === 'ink') {
    return {
      ...annotation,
      points: annotation.points.map((value, i) => value + (i % 2 === 0 ? dx : dy)),
    };
  }
  return { ...annotation, x: annotation.x + dx, y: annotation.y + dy };
}

/**
 * Scales an annotation about its top-left corner by `factor`. Text grows its font size, so the
 * box stays the measured size of the text; ink scales its points and stroke.
 */
export function scaleAnnotation<T extends Annotation>(annotation: T, factor: number): T {
  switch (annotation.kind) {
    case 'text':
      return {
        ...annotation,
        size: annotation.size * factor,
        width: annotation.width * factor,
        height: annotation.height * factor,
      };
    case 'ink': {
      const x0 = Math.min(...annotation.points.filter((_, i) => i % 2 === 0));
      const y0 = Math.min(...annotation.points.filter((_, i) => i % 2 === 1));
      return {
        ...annotation,
        width: annotation.width * factor,
        points: annotation.points.map((value, i) =>
          i % 2 === 0 ? x0 + (value - x0) * factor : y0 + (value - y0) * factor,
        ),
      };
    }
    default:
      return {
        ...annotation,
        width: annotation.width * factor,
        height: annotation.height * factor,
      };
  }
}

/** Drops ink points closer than `minStep` to the previous one: fewer points, same stroke. */
export function simplifyPoints(points: readonly number[], minStep: number): number[] {
  const out: number[] = [];
  for (let i = 0; i < points.length; i += 2) {
    const x = points[i] ?? 0;
    const y = points[i + 1] ?? 0;
    const lastX = out.at(-2);
    const lastY = out.at(-1);
    const isLast = i >= points.length - 2;
    if (
      lastX === undefined ||
      lastY === undefined ||
      isLast ||
      Math.hypot(x - lastX, y - lastY) >= minStep
    ) {
      out.push(x, y);
    }
  }
  return out;
}

/** Scales about the box centre, so a rotated annotation grows in place. */
export function scaleAboutCentre<T extends Annotation>(
  annotation: T,
  factor: number,
  pageAspect: number,
): T {
  const before = annotationBox(annotation, pageAspect);
  const scaled = scaleAnnotation(annotation, factor);
  const after = annotationBox(scaled, pageAspect);
  return moveAnnotation(
    scaled,
    before.x + before.width / 2 - (after.x + after.width / 2),
    before.y + before.height / 2 - (after.y + after.height / 2),
  );
}
