import { create } from 'zustand';
import { DEFAULT_EDITS, hasPixelEdits } from '@/core/document/edits';
import { useDocumentStore } from '@/core/document/store';
import type { PageEdits } from '@/core/document/types';
import type { ToolId } from '@/features/tools/tool-store';

/** A way of looking at the page, never part of the document: not undoable, not exported. */
interface CompareStore {
  /** Shows the page as it was uploaded, before any edit (automatic ones included). */
  original: boolean;
}

export const useCompareStore = create<CompareStore>()(() => ({ original: false }));

export const ORIGINAL_EDITS: PageEdits = DEFAULT_EDITS;

/** Tools that draw on top of the edited page, or show it on paper, have no "before" to show. */
export function canCompareWith(tool: ToolId | null): boolean {
  return tool === null || tool === 'rotate' || tool === 'filter' || tool === 'scan';
}

/** True when the edited page looks any different from the uploaded one. */
export function hasVisibleEdits(edits: PageEdits): boolean {
  return edits.rotation !== 0 || edits.annotations.length > 0 || hasPixelEdits(edits);
}

export function setOriginal(original: boolean): void {
  useCompareStore.setState({ original });
}

// An edit made while looking at the original would be invisible, so any change shows the result.
useDocumentStore.subscribe((state, previous) => {
  if (state.doc !== previous.doc && useCompareStore.getState().original) setOriginal(false);
});
