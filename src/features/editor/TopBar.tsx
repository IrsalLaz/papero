import { ArrowLeft, Download, FilePlus2, Plus, Redo2, Undo2 } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { LanguageToggle } from '@/components/LanguageToggle';
import { Button } from '@/components/ui/Button';
import { getSource } from '@/core/document/sources';
import { useDocumentStore } from '@/core/document/store';
import { openExportDialog } from '@/features/export/export-dialog-store';
import { newDocument, showLibrary } from '@/features/library/document-commands';
import { AddFilesButton } from '@/features/upload/AddFilesButton';

export function TopBar() {
  const { t } = useTranslation();
  const pages = useDocumentStore((state) => state.doc.pages);
  const canUndo = useDocumentStore((state) => state.past.length > 0);
  const canRedo = useDocumentStore((state) => state.future.length > 0);
  const undo = useDocumentStore((state) => state.undo);
  const redo = useDocumentStore((state) => state.redo);

  const firstSource = pages[0] ? getSource(pages[0].source.sourceId) : undefined;

  return (
    <header className="flex h-14 shrink-0 items-center gap-1 border-border border-b bg-surface px-2 sm:gap-2 sm:px-4">
      <Button
        variant="ghost"
        onClick={showLibrary}
        aria-label={t('library.open')}
        title={t('library.open')}
        className="max-lg:px-2.5 pointer-coarse:max-lg:w-11"
      >
        <ArrowLeft aria-hidden />
        <span className="hidden lg:inline">{t('library.open')}</span>
      </Button>
      <div className="min-w-0 flex-1 px-1">
        <p className="truncate font-medium text-sm">{firstSource?.name ?? t('app.name')}</p>
        <p className="text-muted-foreground text-xs">
          {t('editor.pageCount', { count: pages.length })}
        </p>
      </div>

      <Button
        variant="ghost"
        onClick={undo}
        disabled={!canUndo}
        aria-label={t('editor.undo')}
        title={`${t('editor.undo')} (Ctrl+Z)`}
      >
        <Undo2 aria-hidden />
        <span className="hidden lg:inline">{t('editor.undo')}</span>
      </Button>
      <Button
        variant="ghost"
        onClick={redo}
        disabled={!canRedo}
        aria-label={t('editor.redo')}
        title={`${t('editor.redo')} (Ctrl+Shift+Z)`}
      >
        <Redo2 aria-hidden />
        <span className="hidden lg:inline">{t('editor.redo')}</span>
      </Button>

      {/* Phones reach this through the list of documents; the bar has no room for it there. */}
      <Button
        variant="ghost"
        onClick={newDocument}
        aria-label={t('library.new')}
        title={t('library.new')}
        className="max-md:hidden"
      >
        <Plus aria-hidden />
        <span className="hidden lg:inline">{t('library.new')}</span>
      </Button>
      <AddFilesButton aria-label={t('upload.addMore')} title={t('upload.addMore')}>
        <FilePlus2 aria-hidden />
        <span className="hidden sm:inline">{t('upload.addMore')}</span>
      </AddFilesButton>
      <span className="max-sm:hidden">
        <LanguageToggle />
      </span>

      <Button variant="primary" onClick={openExportDialog} title={`${t('export.button')} (Ctrl+S)`}>
        <Download aria-hidden />
        {t('export.button')}
      </Button>
    </header>
  );
}
