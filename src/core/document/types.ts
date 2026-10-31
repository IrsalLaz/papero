export type PageId = string;
export type SourceId = string;

/**
 * Where a page's pixels come from. Width and height are the natural size after the source's own
 * orientation is applied: PDF points honoring the page's /Rotate, or image pixels honoring EXIF.
 */
export type PageSource =
  | { kind: 'pdf'; sourceId: SourceId; pageIndex: number; width: number; height: number }
  | { kind: 'image'; sourceId: SourceId; width: number; height: number };

/** A point in a page's frame: 0..1 on each axis, origin at the top-left. */
export interface Point {
  x: number;
  y: number;
}

/** Corners in order: top-left, top-right, bottom-right, bottom-left. */
export type Quad = [Point, Point, Point, Point];

/** Clockwise. */
export type QuarterTurn = 0 | 90 | 180 | 270;

/** How the page sits on the export paper (PRD F06). Ignored for "original" paper size. */
export interface PageLayout {
  /** contain: the whole page fits; cover: the page fills the printable area and is clipped. */
  fit: 'contain' | 'cover';
  /** White space kept on every side, in millimetres. */
  marginMm: number;
}

/**
 * Non-destructive edits, applied in this order: quarter turns, crop/perspective quad, then
 * straightening. The source itself is never modified.
 */
export interface PageEdits {
  rotation: QuarterTurn;
  /** Crop or perspective corners in the rotated page's frame; absent means the whole page. */
  quad?: Quad;
  /** Fine rotation in degrees (-45..45, clockwise). Corners are filled with paper white. */
  straighten: number;
  layout: PageLayout;
}

export interface Page {
  id: PageId;
  source: PageSource;
  edits: PageEdits;
}

/** The undoable part of the editor state. Must stay serializable: no blobs, bitmaps or functions. */
export interface DocumentState {
  pages: Page[];
}
