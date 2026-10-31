import { create } from 'zustand';
import { showToast, type ToastTone } from '@/components/ui/toast-store';
import { useDocumentStore } from '@/core/document/store';
import { i18n } from '@/i18n';
import { autoStraightenPhotos } from './auto-straighten';
import { type ImportIssue, importFiles } from './import-files';
import { usePasswordPrompt } from './password-prompt';

interface ImportStatus {
  /** Number of batches queued or running; the UI shows a busy state while it is above zero. */
  pending: number;
  /** The Word file being converted and its last finished page. */
  converting: { fileName: string; page: number } | null;
}

export const useImportStatus = create<ImportStatus>()(() => ({ pending: 0, converting: null }));

let queue: Promise<void> = Promise.resolve();

/** Imports files into the open document. Batches run one after another, in the order received. */
export function importIntoDocument(files: readonly File[]): Promise<void> {
  if (files.length === 0) return queue;
  useImportStatus.setState((state) => ({ pending: state.pending + 1 }));
  queue = queue
    .then(() => runImport(files))
    .catch((error: unknown) => {
      console.error('Import failed', error);
      showToast('error', i18n.t('import.failed'));
    })
    .finally(() => useImportStatus.setState((state) => ({ pending: state.pending - 1 })));
  return queue;
}

async function runImport(files: readonly File[]): Promise<void> {
  const { pages, issues } = await importFiles(files, {
    existingPageCount: useDocumentStore.getState().doc.pages.length,
    requestPassword: (fileName, reason) => usePasswordPrompt.getState().ask(fileName, reason),
    onConvertProgress: (fileName, page) =>
      useImportStatus.setState({ converting: { fileName, page } }),
  }).finally(() => useImportStatus.setState({ converting: null }));
  useDocumentStore.getState().addPages(pages);
  for (const issue of issues) showToast(toneOf(issue), describeIssue(issue));
  await autoStraightenPhotos(pages);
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
