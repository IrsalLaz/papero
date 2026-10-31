import { expose, transfer } from 'comlink';
import type { Quad } from '@/core/document/types';
import { detectDocument } from '@/core/geometry/detect';
import type { Raster } from '@/core/geometry/raster';
import { type Corners, warpPerspective } from '@/core/geometry/warp';

/** Pixel work that would block the editor: perspective warps and document detection. */
const api = {
  warp(source: Raster, corners: Corners, width: number, height: number): Raster {
    const result = warpPerspective(source, corners, width, height);
    return transfer(result, [result.data.buffer as ArrayBuffer]);
  },

  detect(source: Raster): Quad | null {
    return detectDocument(source);
  },
};

export type ImageWorkerApi = typeof api;

expose(api);
