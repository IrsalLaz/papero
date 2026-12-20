import { create } from 'zustand';
import { createId } from '@/lib/id';
import {
  type DocumentSession,
  type EditRecipe,
  EMPTY_SESSION,
  sessionWithEdits,
  sessionWithPages,
  useDocumentStore,
} from './store';
import type { Page, PageId, SourceId } from './types';

export type DocumentId = string;

/**
 * The documents of this browser tab. The open one lives in the document store, where every tool
 * works on it; the others wait here with their own pages and undo history. Nothing is persisted.
 */
export interface DocumentEntry {
  id: DocumentId;
  createdAt: number;
  /** Outdated while the document is open in the editor: read it through `sessionOf`. */
  session: DocumentSession;
  /** Every file ever added, deleted pages included: undo can bring those back. */
  sourceIds: SourceId[];
  /** Batches of files still being read into this document. */
  importing: number;
}

interface LibraryStore {
  documents: DocumentEntry[];
  /** The document in the editor, or null while the list of documents is shown. */
  activeId: DocumentId | null;
}

function emptyEntry(): DocumentEntry {
  return {
    id: createId(),
    createdAt: Date.now(),
    session: EMPTY_SESSION,
    sourceIds: [],
    importing: 0,
  };
}

/** The app starts on the upload screen of a first, empty document. */
function startState(): LibraryStore {
  const first = emptyEntry();
  return { documents: [first], activeId: first.id };
}

export const useLibraryStore = create<LibraryStore>()(startState);

function change(id: DocumentId, patch: (entry: DocumentEntry) => Partial<DocumentEntry>): void {
  useLibraryStore.setState(({ documents }) => ({
    documents: documents.map((entry) => (entry.id === id ? { ...entry, ...patch(entry) } : entry)),
  }));
}

function find(id: DocumentId): DocumentEntry | undefined {
  return useLibraryStore.getState().documents.find((entry) => entry.id === id);
}

/** The current state of a document, open or not; undefined once it is deleted. */
export function sessionOf(id: DocumentId): DocumentSession | undefined {
  const entry = find(id);
  if (!entry || useLibraryStore.getState().activeId !== id) return entry?.session;
  const { doc, past, future, selectedPageId } = useDocumentStore.getState();
  return { doc, past, future, selectedPageId };
}

/** True for documents the list should not show: nothing in them and nothing on its way. */
export function isBlank(entry: DocumentEntry): boolean {
  return entry.importing === 0 && entry.session.doc.pages.length === 0;
}

/** Puts the open document back in the library. Returns it if it turned out to be blank. */
export function closeActiveDocument(): DocumentEntry | null {
  const id = useLibraryStore.getState().activeId;
  const session = id === null ? undefined : sessionOf(id);
  if (id === null || !session) return null;
  change(id, () => ({ session }));
  useLibraryStore.setState({ activeId: null });
  useDocumentStore.getState().reset();
  const entry = find(id);
  return entry && isBlank(entry) ? entry : null;
}

/** Opens a document in the editor. The open one must be closed first. */
export function activateDocument(id: DocumentId): void {
  const entry = find(id);
  if (!entry) return;
  useDocumentStore.getState().open(entry.session);
  useLibraryStore.setState({ activeId: id });
}

export function addDocument(): DocumentId {
  const entry = emptyEntry();
  useLibraryStore.setState(({ documents }) => ({ documents: [entry, ...documents] }));
  return entry.id;
}

/** Takes a closed document off the list; freeing what it holds is up to the caller. */
export function forgetDocument(id: DocumentId): void {
  useLibraryStore.setState(({ documents }) => ({
    documents: documents.filter((entry) => entry.id !== id),
  }));
}

export function trackImport(id: DocumentId, delta: 1 | -1): void {
  change(id, (entry) => ({ importing: entry.importing + delta }));
}

/**
 * Adds pages to a document whether or not it is the open one: reading a Word file takes seconds,
 * and the user may have moved on to another document. False when it no longer exists.
 */
export function addPagesTo(id: DocumentId, pages: Page[]): boolean {
  if (!find(id)) return false;
  change(id, (entry) => ({
    sourceIds: [...new Set([...entry.sourceIds, ...pages.map((page) => page.source.sourceId)])],
  }));
  if (useLibraryStore.getState().activeId === id) useDocumentStore.getState().addPages(pages);
  else change(id, (entry) => ({ session: sessionWithPages(entry.session, pages) }));
  return true;
}

/** Edits pages of a document whether or not it is the open one, as one undo step. */
export function updateEditsIn(id: DocumentId, ids: readonly PageId[], recipe: EditRecipe): void {
  if (useLibraryStore.getState().activeId === id) {
    useDocumentStore.getState().updateEdits(ids, recipe);
  } else {
    change(id, (entry) => ({ session: sessionWithEdits(entry.session, ids, recipe) }));
  }
}

/** Every annotation image a document uses, undo and redo steps included. */
export function assetIdsOf(session: DocumentSession): Set<string> {
  const found = new Set<string>();
  const visit = (value: unknown) => {
    if (typeof value !== 'object' || value === null) return;
    if ('assetId' in value && typeof value.assetId === 'string') found.add(value.assetId);
    for (const child of Object.values(value)) visit(child);
  };
  visit([session.doc, session.past, session.future]);
  return found;
}

/** For tests: back to one blank, open document. */
export function resetLibrary(): void {
  useDocumentStore.getState().reset();
  useLibraryStore.setState(startState());
}
