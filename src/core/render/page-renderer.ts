import type { PageSource, SourceId } from '@/core/document/types';
import { editedSize } from '@/core/geometry/quad';
import { type PageView, renderView, viewKey } from '@/core/pipeline/render-view';
import { releaseCanvas } from './rasterize';

export type RenderPriority = 'high' | 'low';

/** Widths are rounded up to this step so small resizes reuse cached bitmaps. */
const WIDTH_STEP = 128;
/** Keeps memory bounded: a 1600 px A4 bitmap is roughly 10 MB. */
const CACHE_LIMIT = 48;
/** pdf.js renders on the main thread; more parallel renders only add jank. */
const MAX_CONCURRENT = 2;
/** Canvas size limits on mobile Safari make larger renders fail. */
const MAX_PDF_WIDTH = 4096;

const cache = new Map<string, ImageBitmap>();
const inflight = new Map<string, Promise<ImageBitmap>>();
const waiting: Array<() => void> = [];
let running = 0;

export function bucketWidth(width: number): number {
  return Math.max(WIDTH_STEP, Math.ceil(width / WIDTH_STEP) * WIDTH_STEP);
}

function targetWidth(source: PageSource, view: PageView, width: number): number {
  const bucketed = bucketWidth(width);
  // Never upscale photos past their own pixels; vector PDFs can go up to the canvas limit.
  return source.kind === 'image'
    ? Math.min(bucketed, Math.round(editedSize(source, view).width))
    : Math.min(bucketed, MAX_PDF_WIDTH);
}

function cacheKey(source: PageSource, view: PageView, width: number): string {
  const base = source.kind === 'pdf' ? `${source.sourceId}#${source.pageIndex}` : source.sourceId;
  return `${base}|${viewKey(view)}@${width}`;
}

/**
 * Renders a page with its edits at roughly `width` device pixels. Callers must draw the bitmap
 * right away and not keep it: evicted bitmaps are closed on the next task.
 */
export function renderPage(
  source: PageSource,
  view: PageView,
  width: number,
  priority: RenderPriority = 'low',
): Promise<ImageBitmap> {
  const target = targetWidth(source, view, width);
  const key = cacheKey(source, view, target);

  const cached = cache.get(key);
  if (cached) {
    cache.delete(key);
    cache.set(key, cached);
    return Promise.resolve(cached);
  }

  const pending = inflight.get(key);
  if (pending) return pending;

  const job = withSlot(priority, async () => {
    const canvas = await renderView(source, view, target);
    const bitmap = await createImageBitmap(canvas);
    releaseCanvas(canvas);
    return bitmap;
  })
    .then((bitmap) => {
      remember(key, bitmap);
      return bitmap;
    })
    .finally(() => inflight.delete(key));
  inflight.set(key, job);
  return job;
}

/**
 * Renders a page for zooming in, at exactly `width` device pixels or the photo's own size. The
 * bitmap is the caller's to close: at tens of megabytes each, these must never pile up in the
 * cache. Renders that are still waiting when `signal` aborts are skipped.
 */
export function renderSharpPage(
  source: PageSource,
  view: PageView,
  width: number,
  signal: AbortSignal,
): Promise<ImageBitmap> {
  return withSlot('high', async () => {
    signal.throwIfAborted();
    const natural = editedSize(source, view).width;
    const target = source.kind === 'image' ? Math.min(width, Math.round(natural)) : width;
    const canvas = await renderView(source, view, target);
    const bitmap = await createImageBitmap(canvas);
    releaseCanvas(canvas);
    return bitmap;
  });
}

/** Drops the cached bitmaps of sources that are gone, e.g. with a deleted document. */
export function forgetRenders(sourceIds: Iterable<SourceId>): void {
  const gone = new Set(sourceIds);
  for (const [key, bitmap] of cache) {
    if (!gone.has(key.slice(0, key.search(/[#|]/)))) continue;
    cache.delete(key);
    bitmap.close();
  }
}

async function withSlot<T>(priority: RenderPriority, task: () => Promise<T>): Promise<T> {
  if (running >= MAX_CONCURRENT) {
    await new Promise<void>((resolve) => {
      if (priority === 'high') waiting.unshift(resolve);
      else waiting.push(resolve);
    });
  }
  running++;
  try {
    return await task();
  } finally {
    running--;
    waiting.shift()?.();
  }
}

function remember(key: string, bitmap: ImageBitmap): void {
  cache.set(key, bitmap);
  while (cache.size > CACHE_LIMIT) {
    const oldest = cache.keys().next();
    if (oldest.done) break;
    const evicted = cache.get(oldest.value);
    cache.delete(oldest.value);
    // Callers that already received this bitmap draw it in a microtask, before this runs.
    if (evicted) setTimeout(() => evicted.close(), 0);
  }
}
