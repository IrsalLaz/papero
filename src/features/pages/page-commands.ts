import { showToast } from '@/components/ui/toast-store';
import { useDocumentStore } from '@/core/document/store';
import type { PageId } from '@/core/document/types';
import { i18n } from '@/i18n';

/** Page actions shared by the page menu and keyboard shortcuts. */

export function deletePageWithUndo(id: PageId): void {
  const store = useDocumentStore.getState();
  const number = store.doc.pages.findIndex((page) => page.id === id) + 1;
  if (number === 0) return;
  store.removePages([id]);
  showToast('info', i18n.t('pages.deleted', { number }), {
    label: i18n.t('editor.undo'),
    onClick: () => useDocumentStore.getState().undo(),
  });
}

export function movePageBy(id: PageId, offset: number): void {
  const store = useDocumentStore.getState();
  const index = store.doc.pages.findIndex((page) => page.id === id);
  if (index !== -1) store.movePage(id, index + offset);
}

export function selectPageBy(offset: number): void {
  const store = useDocumentStore.getState();
  const index = store.doc.pages.findIndex((page) => page.id === store.selectedPageId);
  const next = store.doc.pages[index + offset];
  if (next) store.selectPage(next.id);
}
