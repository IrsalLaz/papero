export interface PageFrame {
  /** CSS pixels. */
  width: number;
  height: number;
}

/** A4 at 96 CSS pixels per inch, for documents that do not state a page size. */
export const A4_FRAME: PageFrame = { width: 793.7, height: 1122.5 };

const PX_PER_PT = 96 / 72;

/** Reads a docx-preview length such as "595.30pt" or "793px" as CSS pixels. */
export function cssLength(value: string | undefined): number | null {
  const match = value?.trim().match(/^(\d+(?:\.\d+)?)(pt|px)$/);
  if (!match?.[1]) return null;
  const number = Number(match[1]);
  return match[2] === 'pt' ? number * PX_PER_PT : number;
}

/** The page frame of a rendered section, falling back to A4 for each missing side. */
export function sectionFrame(width: string | undefined, minHeight: string | undefined): PageFrame {
  return {
    width: cssLength(width) ?? A4_FRAME.width,
    height: cssLength(minHeight) ?? A4_FRAME.height,
  };
}

/**
 * Where to cut a section whose content ran past one page, as offsets from its top. docx-preview
 * only breaks pages where Word recorded a break, so a long section can hold several pages.
 * `tolerance` absorbs the rounding of a coarse measurement.
 */
export function pageSlices(contentHeight: number, pageHeight: number, tolerance = 8): number[] {
  const count = Math.max(1, Math.ceil((contentHeight - tolerance) / pageHeight));
  return Array.from({ length: count }, (_, index) => index * pageHeight);
}
