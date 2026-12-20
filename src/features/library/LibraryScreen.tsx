import { LoaderCircle, Plus, Trash2 } from 'lucide-react';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { AppMark } from '@/components/AppMark';
import { LanguageToggle } from '@/components/LanguageToggle';
import { Button } from '@/components/ui/Button';
import { type DocumentEntry, useLibraryStore } from '@/core/document/library';
import { getSource, sourceBytes } from '@/core/document/sources';
import { editedSize } from '@/core/geometry/quad';
import { viewOf } from '@/core/pipeline/render-view';
import { fitPage } from '@/features/editor/fit-page';
import { PageCanvas } from '@/features/editor/PageCanvas';
import { useImportStatus } from '@/features/upload/import-into-document';
import { useInView } from '@/hooks/use-in-view';
import { currentLanguage } from '@/i18n';
import { formatBytes } from '@/lib/format-bytes';
import { DeleteDocumentDialog } from './DeleteDocumentDialog';
import { deleteDocument, newDocument, openDocument } from './document-commands';

const THUMBNAIL = { width: 72, height: 88 };

/** The documents opened in this tab, to switch between or start another (PRD F21). */
export function LibraryScreen() {
  const { t } = useTranslation();
  const documents = useLibraryStore((state) => state.documents);
  const [toDelete, setToDelete] = useState<{ id: string; name: string } | null>(null);

  return (
    <div className="flex min-h-dvh flex-col">
      <header className="flex items-center justify-between px-4 py-3 sm:px-6">
        <AppMark />
        <LanguageToggle />
      </header>

      <main className="mx-auto w-full max-w-2xl flex-1 px-4 pt-4 pb-16 sm:px-6">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h1 className="font-semibold text-2xl tracking-tight">
            {t('library.title', { count: documents.length })}
          </h1>
          <Button variant="primary" onClick={newDocument}>
            <Plus aria-hidden />
            {t('library.new')}
          </Button>
        </div>
        <p className="mt-2 text-muted-foreground text-sm">{t('library.sessionOnly')}</p>

        <ul className="mt-5 space-y-2">
          {documents.map((entry) => (
            <DocumentRow
              key={entry.id}
              entry={entry}
              onDelete={(name) => setToDelete({ id: entry.id, name })}
            />
          ))}
        </ul>
      </main>

      <DeleteDocumentDialog
        name={toDelete?.name ?? null}
        onCancel={() => setToDelete(null)}
        onConfirm={() => {
          if (toDelete) deleteDocument(toDelete.id);
          setToDelete(null);
        }}
      />
    </div>
  );
}

function DocumentRow({
  entry,
  onDelete,
}: {
  entry: DocumentEntry;
  onDelete: (name: string) => void;
}) {
  const { t } = useTranslation();
  const [ref, inView] = useInView<HTMLLIElement>();
  const converting = useImportStatus((state) =>
    state.converting?.documentId === entry.id ? state.converting : null,
  );
  const { pages } = entry.session.doc;
  const cover = pages[0];
  const fitted = cover && fitPage(editedSize(cover.source, cover.edits), THUMBNAIL);
  const name =
    (cover && getSource(cover.source.sourceId)?.name) ??
    converting?.fileName ??
    t('library.untitled');

  const locale = currentLanguage();
  const bytes = [...new Set(pages.map((page) => page.source.sourceId))]
    .flatMap((id) => getSource(id) ?? [])
    .reduce((total, source) => total + sourceBytes(source), 0);
  const details = [
    t('editor.pageCount', { count: pages.length }),
    formatBytes(bytes, locale),
    new Intl.DateTimeFormat(locale, { hour: '2-digit', minute: '2-digit' }).format(entry.createdAt),
  ].join(' · ');

  return (
    <li
      ref={ref}
      className="flex items-center gap-1 rounded-xl border border-border bg-surface pr-2 transition-colors hover:border-accent/50"
    >
      <button
        type="button"
        onClick={() => openDocument(entry.id)}
        className="flex min-w-0 flex-1 items-center gap-4 rounded-xl p-3 text-left"
      >
        <span className="grid shrink-0 place-items-center" style={THUMBNAIL} aria-hidden>
          {cover && fitted && (
            <PageCanvas
              source={cover.source}
              view={viewOf(cover.edits)}
              width={fitted.width}
              height={fitted.height}
              enabled={inView}
              label=""
              className="rounded-sm ring-1 ring-border"
            />
          )}
        </span>
        <span className="min-w-0">
          <span className="block truncate font-medium">{name}</span>
          {pages.length > 0 && (
            <span className="mt-0.5 block text-muted-foreground text-sm">{details}</span>
          )}
          {entry.importing > 0 && (
            <span className="mt-0.5 flex items-center gap-2 text-muted-foreground text-sm">
              <LoaderCircle aria-hidden className="size-4 shrink-0 animate-spin text-accent" />
              {converting ? t('import.converting', converting) : t('upload.importing')}
            </span>
          )}
        </span>
      </button>
      <Button
        variant="danger"
        size="icon"
        onClick={() => onDelete(name)}
        aria-label={t('library.delete', { name })}
        title={t('library.deleteShort')}
      >
        <Trash2 aria-hidden />
      </Button>
    </li>
  );
}
