import { FilePlus2 } from 'lucide-react';
import { useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { useLibraryStore } from '@/core/document/library';
import { importIntoDocument } from './import-into-document';

function carriesFiles(event: DragEvent): boolean {
  return event.dataTransfer?.types.includes('Files') ?? false;
}

/** Accepts files dropped anywhere on the window and shows a hint while they hover. */
export function FileDropOverlay() {
  const { t } = useTranslation();
  const [active, setActive] = useState(false);
  const startsNew = useLibraryStore((state) => state.activeId === null);

  useEffect(() => {
    // dragenter/dragleave fire for every child element, so count the nesting depth.
    let depth = 0;

    const onDragEnter = (event: DragEvent) => {
      if (!carriesFiles(event)) return;
      event.preventDefault();
      depth++;
      setActive(true);
    };
    const onDragOver = (event: DragEvent) => {
      if (!carriesFiles(event)) return;
      event.preventDefault();
      if (event.dataTransfer) event.dataTransfer.dropEffect = 'copy';
    };
    const onDragLeave = (event: DragEvent) => {
      if (!carriesFiles(event)) return;
      depth = Math.max(0, depth - 1);
      if (depth === 0) setActive(false);
    };
    const onDrop = (event: DragEvent) => {
      if (!carriesFiles(event)) return;
      event.preventDefault();
      depth = 0;
      setActive(false);
      void importIntoDocument([...(event.dataTransfer?.files ?? [])]);
    };

    window.addEventListener('dragenter', onDragEnter);
    window.addEventListener('dragover', onDragOver);
    window.addEventListener('dragleave', onDragLeave);
    window.addEventListener('drop', onDrop);
    return () => {
      window.removeEventListener('dragenter', onDragEnter);
      window.removeEventListener('dragover', onDragOver);
      window.removeEventListener('dragleave', onDragLeave);
      window.removeEventListener('drop', onDrop);
    };
  }, []);

  if (!active) return null;

  return (
    <div className="pointer-events-none fixed inset-3 z-40 grid place-items-center rounded-2xl border-2 border-accent border-dashed bg-accent-soft/85 backdrop-blur-sm">
      <p className="flex items-center gap-2 font-medium text-lg">
        <FilePlus2 aria-hidden className="size-5 text-accent" />
        {t(startsNew ? 'upload.dropToStart' : 'upload.dropToAdd')}
      </p>
    </div>
  );
}
