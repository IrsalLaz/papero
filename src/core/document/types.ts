export type PageId = string;
export type SourceId = string;

/**
 * Where a page's pixels come from. Width and height are the natural size after the source's own
 * orientation is applied: PDF points honoring the page's /Rotate, or image pixels honoring EXIF.
 */
export type PageSource =
  | { kind: 'pdf'; sourceId: SourceId; pageIndex: number; width: number; height: number }
  | { kind: 'image'; sourceId: SourceId; width: number; height: number };

export interface Page {
  id: PageId;
  source: PageSource;
}

/** The undoable part of the editor state. Must stay serializable: no blobs, bitmaps or functions. */
export interface DocumentState {
  pages: Page[];
}
