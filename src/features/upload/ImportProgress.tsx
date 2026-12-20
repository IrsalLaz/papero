import { LoaderCircle } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { useLibraryStore } from '@/core/document/library';
import { useImportStatus } from './import-into-document';

/** Tells the user which Word file is being converted, since that can take several seconds. */
export function ImportProgress() {
  const { t } = useTranslation();
  const activeId = useLibraryStore((state) => state.activeId);
  const converting = useImportStatus((state) =>
    state.converting?.documentId === activeId ? state.converting : null,
  );

  return (
    <div
      role="status"
      className="pointer-events-none fixed inset-x-0 top-16 z-30 flex justify-center px-4"
    >
      {converting && (
        <p className="flex items-center gap-2 rounded-full border border-border bg-surface px-4 py-2 text-sm shadow-md">
          <LoaderCircle aria-hidden className="size-4 animate-spin text-accent" />
          {t('import.converting', converting)}
        </p>
      )}
    </div>
  );
}
