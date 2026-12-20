export const MIN_ZOOM = 1;
export const MAX_ZOOM = 4;

/** Stops of the zoom buttons and keys; pinch and Ctrl+scroll move freely between them. */
const STOPS = [1, 1.25, 1.5, 2, 3, 4] as const;

/** Close enough to a stop to count as being on it (99.9% is 100% to a person). */
const TOLERANCE = 0.01;

export function clampZoom(zoom: number): number {
  return Math.min(MAX_ZOOM, Math.max(MIN_ZOOM, zoom));
}

/** The next stop in or out from any zoom. */
export function stepZoom(zoom: number, direction: 1 | -1): number {
  const next =
    direction === 1
      ? STOPS.find((stop) => stop > zoom + TOLERANCE)
      : STOPS.findLast((stop) => stop < zoom - TOLERANCE);
  return next ?? clampZoom(zoom);
}

/**
 * Device pixels to render a zoomed page at, or undefined when the normal preview is sharp enough.
 * The area is capped because an RGBA bitmap takes 4 bytes per pixel, several times over while
 * edits are applied, which can crash a phone's tab.
 */
export function sharpWidth(
  fitted: { width: number; height: number },
  zoom: number,
  pixelRatio: number,
  maxPixels: number,
): number | undefined {
  if (zoom <= 1) return undefined;
  const wanted = fitted.width * zoom * pixelRatio;
  const limit = Math.sqrt((maxPixels * fitted.width) / fitted.height);
  return Math.round(Math.min(wanted, limit));
}
