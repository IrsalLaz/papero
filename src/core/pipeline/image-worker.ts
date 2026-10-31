import { type Remote, transfer, wrap } from 'comlink';
import type { Raster } from '@/core/geometry/raster';
import type { ImageWorkerApi } from '@/workers/image.worker';

let worker: Remote<ImageWorkerApi> | null = null;

/** One long-lived worker for pixel work, created on first use. */
export function imageWorker(): Remote<ImageWorkerApi> {
  worker ??= wrap<ImageWorkerApi>(
    new Worker(new URL('../../workers/image.worker.ts', import.meta.url), {
      type: 'module',
      name: 'image',
    }),
  );
  return worker;
}

/** Hands the pixels over to the worker instead of copying them. The raster is unusable after. */
export function transferRaster<T extends Raster>(raster: T): T {
  return transfer(raster, [raster.data.buffer as ArrayBuffer]);
}
