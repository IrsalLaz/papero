import type { Quad } from '@/core/document/types';
import { isConvexQuad } from './quad';
import { boxBlur, downscaleGray, type Raster, toGray } from './raster';

interface Pt {
  x: number;
  y: number;
}

/** Detection runs on a small copy; corners are relative, so precision loss is tiny. */
const WORK_SIDE = 320;
/** A document smaller than this share of the photo is more likely noise than paper. */
const MIN_AREA = 0.12;
/** Above this the paper already fills the frame and there is nothing to crop. */
const MAX_AREA = 0.97;

/**
 * Finds the four corners of a sheet of paper in a photo, or null when there is no clear sheet.
 * Paper is separated from what it lies on with Otsu's threshold; the largest region that does not
 * touch all four borders is taken as the sheet, and its convex hull is reduced to four corners.
 */
export function detectDocument(raster: Raster): Quad | null {
  const small = downscaleGray(toGray(raster), raster.width, raster.height, WORK_SIDE);
  const { width, height } = small;
  const blurred = boxBlur(small.gray, width, height, 2, 2);
  const threshold = otsuThreshold(blurred);

  // Paper is usually brighter than the table; the darker side covers a light table.
  for (const brightPaper of [true, false]) {
    const mask = new Uint8Array(blurred.length);
    for (let i = 0; i < blurred.length; i++) {
      mask[i] = (blurred[i] ?? 0) > threshold === brightPaper ? 1 : 0;
    }
    const region = largestRegion(mask, width, height);
    if (!region || region.touchesAllBorders) continue;
    const share = region.count / (width * height);
    if (share < MIN_AREA || share > MAX_AREA) continue;

    const rough = reduceToFourCorners(convexHull(region.outline));
    if (!rough) continue;
    const corners = refineCorners(orderCorners(rough), region.outline);
    const quad = corners.map((p) => ({
      x: Math.min(1, Math.max(0, p.x / width)),
      y: Math.min(1, Math.max(0, p.y / height)),
    })) as unknown as Quad;
    if (isConvexQuad(quad) && polygonArea(quad) >= MIN_AREA) return quad;
  }
  return null;
}

export function otsuThreshold(values: Float32Array): number {
  const histogram = new Float64Array(256);
  for (const value of values) {
    const bin = Math.min(255, Math.max(0, Math.round(value)));
    histogram[bin] = (histogram[bin] ?? 0) + 1;
  }
  const total = values.length;
  let sumAll = 0;
  for (let i = 0; i < 256; i++) sumAll += i * (histogram[i] ?? 0);

  let sumBackground = 0;
  let weightBackground = 0;
  let best = 0;
  let bestVariance = -1;
  for (let t = 0; t < 256; t++) {
    weightBackground += histogram[t] ?? 0;
    if (weightBackground === 0) continue;
    const weightForeground = total - weightBackground;
    if (weightForeground === 0) break;
    sumBackground += t * (histogram[t] ?? 0);
    const meanBackground = sumBackground / weightBackground;
    const meanForeground = (sumAll - sumBackground) / weightForeground;
    const variance = weightBackground * weightForeground * (meanBackground - meanForeground) ** 2;
    if (variance > bestVariance) {
      bestVariance = variance;
      best = t;
    }
  }
  return best;
}

interface Region {
  count: number;
  touchesAllBorders: boolean;
  /** Boundary points: the outer edge of every row and every column of the region. */
  outline: Pt[];
}

function largestRegion(mask: Uint8Array, width: number, height: number): Region | null {
  const labels = new Int32Array(mask.length);
  const stack = new Int32Array(mask.length);
  let best: Region | null = null;
  let label = 0;

  for (let start = 0; start < mask.length; start++) {
    if (!mask[start] || labels[start]) continue;
    label++;
    let top = 0;
    stack[top++] = start;
    labels[start] = label;
    let count = 0;
    const rowMin = new Map<number, number>();
    const rowMax = new Map<number, number>();
    const colMin = new Map<number, number>();
    const colMax = new Map<number, number>();
    let minX = width;
    let maxX = -1;
    let minY = height;
    let maxY = -1;

    while (top > 0) {
      const index = stack[--top] ?? 0;
      const x = index % width;
      const y = (index - x) / width;
      count++;
      rowMin.set(y, Math.min(rowMin.get(y) ?? x, x));
      rowMax.set(y, Math.max(rowMax.get(y) ?? x, x));
      colMin.set(x, Math.min(colMin.get(x) ?? y, y));
      colMax.set(x, Math.max(colMax.get(x) ?? y, y));
      minX = Math.min(minX, x);
      maxX = Math.max(maxX, x);
      minY = Math.min(minY, y);
      maxY = Math.max(maxY, y);

      const neighbors = [
        x > 0 ? index - 1 : -1,
        x < width - 1 ? index + 1 : -1,
        y > 0 ? index - width : -1,
        y < height - 1 ? index + width : -1,
      ];
      for (const next of neighbors) {
        if (next >= 0 && mask[next] && !labels[next]) {
          labels[next] = label;
          stack[top++] = next;
        }
      }
    }

    if (!best || count > best.count) {
      const outline: Pt[] = [];
      for (const [y, left] of rowMin) {
        const right = (rowMax.get(y) ?? left) + 1;
        outline.push(
          { x: left, y },
          { x: left, y: y + 1 },
          { x: right, y },
          { x: right, y: y + 1 },
        );
      }
      best = {
        count,
        touchesAllBorders: minX === 0 && minY === 0 && maxX === width - 1 && maxY === height - 1,
        outline,
      };
    }
  }
  return best;
}

function cross(o: Pt, a: Pt, b: Pt): number {
  return (a.x - o.x) * (b.y - o.y) - (a.y - o.y) * (b.x - o.x);
}

/** Andrew's monotone chain. */
export function convexHull(points: Pt[]): Pt[] {
  const sorted = [...points].sort((a, b) => a.x - b.x || a.y - b.y);
  if (sorted.length < 3) return sorted;
  const lower: Pt[] = [];
  for (const p of sorted) {
    while (lower.length >= 2 && cross(lower.at(-2) as Pt, lower.at(-1) as Pt, p) <= 0) lower.pop();
    lower.push(p);
  }
  const upper: Pt[] = [];
  for (const p of sorted.reverse()) {
    while (upper.length >= 2 && cross(upper.at(-2) as Pt, upper.at(-1) as Pt, p) <= 0) upper.pop();
    upper.push(p);
  }
  return [...lower.slice(0, -1), ...upper.slice(0, -1)];
}

/** Repeatedly drops the hull vertex whose removal loses the least area until four remain. */
function reduceToFourCorners(hull: Pt[]): Pt[] | null {
  const points = [...hull];
  if (points.length < 4) return null;
  while (points.length > 4) {
    let weakest = 0;
    let smallest = Number.POSITIVE_INFINITY;
    for (let i = 0; i < points.length; i++) {
      const prev = points[(i - 1 + points.length) % points.length] as Pt;
      const next = points[(i + 1) % points.length] as Pt;
      const area = Math.abs(cross(prev, points[i] as Pt, next));
      if (area < smallest) {
        smallest = area;
        weakest = i;
      }
    }
    points.splice(weakest, 1);
  }
  return points;
}

/**
 * Blurring rounds the sheet's corners, which pulls hull vertices inward. Fitting a line to the
 * middle part of each side and intersecting neighbouring sides recovers the sharp corners.
 */
function refineCorners(corners: Pt[], outline: Pt[]): Pt[] {
  const lines: Array<{ point: Pt; direction: Pt } | null> = corners.map((start, i) => {
    const end = corners[(i + 1) % 4] as Pt;
    const length = Math.hypot(end.x - start.x, end.y - start.y);
    if (length < 1) return null;
    const ux = (end.x - start.x) / length;
    const uy = (end.y - start.y) / length;
    const band = Math.max(1.5, length * 0.03);
    const near = outline.filter((p) => {
      const t = (p.x - start.x) * ux + (p.y - start.y) * uy;
      const distance = Math.abs((p.x - start.x) * -uy + (p.y - start.y) * ux);
      return t > length * 0.15 && t < length * 0.85 && distance < band;
    });
    return near.length >= 4 ? fitLine(near) : null;
  });

  return corners.map((corner, i) => {
    const before = lines[(i + 3) % 4];
    const after = lines[i];
    if (!before || !after) return corner;
    const hit = intersect(before, after);
    // Keep the rough corner when the fit is unstable (nearly parallel sides).
    return hit && Math.hypot(hit.x - corner.x, hit.y - corner.y) < 20 ? hit : corner;
  });
}

/** Total least squares: the line through the centroid along the main axis of the points. */
function fitLine(points: Pt[]): { point: Pt; direction: Pt } {
  const cx = points.reduce((sum, p) => sum + p.x, 0) / points.length;
  const cy = points.reduce((sum, p) => sum + p.y, 0) / points.length;
  let sxx = 0;
  let sxy = 0;
  let syy = 0;
  for (const p of points) {
    sxx += (p.x - cx) ** 2;
    sxy += (p.x - cx) * (p.y - cy);
    syy += (p.y - cy) ** 2;
  }
  const angle = 0.5 * Math.atan2(2 * sxy, sxx - syy);
  return { point: { x: cx, y: cy }, direction: { x: Math.cos(angle), y: Math.sin(angle) } };
}

function intersect(a: { point: Pt; direction: Pt }, b: { point: Pt; direction: Pt }): Pt | null {
  const det = a.direction.x * b.direction.y - a.direction.y * b.direction.x;
  if (Math.abs(det) < 1e-6) return null;
  const dx = b.point.x - a.point.x;
  const dy = b.point.y - a.point.y;
  const t = (dx * b.direction.y - dy * b.direction.x) / det;
  return { x: a.point.x + t * a.direction.x, y: a.point.y + t * a.direction.y };
}

function orderCorners(points: Pt[]): Pt[] {
  const by = (score: (p: Pt) => number) =>
    points.reduce((best, p) => (score(p) > score(best) ? p : best));
  return [
    by((p) => -(p.x + p.y)),
    by((p) => p.x - p.y),
    by((p) => p.x + p.y),
    by((p) => p.y - p.x),
  ];
}

function polygonArea(points: readonly Pt[]): number {
  let area = 0;
  for (let i = 0; i < points.length; i++) {
    const a = points[i] as Pt;
    const b = points[(i + 1) % points.length] as Pt;
    area += a.x * b.y - b.x * a.y;
  }
  return Math.abs(area) / 2;
}
