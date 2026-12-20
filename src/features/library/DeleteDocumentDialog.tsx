import { useEffect, useRef } from 'react';
import { useTranslation } from 'react-i18next';
import { Button } from '@/components/ui/Button';

interface DeleteDocumentDialogProps {
  /** The document to ask about; null keeps the dialog closed. */
  name: string | null;
  onCancel: () => void;
  onConfirm: () => void;
}

/** Deleting a document frees its files, so unlike deleting a page it cannot be undone. */
export function DeleteDocumentDialog({ name, onCancel, onConfirm }: DeleteDocumentDialogProps) {
  const { t } = useTranslation();
  const dialogRef = useRef<HTMLDialogElement>(null);

  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;
    if (name !== null && !dialog.open) dialog.showModal();
    else if (name === null && dialog.open) dialog.close();
  }, [name]);

  return (
    <dialog
      ref={dialogRef}
      aria-labelledby="delete-document-title"
      onCancel={(event) => {
        event.preventDefault();
        onCancel();
      }}
      className="m-auto w-[min(26rem,calc(100%-2rem))] rounded-2xl border border-border bg-surface p-6 text-foreground shadow-xl backdrop:bg-black/40"
    >
      {name !== null && (
        <>
          <h2 id="delete-document-title" className="font-semibold text-lg">
            {t('library.confirmTitle')}
          </h2>
          <p className="mt-2 break-words text-muted-foreground text-sm">
            {t('library.confirmText', { name })}
          </p>
          <div className="mt-6 flex justify-end gap-2">
            {/* First in the dialog, so Enter right after opening does not delete anything. */}
            <Button onClick={onCancel}>{t('common.cancel')}</Button>
            <Button variant="danger" className="border border-danger/40" onClick={onConfirm}>
              <span>{t('library.deleteShort')}</span>
            </Button>
          </div>
        </>
      )}
    </dialog>
  );
}
