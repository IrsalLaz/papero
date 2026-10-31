import type { Page, SourceId } from '@/core/document/types';
import { fitAndCenter, outputPageSize, type Rect, rasterPixels, type Size } from './layout';
import { type ExportSettings, QUALITY_PRESETS } from './settings';

export type PlannedContent =
  | { kind: 'pdf-page'; sourceId: SourceId; pageIndex: number }
  | { kind: 'image'; sourceId: SourceId; pixels: Size };

export interface PlannedPage {
  content: PlannedContent;
  /** Output page size in points. */
  page: Size;
  /** Where the content sits on the page, in points from the bottom-left corner. */
  placement: Rect;
  /** The source page already has the output size, so it is copied untouched (links included). */
  copyAsIs: boolean;
}

/** Points of slack when deciding a PDF page already has the requested paper size. */
const SAME_SIZE_TOLERANCE = 1;

/** Decides, per page, what the PDF export draws and where. Pure, so it runs anywhere. */
export function planPdfExport(pages: readonly Page[], settings: ExportSettings): PlannedPage[] {
  const { dpi } = QUALITY_PRESETS[settings.quality];

  return pages.map(({ source }) => {
    const page = outputPageSize(source, settings.paper, settings.orientation);
    const placement = fitAndCenter(source, page);

    if (source.kind === 'pdf') {
      const copyAsIs =
        Math.abs(page.width - source.width) < SAME_SIZE_TOLERANCE &&
        Math.abs(page.height - source.height) < SAME_SIZE_TOLERANCE;
      return {
        content: { kind: 'pdf-page', sourceId: source.sourceId, pageIndex: source.pageIndex },
        page,
        placement,
        copyAsIs,
      };
    }

    return {
      content: {
        kind: 'image',
        sourceId: source.sourceId,
        pixels: rasterPixels(placement, dpi, source),
      },
      page,
      placement,
      copyAsIs: false,
    };
  });
}
