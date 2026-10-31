import { expose, transfer } from 'comlink';
import type { FilterSettings, Quad, ScanSettings } from '@/core/document/types';
import { detectDocument } from '@/core/geometry/detect';
import type { Raster } from '@/core/geometry/raster';
import { type Corners, warpPerspective } from '@/core/geometry/warp';
import { applyFilter } from '@/core/image/filters';
import { applyScanEffect } from '@/core/image/scan-effect';

/** Pixel work that would block the editor: warps, document detection, filters, scan effect. */
const api = {
  warp(source: Raster, corners: Corners, width: number, height: number): Raster {
    const result = warpPerspective(source, corners, width, height);
    return transfer(result, [result.data.buffer as ArrayBuffer]);
  },

  detect(source: Raster): Quad | null {
    return detectDocument(source);
  },

  /** The colour edits in pipeline order: filter first, then the scan effect. */
  colorize(source: Raster, filter: FilterSettings, scan: ScanSettings): Raster {
    applyFilter(source, filter);
    const result = applyScanEffect(source, scan);
    return transfer(result, [result.data.buffer as ArrayBuffer]);
  },
};

export type ImageWorkerApi = typeof api;

expose(api);
