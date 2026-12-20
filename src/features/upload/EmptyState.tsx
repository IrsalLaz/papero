import { ArrowLeft, FileUp, LoaderCircle } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { AppMark } from '@/components/AppMark';
import { LanguageToggle } from '@/components/LanguageToggle';
import { Button } from '@/components/ui/Button';
import { useLibraryStore } from '@/core/document/library';
import { showLibrary } from '@/features/library/document-commands';
import { AddFilesButton } from './AddFilesButton';
import { useImportStatus } from './import-into-document';
import { PrivacyNote } from './PrivacyNote';

export function EmptyState() {
  const { t } = useTranslation();
  const activeId = useLibraryStore((state) => state.activeId);
  const importing = useLibraryStore((state) =>
    state.documents.some((entry) => entry.id === state.activeId && entry.importing > 0),
  );
  const hasOthers = useLibraryStore((state) => state.documents.length > 1);
  const converting = useImportStatus((state) =>
    state.converting?.documentId === activeId ? state.converting : null,
  );

  return (
    <div className="flex min-h-dvh flex-col">
      <header className="flex items-center justify-between px-4 py-3 sm:px-6">
        {hasOthers ? (
          <Button variant="ghost" onClick={showLibrary}>
            <ArrowLeft aria-hidden />
            {t('library.open')}
          </Button>
        ) : (
          <AppMark />
        )}
        <LanguageToggle />
      </header>

      <main className="flex flex-1 items-center justify-center px-4 pb-16">
        <div className="w-full max-w-lg text-center">
          <h1 className="text-balance font-semibold text-4xl tracking-tight sm:text-5xl">
            {t('upload.title')}
          </h1>
          <p className="mt-3 text-pretty text-muted-foreground">{t('upload.subtitle')}</p>

          <div className="mt-8 rounded-2xl border-2 border-border border-dashed bg-surface px-6 py-10">
            <span className="mx-auto grid size-12 place-items-center rounded-full bg-accent-soft text-accent">
              <FileUp aria-hidden className="size-6" />
            </span>
            <AddFilesButton variant="primary" size="lg" className="mt-5" disabled={importing}>
              {importing && <LoaderCircle aria-hidden className="animate-spin" />}
              {converting
                ? t('import.converting', converting)
                : importing
                  ? t('upload.importing')
                  : t('upload.choose')}
            </AddFilesButton>
            <p className="mt-3 text-muted-foreground text-sm">{t('upload.dropHint')}</p>
            <p className="mt-6 text-muted-foreground text-xs">{t('upload.formats')}</p>
          </div>

          <PrivacyNote className="mt-6" />
        </div>
      </main>
    </div>
  );
}
