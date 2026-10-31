import { useDocumentStore } from '@/core/document/store';
import type { Page } from '@/core/document/types';

/** The selected page, for tools that edit one page at a time. */
export function useSelectedPage(): Page | undefined {
  return useDocumentStore((state) =>
    state.doc.pages.find((page) => page.id === state.selectedPageId),
  );
}
