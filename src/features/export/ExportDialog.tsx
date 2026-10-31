import { CircleAlert, Download, LoaderCircle, X } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Button } from '@/components/ui/Button';
import { SegmentedControl } from '@/components/ui/SegmentedControl';
import { showToast } from '@/components/ui/toast-store';
import { getSource } from '@/core/document/sources';
import { useDocumentStore } from '@/core/document/store';
import { baseFileName } from '@/core/export/file-names';
import type { PaperSize } from '@/core/export/layout';
import {
  type ExportSettings,
  loadExportSettings,
  QUALITY_PRESETS,
  saveExportSettings,
} from '@/core/export/settings';
import { downloadBlob } from '@/lib/download';
import { formatBytes } from '@/lib/format-bytes';
import { closeExportDialog, useExportDialog } from './export-dialog-store';
import { type ExportBuild, useExportBuild } from './use-export-build';

const IMAGE_EXTENSIONS = { jpeg: 'jpg', png: 'png' } as const;

export function ExportDialog() {
  const { t } = useTranslation();
  const open = useExportDialog((state) => state.open);
  const pages = useDocumentStore((state) => state.doc.pages);
  const dialogRef = useRef<HTMLDialogElement>(null);
  const [settings, setSettings] = useState(loadExportSettings);
  const [fileName, setFileName] = useState('');

  const baseName = baseFileName(fileName, t('export.defaultName'));
  const build = useExportBuild(open, settings, baseName);

  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;
    if (open && !dialog.open) {
      const first = pages[0] && getSource(pages[0].source.sourceId);
      setFileName(baseFileName(first?.name, t('export.defaultName')));
      dialog.showModal();
    } else if (!open && dialog.open) {
      dialog.close();
    }
  }, [open, pages, t]);

  function update(patch: Partial<ExportSettings>) {
    setSettings((previous) => {
      const next = { ...previous, ...patch };
      saveExportSettings(next);
      return next;
    });
  }

  function download() {
    if (build.status !== 'ready') return;
    downloadBlob(build.file.blob, build.file.name);
    closeExportDialog();
    showToast('info', t('export.downloaded', { fileName: build.file.name }));
  }

  const extension =
    settings.format === 'pdf'
      ? 'pdf'
      : pages.length > 1
        ? 'zip'
        : IMAGE_EXTENSIONS[settings.imageFormat];
  const decryptedOnExport =
    settings.format === 'pdf' &&
    pages.some((page) => {
      const source = getSource(page.source.sourceId);
      return source?.kind === 'pdf' && source.password !== undefined;
    });

  return (
    <dialog
      ref={dialogRef}
      aria-labelledby="export-title"
      onCancel={(event) => {
        event.preventDefault();
        closeExportDialog();
      }}
      className="m-auto max-h-[calc(100dvh-2rem)] w-[min(30rem,calc(100%-2rem))] overflow-y-auto rounded-2xl border border-border bg-surface p-0 text-foreground shadow-xl backdrop:bg-black/40"
    >
      {open && (
        <form
          onSubmit={(event) => {
            event.preventDefault();
            download();
          }}
        >
          <header className="flex items-center justify-between gap-3 px-5 pt-4">
            <h2 id="export-title" className="font-semibold text-lg">
              {t('export.title')}
            </h2>
            <Button
              variant="ghost"
              size="icon"
              onClick={closeExportDialog}
              aria-label={t('common.close')}
            >
              <X aria-hidden />
            </Button>
          </header>

          <div className="space-y-5 px-5 py-4">
            <SegmentedControl
              name="export-format"
              legend={t('export.format')}
              value={settings.format}
              options={[
                { value: 'pdf', label: 'PDF' },
                { value: 'images', label: t('export.formatImages') },
              ]}
              onChange={(format) => update({ format })}
            />

            {settings.format === 'pdf' ? (
              <>
                <div>
                  <label htmlFor="export-paper" className="mb-1.5 block font-medium text-sm">
                    {t('export.paper')}
                  </label>
                  <select
                    id="export-paper"
                    value={settings.paper}
                    onChange={(event) => update({ paper: event.currentTarget.value as PaperSize })}
                    className="h-10 w-full rounded-lg border border-border bg-background px-3 text-sm pointer-coarse:h-11"
                  >
                    <option value="a4">{t('export.paperA4')}</option>
                    <option value="f4">{t('export.paperF4')}</option>
                    <option value="letter">{t('export.paperLetter')}</option>
                    <option value="original">{t('export.paperOriginal')}</option>
                  </select>
                  {settings.paper === 'original' && (
                    <p className="mt-1.5 text-muted-foreground text-xs">
                      {t('export.paperOriginalHint')}
                    </p>
                  )}
                </div>
                {settings.paper !== 'original' && (
                  <SegmentedControl
                    name="export-orientation"
                    legend={t('export.orientation')}
                    value={settings.orientation}
                    options={[
                      { value: 'auto', label: t('export.orientationAuto') },
                      { value: 'portrait', label: t('export.orientationPortrait') },
                      { value: 'landscape', label: t('export.orientationLandscape') },
                    ]}
                    onChange={(orientation) => update({ orientation })}
                  />
                )}
              </>
            ) : (
              <div>
                <SegmentedControl
                  name="export-image-format"
                  legend={t('export.imageFormat')}
                  value={settings.imageFormat}
                  options={[
                    { value: 'jpeg', label: 'JPG' },
                    { value: 'png', label: 'PNG' },
                  ]}
                  onChange={(imageFormat) => update({ imageFormat })}
                />
                {pages.length > 1 && (
                  <p className="mt-1.5 text-muted-foreground text-xs">{t('export.zipHint')}</p>
                )}
              </div>
            )}

            <SegmentedControl
              name="export-quality"
              legend={t('export.qualityLabel')}
              value={settings.quality}
              options={(['small', 'standard', 'high'] as const).map((quality) => ({
                value: quality,
                label: t(`export.qualities.${quality}`),
                hint: `${QUALITY_PRESETS[quality].dpi} DPI`,
              }))}
              onChange={(quality) => update({ quality })}
            />

            <div>
              <label htmlFor="export-name" className="mb-1.5 block font-medium text-sm">
                {t('export.fileName')}
              </label>
              <div className="flex h-10 items-center rounded-lg border border-border bg-background focus-within:outline-2 focus-within:outline-accent pointer-coarse:h-11">
                <input
                  id="export-name"
                  value={fileName}
                  onChange={(event) => setFileName(event.currentTarget.value)}
                  spellCheck={false}
                  autoComplete="off"
                  className="h-full min-w-0 flex-1 bg-transparent px-3 text-sm outline-none"
                />
                <span className="pr-3 text-muted-foreground text-sm">.{extension}</span>
              </div>
            </div>

            {decryptedOnExport && (
              <p className="flex gap-2 rounded-lg bg-warning-soft px-3 py-2 text-sm">
                <CircleAlert aria-hidden className="mt-0.5 size-4 shrink-0 text-warning" />
                {t('export.notProtected')}
              </p>
            )}
          </div>

          <footer className="flex flex-wrap items-center justify-end gap-x-2 gap-y-3 border-border border-t px-5 py-4">
            <BuildStatus build={build} pageCount={pages.length} />
            <Button onClick={closeExportDialog}>{t('common.cancel')}</Button>
            <Button type="submit" variant="primary" disabled={build.status !== 'ready'}>
              {build.status === 'building' ? (
                <LoaderCircle aria-hidden className="animate-spin" />
              ) : (
                <Download aria-hidden />
              )}
              {t('export.download')}
            </Button>
          </footer>
        </form>
      )}
    </dialog>
  );
}

function BuildStatus({ build, pageCount }: { build: ExportBuild; pageCount: number }) {
  const { t, i18n } = useTranslation();

  return (
    <div
      role="status"
      className="min-w-0 basis-full text-muted-foreground text-sm sm:basis-0 sm:flex-1"
    >
      {build.status === 'building' && (
        <>
          <p className="truncate">
            {build.done === 0
              ? t('export.preparing')
              : t('export.preparingPage', {
                  number: Math.min(build.done + 1, build.total),
                  total: build.total,
                })}
          </p>
          <div
            role="progressbar"
            aria-label={t('export.progress')}
            aria-valuemin={0}
            aria-valuemax={build.total}
            aria-valuenow={build.done}
            className="mt-1.5 h-1.5 overflow-hidden rounded-full bg-surface-muted"
          >
            <div
              className="h-full rounded-full bg-accent transition-[width]"
              style={{ width: `${(build.done / build.total) * 100}%` }}
            />
          </div>
        </>
      )}
      {build.status === 'ready' && (
        <p>
          {t('export.summary', {
            count: pageCount,
            size: formatBytes(build.file.blob.size, i18n.language),
          })}
        </p>
      )}
      {build.status === 'failed' && <p className="text-danger">{t('export.failed')}</p>}
    </div>
  );
}
