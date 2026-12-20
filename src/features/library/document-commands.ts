import { useToastStore } from '@/components/ui/toast-store';
import { releaseAssets } from '@/core/document/assets';
import {
  activateDocument,
  addDocument,
  assetIdsOf,
  closeActiveDocument,
  type DocumentEntry,
  type DocumentId,
  forgetDocument,
  useLibraryStore,
} from '@/core/document/library';
import { releaseSources } from '@/core/document/sources';
import { forgetRenders } from '@/core/render/page-renderer';
import { selectAnnotation } from '@/features/annotate/annotate-store';
import { setOriginal } from '@/features/editor/compare-store';
import { setZoom } from '@/features/editor/zoom-store';
import { closeTool } from '@/features/tools/tool-store';

/** Moving between documents, shared by the top bar, the start screen and the document list. */

/** Goes to the list of documents. */
export function showLibrary(): void {
  leaveDocument();
  // Nothing to list (say, the last page was just deleted): start over instead.
  if (useLibraryStore.getState().documents.length === 0) startDocument();
}

/** Opens the upload screen for a new document, keeping every other one as it is. */
export function newDocument(): void {
  leaveDocument();
  startDocument();
}

export function openDocument(id: DocumentId): void {
  leaveDocument();
  activateDocument(id);
}

/** Deletes a document and frees its files. There is no undo for this, so ask first. */
export function deleteDocument(id: DocumentId): void {
  if (useLibraryStore.getState().activeId === id) leaveDocument();
  const entry = useLibraryStore.getState().documents.find((document) => document.id === id);
  if (entry) discard(entry);
  if (useLibraryStore.getState().documents.length === 0) startDocument();
}

function startDocument(): void {
  activateDocument(addDocument());
}

function leaveDocument(): void {
  // Tools, the view and "undo" notifications all act on the open document.
  closeTool();
  selectAnnotation(null);
  setOriginal(false);
  setZoom(1);
  useToastStore.setState(({ toasts }) => ({ toasts: toasts.filter((toast) => !toast.action) }));

  const blank = closeActiveDocument();
  if (blank) discard(blank);
}

/** Forgets a closed document and frees the memory behind it. */
export function discard(entry: DocumentEntry): void {
  forgetDocument(entry.id);
  forgetRenders(entry.sourceIds);
  releaseAssets(assetIdsOf(entry.session));
  releaseSources(entry.sourceIds).catch((error: unknown) => {
    console.warn('Closing a document failed', error);
  });
}
