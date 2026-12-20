import { beforeEach, describe, expect, it, vi } from 'vitest';
import { useToastStore } from '@/components/ui/toast-store';
import { DEFAULT_EDITS } from '@/core/document/edits';
import { resetLibrary, sessionOf, useLibraryStore } from '@/core/document/library';
import { getSource, registerSource } from '@/core/document/sources';
import type { Page } from '@/core/document/types';
import { deleteDocument, newDocument, showLibrary } from '@/features/library/document-commands';
import { deletePageWithUndo } from '@/features/pages/page-commands';
import { type ImportResult, importFiles } from './import-files';
import { importIntoDocument } from './import-into-document';

vi.mock('./import-files', () => ({ importFiles: vi.fn() }));
vi.mock('@/features/tools/detect-edges', () => ({
  detectPageEdges: async () => [
    { x: 0.1, y: 0.1 },
    { x: 0.9, y: 0.1 },
    { x: 0.9, y: 0.9 },
    { x: 0.1, y: 0.9 },
  ],
}));

const library = () => useLibraryStore.getState();
const pageIds = (id: string) => sessionOf(id)?.doc.pages.map((page) => page.id);
const file = new File(['x'], 'foto.png', { type: 'image/png' });

function photo(id: string): Page {
  registerSource({ kind: 'image', id: `src-${id}`, name: `${id}.png`, blob: new Blob(['x']) });
  return {
    id,
    source: { kind: 'image', sourceId: `src-${id}`, width: 100, height: 140 },
    edits: DEFAULT_EDITS,
  };
}

/** Starts an import that only finishes when the returned function is called. */
function slowImport() {
  let finish: (result: ImportResult) => void = () => {};
  vi.mocked(importFiles).mockReturnValueOnce(
    new Promise((resolve) => {
      finish = resolve;
    }),
  );
  const done = importIntoDocument([file]);
  return async (pages: Page[]) => {
    finish({ pages, issues: [] });
    await done;
  };
}

beforeEach(() => {
  resetLibrary();
  useToastStore.setState({ toasts: [] });
});

describe('importing while moving between documents', () => {
  it('puts the pages in the document they were picked for', async () => {
    const first = library().activeId as string;
    const finish = slowImport();
    newDocument();
    const second = library().activeId as string;
    await finish([photo('a')]);

    expect(library().activeId).toBe(second);
    expect(pageIds(second)).toEqual([]);
    expect(pageIds(first)).toEqual(['a']);
    // The automatic clean-up lands there too, without an undo button for the wrong document.
    expect(sessionOf(first)?.doc.pages[0]?.edits.filter.preset).toBe('paper');
    expect(useToastStore.getState().toasts).toEqual([]);
  });

  it('frees the files of a document deleted before they were ready', async () => {
    const first = library().activeId as string;
    const finish = slowImport();
    showLibrary();
    deleteDocument(first);
    await finish([photo('b')]);
    expect(getSource('src-b')).toBeUndefined();
    // Never an empty list: the upload screen of a fresh document takes over.
    expect(library().documents).toHaveLength(1);
    expect(library().activeId).not.toBeNull();
  });

  it('drops a document that was left before its only file turned out unreadable', async () => {
    const open = slowImport();
    await open([photo('c')]);
    newDocument();
    const finish = slowImport();
    showLibrary();
    expect(library().documents).toHaveLength(2);
    await finish([]);
    expect(library().documents).toHaveLength(1);
  });

  it('takes undo notifications away when another document opens', async () => {
    const finish = slowImport();
    await finish([photo('d'), photo('e')]);
    deletePageWithUndo('d');
    expect(useToastStore.getState().toasts.some((toast) => toast.action)).toBe(true);
    newDocument();
    expect(useToastStore.getState().toasts.some((toast) => toast.action)).toBe(false);
  });

  it('frees every file of a deleted document, deleted pages included', async () => {
    const id = library().activeId as string;
    const finish = slowImport();
    await finish([photo('f'), photo('g')]);
    deletePageWithUndo('f');
    expect(getSource('src-f')).toBeDefined();
    deleteDocument(id);
    expect([getSource('src-f'), getSource('src-g')]).toEqual([undefined, undefined]);
  });
});
