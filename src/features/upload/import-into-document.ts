import { create } from 'zustand';
import { showToast, type ToastTone } from '@/components/ui/toast-store';
import {
  activateDocument,
  addDocument,
  addPagesTo,
  type DocumentId,
  isBlank,
  sessionOf,
  trackImport,
  useLibraryStore,
} from '@/core/document/library';
import { releaseSources } from '@/core/document/sources';
import { discard } from '@/features/library/document-commands';
import { i18n } from '@/i18n';
import { autoStraightenPhotos } from './auto-straighten';
import { type ImportIssue, importFiles } from './import-files';
import { usePasswordPrompt } from './password-prompt';

interface ImportStatus {
  /** The Word file being converted, the document it goes into and its last finished page. */
  converting: { documentId: DocumentId; fileName: string; page: number } | null;
}

export const useImportStatus = create<ImportStatus>()(() => ({ converting: null }));

let queue: Promise<void> = Promise.resolve();

/**
 * Imports files into the document that is open right now, even if the user opens another one
 * before they are ready; with none open they start a new one. Batches run one after another, in
 * the order received.
 */
export function importIntoDocument(files: readonly File[]): Promise<void> {
  if (files.length === 0) return queue;
  const documentId = useLibraryStore.getState().activeId ?? startDocument();
  trackImport(documentId, 1);
  queue = queue
    .then(() => runImport(files, documentId))
    .catch((error: unknown) => {
      console.error('Import failed', error);
      showToast('error', i18n.t('import.failed'));
    })
    .finally(() => {
      trackImport(documentId, -1);
      discardIfAbandoned(documentId);
    });
  return queue;
}

function startDocument(): DocumentId {
  const id = addDocument();
  activateDocument(id);
  return id;
}

/** A document the user left while its files were loading, none of which could be opened. */
function discardIfAbandoned(id: DocumentId): void {
  const { documents, activeId } = useLibraryStore.getState();
  const entry = documents.find((document) => document.id === id);
  if (!entry || activeId === id || !isBlank(entry)) return;
  // With nothing else to list, go back to the upload screen instead.
  if (documents.length === 1) activateDocument(id);
  else discard(entry);
}

async function runImport(files: readonly File[], documentId: DocumentId): Promise<void> {
  const { pages, issues } = await importFiles(files, {
    existingPageCount: sessionOf(documentId)?.doc.pages.length ?? 0,
    requestPassword: (fileName, reason) => usePasswordPrompt.getState().ask(fileName, reason),
    onConvertProgress: (fileName, page) =>
      useImportStatus.setState({ converting: { documentId, fileName, page } }),
  }).finally(() => useImportStatus.setState({ converting: null }));
  if (!addPagesTo(documentId, pages)) {
    // The document was deleted in the meantime.
    await releaseSources(new Set(pages.map((page) => page.source.sourceId)));
    return;
  }
  for (const issue of issues) showToast(toneOf(issue), describeIssue(issue));
  await autoStraightenPhotos(pages, documentId);
}

function toneOf(issue: ImportIssue): ToastTone {
  switch (issue.kind) {
    case 'unreadable':
    case 'unsupported':
      return 'error';
    case 'large-file':
    case 'large-document':
    case 'heic-unsupported':
      return 'warning';
    default:
      return 'info';
  }
}

function describeIssue(issue: ImportIssue): string {
  switch (issue.kind) {
    case 'unsupported':
      return i18n.t('import.unsupported', { fileName: issue.fileName });
    case 'docx-converted':
      return i18n.t('import.docxConverted', { fileName: issue.fileName });
    case 'heic-unsupported':
      return i18n.t('import.heicUnsupported', { fileName: issue.fileName });
    case 'large-file':
      return i18n.t('import.largeFile', { fileName: issue.fileName });
    case 'unreadable':
      return i18n.t('import.unreadable', { fileName: issue.fileName });
    case 'password-cancelled':
      return i18n.t('import.passwordCancelled', { fileName: issue.fileName });
    case 'large-document':
      return i18n.t('import.largeDocument', { count: issue.pageCount });
  }
}
