import { beforeEach, describe, expect, it } from 'vitest';
import { DEFAULT_EDITS } from './edits';
import {
  activateDocument,
  addDocument,
  addPagesTo,
  assetIdsOf,
  closeActiveDocument,
  forgetDocument,
  resetLibrary,
  sessionOf,
  updateEditsIn,
  useLibraryStore,
} from './library';
import { useDocumentStore } from './store';
import type { Page } from './types';

const page = (name: string): Page => ({
  id: name,
  source: { kind: 'image', sourceId: `src-${name}`, width: 100, height: 140 },
  edits: DEFAULT_EDITS,
});
const editor = () => useDocumentStore.getState();
const openIds = () => editor().doc.pages.map((p) => p.id);
const activeId = () => useLibraryStore.getState().activeId as string;

beforeEach(resetLibrary);

/** Two documents, with the second one open. */
function twoDocuments(): [string, string] {
  const first = activeId();
  addPagesTo(first, [page('a'), page('b')]);
  closeActiveDocument();
  const second = addDocument();
  activateDocument(second);
  addPagesTo(second, [page('x')]);
  return [first, second];
}

describe('library', () => {
  it('keeps pages, selection and undo history of each document apart', () => {
    const [first, second] = twoDocuments();
    expect(openIds()).toEqual(['x']);

    closeActiveDocument();
    activateDocument(first);
    editor().selectPage('b');
    editor().removePages(['a']);
    closeActiveDocument();
    activateDocument(second);
    editor().undo();
    expect(openIds()).toEqual([]);
    editor().redo();

    closeActiveDocument();
    activateDocument(first);
    expect(openIds()).toEqual(['b']);
    expect(editor().selectedPageId).toBe('b');
    editor().undo();
    expect(openIds()).toEqual(['a', 'b']);
  });

  it('adds late pages and edits to their own document, not to the open one', () => {
    const [first] = twoDocuments();
    expect(addPagesTo(first, [page('c')])).toBe(true);
    updateEditsIn(first, ['c'], (edits) => {
      edits.rotation = 90;
    });
    expect(openIds()).toEqual(['x']);

    closeActiveDocument();
    activateDocument(first);
    expect(openIds()).toEqual(['a', 'b', 'c']);
    expect(editor().doc.pages[2]?.edits.rotation).toBe(90);
    // Both are undo steps of that document.
    editor().undo();
    expect(editor().doc.pages[2]?.edits.rotation).toBe(0);
    editor().undo();
    expect(openIds()).toEqual(['a', 'b']);
  });

  it('refuses pages for a deleted document', () => {
    const [first] = twoDocuments();
    forgetDocument(first);
    expect(addPagesTo(first, [page('c')])).toBe(false);
    expect(sessionOf(first)).toBeUndefined();
    expect(openIds()).toEqual(['x']);
  });

  it('reports a document without pages as blank when it closes', () => {
    const id = activeId();
    expect(closeActiveDocument()?.id).toBe(id);
    activateDocument(id);
    addPagesTo(id, [page('a')]);
    expect(closeActiveDocument()).toBeNull();
  });

  it('remembers the sources of deleted pages, which undo can bring back', () => {
    const id = activeId();
    addPagesTo(id, [page('a'), page('b')]);
    editor().removePages(['a']);
    expect(useLibraryStore.getState().documents[0]?.sourceIds).toEqual(['src-a', 'src-b']);
  });

  it('finds annotation images that only undo steps still use', () => {
    addPagesTo(activeId(), [page('a')]);
    const image = { kind: 'image' as const, x: 0, y: 0, width: 1, height: 1, rotation: 0 };
    editor().updateEdits(['a'], (edits) => {
      edits.annotations.push({ ...image, id: '1', assetId: 'deleted' });
    });
    editor().updateEdits(['a'], (edits) => {
      edits.annotations = [{ ...image, id: '2', assetId: 'kept' }];
    });
    const session = sessionOf(activeId());
    expect(session && [...assetIdsOf(session)].sort()).toEqual(['deleted', 'kept']);
  });
});
