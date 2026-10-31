import { getSource } from '@/core/document/sources';
import type { PageSource } from '@/core/document/types';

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

function targetWidth(source: PageSource, width: number): number {
  const bucketed = bucketWidth(width);
  // Never upscale photos past their own pixels; vector PDFs can go up to the canvas limit.
  return source.kind === 'image'
    ? Math.min(bucketed, source.width)
    : Math.min(bucketed, MAX_PDF_WIDTH);
}

function cacheKey(source: PageSource, width: number): string {
  const base = source.kind === 'pdf' ? `${source.sourceId}#${source.pageIndex}` : source.sourceId;
  return `${base}@${width}`;
}

/**
 * Renders a page at roughly `width` device pixels. Callers must draw the bitmap right away and
 * not keep it: evicted bitmaps are closed on the next task.
 */
export function renderPage(
  source: PageSource,
  width: number,
  priority: RenderPriority = 'low',
): Promise<ImageBitmap> {
  const target = targetWidth(source, width);
  const key = cacheKey(source, target);

  const cached = cache.get(key);
  if (cached) {
    cache.delete(key);
    cache.set(key, cached);
    return Promise.resolve(cached);
  }

  const pending = inflight.get(key);
  if (pending) return pending;

  const job = withSlot(priority, () => draw(source, target))
    .then((bitmap) => {
      remember(key, bitmap);
      return bitmap;
    })
    .finally(() => inflight.delete(key));
  inflight.set(key, job);
  return job;
}

/** Drops every cached bitmap, e.g. when the document is cleared. */
export function clearRenderCache(): void {
  for (const bitmap of cache.values()) bitmap.close();
  cache.clear();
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

async function draw(source: PageSource, width: number): Promise<ImageBitmap> {
  const loaded = getSource(source.sourceId);
  if (!loaded) throw new Error(`Unknown source ${source.sourceId}`);
  const height = Math.max(1, Math.round((width * source.height) / source.width));

  if (loaded.kind === 'image') return drawImage(loaded.blob, width, height);
  if (source.kind !== 'pdf') throw new Error('PDF source expected');

  const page = await loaded.pdf.getPage(source.pageIndex + 1);
  try {
    const scale = width / page.getViewport({ scale: 1 }).width;
    const viewport = page.getViewport({ scale });
    const canvas = document.createElement('canvas');
    canvas.width = Math.round(viewport.width);
    canvas.height = Math.round(viewport.height);
    await page.render({ canvas, viewport, background: 'white' }).promise;
    const bitmap = await createImageBitmap(canvas);
    releaseCanvas(canvas);
    return bitmap;
  } finally {
    page.cleanup();
  }
}

async function drawImage(blob: Blob, width: number, height: number): Promise<ImageBitmap> {
  const bitmap = await createImageBitmap(blob, {
    resizeWidth: width,
    resizeHeight: height,
    resizeQuality: 'high',
  });
  if (bitmap.width === width) return bitmap;

  // Some browsers ignore the resize options; scale through a canvas instead.
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const context = canvas.getContext('2d');
  if (!context) throw new Error('2D canvas is not available');
  context.imageSmoothingQuality = 'high';
  context.drawImage(bitmap, 0, 0, width, height);
  bitmap.close();
  const scaled = await createImageBitmap(canvas);
  releaseCanvas(canvas);
  return scaled;
}

/** Shrinking the canvas frees its backing store now instead of at garbage collection. */
function releaseCanvas(canvas: HTMLCanvasElement): void {
  canvas.width = 0;
  canvas.height = 0;
}
