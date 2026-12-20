import { type Remote, transfer, wrap } from 'comlink';
import type { Raster } from '@/core/geometry/raster';
import type { ImageWorkerApi } from '@/workers/image.worker';
import IMAGE_WORKER_URL from '@/workers/image.worker?worker&url';

export { IMAGE_WORKER_URL };

/**
 * Pixel work is spread over a few long-lived workers, so an export can filter several pages at
 * once. One core stays free for the page and pdf.js.
 */
export const IMAGE_WORKER_COUNT = Math.max(
  1,
  Math.min(3, (globalThis.navigator?.hardwareConcurrency ?? 2) - 1),
);

const workers: Remote<ImageWorkerApi>[] = [];
let next = 0;

/** A worker for the next job, in turn; workers are created on first use. */
export function imageWorker(): Remote<ImageWorkerApi> {
  const index = next;
  next = (next + 1) % IMAGE_WORKER_COUNT;
  workers[index] ??= wrap<ImageWorkerApi>(
    new Worker(IMAGE_WORKER_URL, {
      type: 'module',
      name: `image-${index + 1}`,
    }),
  );
  return workers[index];
}

/** Hands the pixels over to the worker instead of copying them. The raster is unusable after. */
export function transferRaster<T extends Raster>(raster: T): T {
  return transfer(raster, [raster.data.buffer as ArrayBuffer]);
}
