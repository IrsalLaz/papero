import { showToast } from '@/components/ui/toast-store';
import {
  type DocumentId,
  sessionOf,
  updateEditsIn,
  useLibraryStore,
} from '@/core/document/library';
import { useDocumentStore } from '@/core/document/store';
import type { Page, PageId, Quad } from '@/core/document/types';
import { detectPageEdges } from '@/features/tools/detect-edges';
import { i18n } from '@/i18n';

/**
 * PRD UX principle 1: photos arrive already cropped to the sheet of paper, with the Paper filter
 * on. All of it goes in as one undo step, and the toast offers to undo it. Photos without a clear
 * sheet (screenshots, pictures) are left alone, filter included.
 */
export async function autoStraightenPhotos(
  pages: readonly Page[],
  documentId: DocumentId,
): Promise<void> {
  const found = new Map<PageId, Quad>();
  for (const page of pages) {
    // Images with a print resolution (converted Word pages) are documents, not photos.
    if (page.source.kind !== 'image' || page.source.dpi) continue;
    try {
      const quad = await detectPageEdges(page);
      if (quad) found.set(page.id, quad);
    } catch (error) {
      // A missed detection only means the photo stays uncropped.
      console.warn('Edge detection failed', error);
    }
  }
  if (found.size === 0) return;

  const current = sessionOf(documentId)?.doc.pages ?? [];
  // Leave alone pages that were deleted or cropped by hand while detection ran.
  const ids = current
    .filter((page) => found.has(page.id) && !page.edits.quad)
    .map((page) => page.id);
  if (ids.length === 0) return;
  updateEditsIn(documentId, ids, (edits, page) => {
    edits.quad = found.get(page.id);
    if (edits.filter.preset === 'original') edits.filter.preset = 'paper';
  });
  // Its undo button acts on the open document, so it only makes sense there.
  if (useLibraryStore.getState().activeId !== documentId) return;
  showToast('info', i18n.t('import.autoCropped', { count: ids.length }), {
    label: i18n.t('editor.undo'),
    onClick: () => useDocumentStore.getState().undo(),
  });
}
