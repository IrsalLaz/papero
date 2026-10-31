import { DEFAULT_EDITS } from '@/core/document/edits';
import type { Page, Quad } from '@/core/document/types';
import { imageWorker, transferRaster } from '@/core/pipeline/image-worker';
import { renderView } from '@/core/pipeline/render-view';
import { releaseCanvas } from '@/core/render/rasterize';

/** Detection works on a small copy; corners are relative, so this is plenty. */
const DETECT_WIDTH = 640;

/** Looks for the sheet of paper on a page (in its turned frame); null when none is clear. */
export async function detectPageEdges(page: Page): Promise<Quad | null> {
  const canvas = await renderView(
    page.source,
    // Detection needs the photo as taken: no crop, filter, annotations or scan effect.
    {
      rotation: page.edits.rotation,
      straighten: 0,
      filter: DEFAULT_EDITS.filter,
      scan: DEFAULT_EDITS.scan,
      annotations: [],
    },
    DETECT_WIDTH,
  );
  try {
    const context = canvas.getContext('2d');
    if (!context) return null;
    const pixels = context.getImageData(0, 0, canvas.width, canvas.height);
    return await imageWorker().detect(
      transferRaster({ width: pixels.width, height: pixels.height, data: pixels.data }),
    );
  } finally {
    releaseCanvas(canvas);
  }
}
