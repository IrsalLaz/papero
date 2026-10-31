import type { PageSource } from '@/core/document/types';

export interface Size {
  width: number;
  height: number;
}

export interface Rect extends Size {
  x: number;
  y: number;
}

export type PaperSize = 'original' | 'a4' | 'f4' | 'letter';
export type Orientation = 'auto' | 'portrait' | 'landscape';

/** Portrait sizes in points (1/72 inch). F4 is the 215 × 330 mm folio used for Indonesian paperwork. */
export const PAPER_SIZES: Record<Exclude<PaperSize, 'original'>, Size> = {
  a4: { width: 595.28, height: 841.89 },
  f4: { width: 609.45, height: 935.43 },
  letter: { width: 612, height: 792 },
};

const POINTS_PER_INCH = 72;

type SourceShape = Pick<PageSource, 'kind' | 'width' | 'height'> & { dpi?: number };

/** Size of a page in the exported PDF, in points. */
export function outputPageSize(
  source: SourceShape,
  paper: PaperSize,
  orientation: Orientation,
): Size {
  if (paper === 'original') {
    if (source.kind === 'pdf') return { width: source.width, height: source.height };
    if (source.dpi) {
      const scale = POINTS_PER_INCH / source.dpi;
      return { width: source.width * scale, height: source.height * scale };
    }
    // A photo has no physical size, so it gets A4 width at its own aspect ratio.
    const width = PAPER_SIZES.a4.width;
    return { width, height: (width * source.height) / source.width };
  }
  const { width, height } = PAPER_SIZES[paper];
  const landscape =
    orientation === 'landscape' || (orientation === 'auto' && source.width > source.height);
  return landscape ? { width: height, height: width } : { width, height };
}

/** The content scaled to fit inside the page and centered, measured from the bottom-left corner. */
export function fitAndCenter(content: Size, page: Size): Rect {
  const scale = Math.min(page.width / content.width, page.height / content.height);
  const width = content.width * scale;
  const height = content.height * scale;
  return { x: (page.width - width) / 2, y: (page.height - height) / 2, width, height };
}

/** Pixels needed to print `placed` points at `dpi`, never upscaling past the source's own pixels. */
export function rasterPixels(placed: Size, dpi: number, natural?: Size): Size {
  let width = Math.round((placed.width / POINTS_PER_INCH) * dpi);
  let height = Math.round((placed.height / POINTS_PER_INCH) * dpi);
  if (natural && width > natural.width) {
    height = Math.round((height * natural.width) / width);
    width = natural.width;
  }
  return { width: Math.max(1, width), height: Math.max(1, height) };
}

export interface EmbeddedPlacement {
  x: number;
  y: number;
  scale: number;
  /** Degrees, counter-clockwise, as pdf-lib's drawPage expects. */
  rotate: number;
}

/**
 * drawPage arguments that put an embedded (unrotated) PDF page into `target` the way a viewer
 * would show it with its /Rotate applied. pdf-lib scales, then rotates counter-clockwise around
 * (x, y); /Rotate turns the page clockwise.
 */
export function embeddedPagePlacement(
  embedded: Size,
  rotation: number,
  target: Rect,
): EmbeddedPlacement {
  const quarterTurns = (((Math.round(rotation / 90) % 4) + 4) % 4) as 0 | 1 | 2 | 3;
  const sideways = quarterTurns % 2 === 1;
  const scale = target.width / (sideways ? embedded.height : embedded.width);
  const width = embedded.width * scale;
  const height = embedded.height * scale;

  switch (quarterTurns) {
    case 1:
      return { x: target.x, y: target.y + width, scale, rotate: -90 };
    case 2:
      return { x: target.x + width, y: target.y + height, scale, rotate: -180 };
    case 3:
      return { x: target.x + height, y: target.y, scale, rotate: -270 };
    default:
      return { x: target.x, y: target.y, scale, rotate: 0 };
  }
}
