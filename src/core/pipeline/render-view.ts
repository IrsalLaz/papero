import { drawAnnotations } from '@/core/annotate/draw-canvas';
import { hasColorEdits } from '@/core/document/edits';
import { getSource } from '@/core/document/sources';
import type { PageEdits, PageSource } from '@/core/document/types';
import { editedSize, isAxisAligned, rotatedSize } from '@/core/geometry/quad';
import type { Raster } from '@/core/geometry/raster';
import type { Corners } from '@/core/geometry/warp';
import { releaseCanvas, renderPdfPage } from '@/core/render/rasterize';
import { imageWorker, transferRaster } from './image-worker';

/** The edits that change a page's pixels (layout only matters on paper). */
export type PageView = Pick<
  PageEdits,
  'rotation' | 'quad' | 'straighten' | 'filter' | 'scan' | 'annotations'
>;

export function viewOf(edits: PageEdits): PageView {
  return {
    rotation: edits.rotation,
    quad: edits.quad,
    straighten: edits.straighten,
    filter: edits.filter,
    scan: edits.scan,
    annotations: edits.annotations,
  };
}

/** A stable key for caches and effect dependencies. */
export function viewKey(view: PageView): string {
  return JSON.stringify([
    view.rotation,
    view.quad,
    view.straighten,
    view.filter,
    view.scan,
    view.annotations,
  ]);
}

/** Mobile Safari refuses canvases much larger than this. */
const MAX_CANVAS_SIDE = 4096;

/**
 * Renders a page with its edits applied, `width` pixels wide, on paper white: quarter turns, then
 * the crop or perspective quad, then straightening. Runs on the main thread because pdf.js does;
 * the perspective warp itself happens in the image worker.
 */
export async function renderView(
  source: PageSource,
  view: PageView,
  width: number,
): Promise<HTMLCanvasElement> {
  const frame = rotatedSize(source, view.rotation);
  const edited = editedSize(source, view);
  const outWidth = Math.max(1, Math.round(width));
  const outHeight = Math.max(1, Math.round((outWidth * edited.height) / edited.width));

  // Render the turned page large enough that the cropped part still has `width` pixels.
  const naturalLimit = source.kind === 'image' ? frame.width : MAX_CANVAS_SIDE;
  const frameWidth = Math.max(
    1,
    Math.round(Math.min((outWidth * frame.width) / edited.width, naturalLimit, MAX_CANVAS_SIDE)),
  );
  const turned = await renderTurned(source, view.rotation, frameWidth);

  let result: HTMLCanvasElement;
  if (!view.quad) {
    result = turned.width === outWidth ? turned : resized(turned, outWidth, outHeight);
  } else if (isAxisAligned(view.quad)) {
    const [topLeft, , bottomRight] = view.quad;
    result = canvas(outWidth, outHeight);
    context(result).drawImage(
      turned,
      topLeft.x * turned.width,
      topLeft.y * turned.height,
      (bottomRight.x - topLeft.x) * turned.width,
      (bottomRight.y - topLeft.y) * turned.height,
      0,
      0,
      outWidth,
      outHeight,
    );
  } else {
    const pixels = context(turned).getImageData(0, 0, turned.width, turned.height);
    const corners = view.quad.map((p) => [
      p.x * turned.width,
      p.y * turned.height,
    ]) as unknown as Corners;
    const warped = await imageWorker().warp(
      transferRaster({ width: pixels.width, height: pixels.height, data: pixels.data }),
      corners,
      outWidth,
      outHeight,
    );
    result = canvas(outWidth, outHeight);
    context(result).putImageData(
      new ImageData(warped.data as Uint8ClampedArray<ArrayBuffer>, warped.width, warped.height),
      0,
      0,
    );
  }
  if (result !== turned) releaseCanvas(turned);

  const page = view.straighten === 0 ? result : straightened(result, view.straighten);

  // Filter, then annotations on top, then the scan effect over both: a signature should look
  // scanned too (PRD F13).
  const { filter, scan } = view;
  if (hasColorEdits({ filter, scan: { ...scan, intensity: 0 } })) {
    await inWorker(page, (raster) => imageWorker().filter(raster, filter));
  }
  await drawAnnotations(context(page), view.annotations, page.width, page.height);
  if (scan.intensity > 0) await inWorker(page, (raster) => imageWorker().scan(raster, scan));
  return page;
}

/** Hands the canvas pixels to the image worker and paints back what it returns. */
async function inWorker(
  canvas: HTMLCanvasElement,
  process: (raster: Raster) => Promise<Raster>,
): Promise<void> {
  const pixels = context(canvas).getImageData(0, 0, canvas.width, canvas.height);
  const result = await process(
    transferRaster({ width: pixels.width, height: pixels.height, data: pixels.data }),
  );
  context(canvas).putImageData(
    new ImageData(result.data as Uint8ClampedArray<ArrayBuffer>, result.width, result.height),
    0,
    0,
  );
}

async function renderTurned(
  source: PageSource,
  rotation: PageView['rotation'],
  frameWidth: number,
): Promise<HTMLCanvasElement> {
  const sideways = rotation === 90 || rotation === 270;
  const frameHeight = Math.max(
    1,
    Math.round(
      (frameWidth * rotatedSize(source, rotation).height) / rotatedSize(source, rotation).width,
    ),
  );
  const sourceWidth = sideways ? frameHeight : frameWidth;
  const sourceHeight = sideways ? frameWidth : frameHeight;

  const loaded = getSource(source.sourceId);
  if (!loaded) throw new Error(`Unknown source ${source.sourceId}`);

  let upright: HTMLCanvasElement;
  if (loaded.kind === 'pdf' && source.kind === 'pdf') {
    upright = await renderPdfPage(loaded.pdf, source.pageIndex, sourceWidth);
  } else if (loaded.kind === 'image') {
    const bitmap = await createImageBitmap(loaded.blob, {
      resizeWidth: sourceWidth,
      resizeHeight: sourceHeight,
      resizeQuality: 'high',
    });
    upright = canvas(sourceWidth, sourceHeight);
    // Draws at the target size even where the resize options are ignored.
    context(upright).drawImage(bitmap, 0, 0, sourceWidth, sourceHeight);
    bitmap.close();
  } else {
    throw new Error('Source kind does not match the page');
  }
  if (rotation === 0) return upright;

  const turned = canvas(frameWidth, frameHeight);
  const ctx = context(turned);
  ctx.translate(frameWidth / 2, frameHeight / 2);
  ctx.rotate((rotation * Math.PI) / 180);
  ctx.drawImage(upright, -upright.width / 2, -upright.height / 2);
  releaseCanvas(upright);
  return turned;
}

function straightened(input: HTMLCanvasElement, degrees: number): HTMLCanvasElement {
  const output = canvas(input.width, input.height);
  const ctx = context(output);
  ctx.translate(input.width / 2, input.height / 2);
  ctx.rotate((degrees * Math.PI) / 180);
  ctx.drawImage(input, -input.width / 2, -input.height / 2);
  releaseCanvas(input);
  return output;
}

function resized(input: HTMLCanvasElement, width: number, height: number): HTMLCanvasElement {
  const output = canvas(width, height);
  context(output).drawImage(input, 0, 0, width, height);
  return output;
}

/** A canvas already painted paper white. */
function canvas(width: number, height: number): HTMLCanvasElement {
  const element = document.createElement('canvas');
  element.width = width;
  element.height = height;
  const ctx = context(element);
  ctx.fillStyle = '#ffffff';
  ctx.fillRect(0, 0, width, height);
  return element;
}

function context(element: HTMLCanvasElement): CanvasRenderingContext2D {
  const ctx = element.getContext('2d', { willReadFrequently: false });
  if (!ctx) throw new Error('2D canvas is not available');
  ctx.imageSmoothingQuality = 'high';
  return ctx;
}
