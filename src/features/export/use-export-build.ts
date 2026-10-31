import { useEffect, useState } from 'react';
import { useDocumentStore } from '@/core/document/store';
import { type ExportedFile, exportImages } from '@/core/export/export-images';
import { exportPdf } from '@/core/export/export-pdf';
import type { ExportSettings } from '@/core/export/settings';
import { isAbortError } from '@/lib/abort';

export type ExportBuild =
  | { status: 'idle' }
  | { status: 'building'; done: number; total: number }
  | { status: 'ready'; file: ExportedFile }
  | { status: 'failed' };

/** Waits for the user to stop changing options before starting a build. */
const DEBOUNCE_MS = 350;

/**
 * Builds the export ahead of the click, so the dialog can show the exact file size (PRD F15) and
 * the download starts instantly. Any change to the options or pages restarts the build.
 */
export function useExportBuild(
  enabled: boolean,
  settings: ExportSettings,
  baseName: string,
): ExportBuild {
  const pages = useDocumentStore((state) => state.doc.pages);
  const [build, setBuild] = useState<ExportBuild>({ status: 'idle' });

  useEffect(() => {
    if (!enabled || pages.length === 0) {
      setBuild({ status: 'idle' });
      return;
    }

    const controller = new AbortController();
    const { signal } = controller;
    setBuild({ status: 'building', done: 0, total: pages.length });

    const timer = setTimeout(async () => {
      const onProgress = (done: number, total: number) => {
        if (!signal.aborted) setBuild({ status: 'building', done, total });
      };
      try {
        const file =
          settings.format === 'pdf'
            ? {
                name: `${baseName}.pdf`,
                blob: await exportPdf(pages, settings, baseName, { signal, onProgress }),
              }
            : await exportImages(pages, settings, baseName, { signal, onProgress });
        if (!signal.aborted) setBuild({ status: 'ready', file });
      } catch (error) {
        if (signal.aborted || isAbortError(error)) return;
        console.error('Export failed', error);
        setBuild({ status: 'failed' });
      }
    }, DEBOUNCE_MS);

    return () => {
      clearTimeout(timer);
      controller.abort();
    };
  }, [enabled, pages, settings, baseName]);

  return build;
}
