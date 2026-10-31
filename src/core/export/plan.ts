import { hasPixelEdits } from '@/core/document/edits';
import type { Annotation, Page, PageLayout, QuarterTurn, SourceId } from '@/core/document/types';
import { editedSize } from '@/core/geometry/quad';
import { fitAndCenter, outputPageSize, type Rect, rasterPixels, type Size } from './layout';
import { type ExportSettings, QUALITY_PRESETS } from './settings';

export type PlannedContent =
  /** Stays vector: the source PDF page, plus the user's quarter turns. */
  | {
      kind: 'pdf-page';
      sourceId: SourceId;
      pageIndex: number;
      rotation: QuarterTurn;
      /** Drawn as PDF objects on top; raster pages have them baked in instead. */
      annotations: Annotation[];
    }
  /** Rendered through the edit pipeline on the main thread and embedded as JPEG. */
  | { kind: 'raster'; pixels: Size };

export interface PlannedPage {
  content: PlannedContent;
  /** Output page size in points. */
  page: Size;
  /** Where the content sits on the page, in points from the bottom-left corner. */
  placement: Rect;
  /** Set when the content overflows the printable area ("fill" layout) and must be clipped. */
  clip?: Rect;
  /** The source page already has the output size, so it is copied untouched (links included). */
  copyAsIs: boolean;
}

/** Points of slack when deciding a PDF page already has the requested paper size. */
const SAME_SIZE_TOLERANCE = 1;
const POINTS_PER_MM = 72 / 25.4;
const NO_LAYOUT: PageLayout = { fit: 'contain', marginMm: 0 };

/** Where content goes on paper, honoring the page's margin and fit (PRD F06). */
export function placeOnPaper(
  content: Size,
  page: Size,
  layout: PageLayout,
): { placement: Rect; clip?: Rect } {
  const margin = Math.min(layout.marginMm * POINTS_PER_MM, page.width / 3, page.height / 3);
  const area: Rect = {
    x: margin,
    y: margin,
    width: page.width - margin * 2,
    height: page.height - margin * 2,
  };

  if (layout.fit === 'contain') {
    const fitted = fitAndCenter(content, area);
    return { placement: { ...fitted, x: fitted.x + margin, y: fitted.y + margin } };
  }

  const scale = Math.max(area.width / content.width, area.height / content.height);
  const width = content.width * scale;
  const height = content.height * scale;
  return {
    placement: {
      x: area.x + (area.width - width) / 2,
      y: area.y + (area.height - height) / 2,
      width,
      height,
    },
    clip: area,
  };
}

/** Decides, per page, what the PDF export draws and where. Pure, so it runs anywhere. */
export function planPdfExport(pages: readonly Page[], settings: ExportSettings): PlannedPage[] {
  const { dpi } = QUALITY_PRESETS[settings.quality];

  return pages.map(({ source, edits }) => {
    const content = editedSize(source, edits);
    const page = outputPageSize(
      { kind: source.kind, ...content, dpi: source.kind === 'image' ? source.dpi : undefined },
      settings.paper,
      settings.orientation,
    );
    const layout = settings.paper === 'original' ? NO_LAYOUT : edits.layout;
    const { placement, clip } = placeOnPaper(content, page, layout);

    if (source.kind === 'pdf' && !hasPixelEdits(edits)) {
      // Annotations are drawn in the page's visual frame, which a copied page with /Rotate lacks.
      const fillsPage =
        edits.annotations.length === 0 &&
        !clip &&
        Math.abs(placement.width - page.width) < SAME_SIZE_TOLERANCE &&
        Math.abs(placement.height - page.height) < SAME_SIZE_TOLERANCE &&
        Math.abs(content.width - page.width) < SAME_SIZE_TOLERANCE &&
        Math.abs(content.height - page.height) < SAME_SIZE_TOLERANCE;
      return {
        content: {
          kind: 'pdf-page',
          sourceId: source.sourceId,
          pageIndex: source.pageIndex,
          rotation: edits.rotation,
          annotations: edits.annotations,
        },
        page,
        placement,
        clip,
        copyAsIs: fillsPage,
      };
    }

    // Photos have real pixels; never upscale them. PDF pages can be rendered at any size.
    const natural = source.kind === 'image' ? content : undefined;
    return {
      content: { kind: 'raster', pixels: rasterPixels(placement, dpi, natural) },
      page,
      placement,
      clip,
      copyAsIs: false,
    };
  });
}
