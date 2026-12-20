import { applyPatches, type Draft, enablePatches, type Patch, produceWithPatches } from 'immer';
import { create } from 'zustand';
import { createId } from '@/lib/id';
import type { DocumentState, Page, PageEdits, PageId } from './types';

enablePatches();

/** PRD F17 asks for at least 50 undo steps. */
export const HISTORY_LIMIT = 100;

interface HistoryEntry {
  patches: Patch[];
  inversePatches: Patch[];
}

interface CommitOptions {
  /** Page to select after the edit. Defaults to keeping the current selection. */
  select?: PageId;
  /** Where to move the selection if the selected page no longer exists. */
  fallbackIndex?: number;
  /**
   * Edits with the same key made in quick succession (a slider drag, typing) become one undo
   * step instead of dozens.
   */
  coalesce?: string;
}

/** Edits further apart than this start a new undo step even with the same coalesce key. */
const COALESCE_WINDOW_MS = 1000;

export interface EditOptions {
  coalesce?: string;
}

/** Everything that belongs to one document: its pages, its undo history and its selected page. */
export interface DocumentSession {
  doc: DocumentState;
  past: HistoryEntry[];
  future: HistoryEntry[];
  /** Kept outside history: selecting a page is not an edit. */
  selectedPageId: PageId | null;
}

export type EditRecipe = (edits: Draft<PageEdits>, page: Page) => void;

/** The document open in the editor. Documents that are not open wait in the library store. */
export interface DocumentStore extends DocumentSession {
  addPages: (pages: Page[], index?: number) => void;
  removePages: (ids: PageId[]) => void;
  movePage: (id: PageId, toIndex: number) => void;
  duplicatePage: (id: PageId) => void;
  selectPage: (id: PageId) => void;
  /** Changes the edits of the given pages in one undo step. */
  updateEdits: (ids: readonly PageId[], recipe: EditRecipe, options?: EditOptions) => void;
  undo: () => void;
  redo: () => void;
  /** Puts another document in the editor, history included. */
  open: (session: DocumentSession) => void;
  reset: () => void;
}

export const EMPTY_SESSION: DocumentSession = {
  doc: { pages: [] },
  past: [],
  future: [],
  selectedPageId: null,
};

function validSelection(
  doc: DocumentState,
  selected: PageId | null,
  fallbackIndex = 0,
): PageId | null {
  if (selected && doc.pages.some((page) => page.id === selected)) return selected;
  if (doc.pages.length === 0) return null;
  const index = Math.min(Math.max(fallbackIndex, 0), doc.pages.length - 1);
  return doc.pages[index]?.id ?? null;
}

/** First page present after an undo/redo that was not there before, so the user sees it return. */
function reappearedPage(before: DocumentState, after: DocumentState): PageId | null {
  const known = new Set(before.pages.map((page) => page.id));
  return after.pages.find((page) => !known.has(page.id))?.id ?? null;
}

/** Applies an edit as one undo step; the same session comes back when nothing changed. */
function commitTo(
  session: DocumentSession,
  recipe: (draft: Draft<DocumentState>) => void,
  options: CommitOptions = {},
  mergeWithPrevious = false,
): DocumentSession {
  const { doc, past, selectedPageId } = session;
  const [next, patches, inversePatches] = produceWithPatches(doc, recipe);
  if (patches.length === 0) return session;

  const previous = mergeWithPrevious ? past.at(-1) : undefined;
  const entry = previous
    ? {
        patches: [...previous.patches, ...patches],
        inversePatches: [...inversePatches, ...previous.inversePatches],
      }
    : { patches, inversePatches };
  return {
    doc: next,
    past: [...(previous ? past.slice(0, -1) : past), entry].slice(-HISTORY_LIMIT),
    future: [],
    selectedPageId: validSelection(next, options.select ?? selectedPageId, options.fallbackIndex),
  };
}

/** Adds pages to a document that is not open in the editor. */
export function sessionWithPages(session: DocumentSession, pages: Page[]): DocumentSession {
  if (pages.length === 0) return session;
  return commitTo(session, (draft) => void draft.pages.push(...pages), { select: pages[0]?.id });
}

/** Edits pages of a document that is not open in the editor. */
export function sessionWithEdits(
  session: DocumentSession,
  ids: readonly PageId[],
  recipe: EditRecipe,
): DocumentSession {
  return commitTo(session, editPages(ids, recipe));
}

function editPages(ids: readonly PageId[], recipe: EditRecipe) {
  const targets = new Set(ids);
  return (draft: Draft<DocumentState>) => {
    for (const page of draft.pages) {
      if (targets.has(page.id)) recipe(page.edits, page as Page);
    }
  };
}

export const useDocumentStore = create<DocumentStore>()((set, get) => {
  let lastCoalesce: { key: string; at: number } | null = null;

  function commit(recipe: (draft: Draft<DocumentState>) => void, options: CommitOptions = {}) {
    const now = Date.now();
    const merge =
      options.coalesce !== undefined &&
      lastCoalesce?.key === options.coalesce &&
      now - lastCoalesce.at < COALESCE_WINDOW_MS;
    const { doc, past, future, selectedPageId } = get();
    const before: DocumentSession = { doc, past, future, selectedPageId };
    const after = commitTo(before, recipe, options, merge);
    if (after === before) return;
    lastCoalesce = options.coalesce === undefined ? null : { key: options.coalesce, at: now };
    set(after);
  }

  return {
    ...EMPTY_SESSION,

    addPages(pages, index) {
      if (pages.length === 0) return;
      commit(
        (draft) => {
          draft.pages.splice(index ?? draft.pages.length, 0, ...pages);
        },
        { select: pages[0]?.id },
      );
    },

    removePages(ids) {
      const removed = new Set(ids);
      const firstIndex = get().doc.pages.findIndex((page) => removed.has(page.id));
      if (firstIndex === -1) return;
      commit(
        (draft) => {
          draft.pages = draft.pages.filter((page) => !removed.has(page.id));
        },
        // The page that slides into the removed slot takes the selection.
        { fallbackIndex: firstIndex },
      );
    },

    movePage(id, toIndex) {
      commit((draft) => {
        const from = draft.pages.findIndex((page) => page.id === id);
        const to = Math.min(Math.max(toIndex, 0), draft.pages.length - 1);
        if (from === -1 || from === to) return;
        const [page] = draft.pages.splice(from, 1);
        if (page) draft.pages.splice(to, 0, page);
      });
    },

    duplicatePage(id) {
      const pages = get().doc.pages;
      const index = pages.findIndex((page) => page.id === id);
      const original = pages[index];
      if (!original) return;
      const copy: Page = { ...original, id: createId() };
      commit(
        (draft) => {
          draft.pages.splice(index + 1, 0, copy);
        },
        { select: copy.id },
      );
    },

    updateEdits(ids, recipe, options) {
      commit(editPages(ids, recipe), { coalesce: options?.coalesce });
    },

    selectPage(id) {
      if (get().doc.pages.some((page) => page.id === id)) set({ selectedPageId: id });
    },

    undo() {
      lastCoalesce = null;
      const { doc, past, future, selectedPageId } = get();
      const entry = past.at(-1);
      if (!entry) return;
      const next = applyPatches(doc, entry.inversePatches);
      set({
        doc: next,
        past: past.slice(0, -1),
        future: [...future, entry],
        selectedPageId: reappearedPage(doc, next) ?? validSelection(next, selectedPageId),
      });
    },

    redo() {
      lastCoalesce = null;
      const { doc, past, future, selectedPageId } = get();
      const entry = future.at(-1);
      if (!entry) return;
      const next = applyPatches(doc, entry.patches);
      set({
        doc: next,
        past: [...past, entry],
        future: future.slice(0, -1),
        selectedPageId: reappearedPage(doc, next) ?? validSelection(next, selectedPageId),
      });
    },

    open(session) {
      // A slider drag in one document must not merge into the history of the next.
      lastCoalesce = null;
      set(session);
    },

    reset() {
      get().open(EMPTY_SESSION);
    },
  };
});
