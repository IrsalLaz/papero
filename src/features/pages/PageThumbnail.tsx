import { Trash2 } from 'lucide-react';
import { useEffect } from 'react';
import { useTranslation } from 'react-i18next';
import type { Page } from '@/core/document/types';
import { editedSize } from '@/core/geometry/quad';
import { viewOf } from '@/core/pipeline/render-view';
import { fitPage } from '@/features/editor/fit-page';
import { PageCanvas } from '@/features/editor/PageCanvas';
import { useInView } from '@/hooks/use-in-view';
import { cn } from '@/lib/cn';

interface PageThumbnailProps {
  page: Page;
  number: number;
  selected: boolean;
  /** Width and height of the box the thumbnail must fit in, in CSS pixels. */
  size: number;
  onSelect: () => void;
  onDelete: () => void;
}

export function PageThumbnail({
  page,
  number,
  selected,
  size,
  onSelect,
  onDelete,
}: PageThumbnailProps) {
  const { t } = useTranslation();
  const [ref, inView] = useInView<HTMLButtonElement>();
  const fitted = fitPage(editedSize(page.source, page.edits), { width: size, height: size });

  useEffect(() => {
    if (selected) ref.current?.scrollIntoView?.({ block: 'nearest', inline: 'nearest' });
  }, [selected, ref]);

  return (
    <div className="group relative">
      <button
        ref={ref}
        type="button"
        onClick={onSelect}
        aria-label={t('pages.select', { number })}
        aria-current={selected ? 'page' : undefined}
        className="flex flex-col items-center gap-1.5 rounded-lg p-1.5 outline-offset-0"
      >
        <span className="grid place-items-center" style={{ width: size, height: size }} aria-hidden>
          {fitted && (
            <PageCanvas
              source={page.source}
              view={viewOf(page.edits)}
              width={fitted.width}
              height={fitted.height}
              enabled={inView}
              label=""
              className={cn(
                'rounded-sm ring-1 ring-border transition-shadow',
                selected ? 'ring-2 ring-accent' : 'group-hover:ring-muted-foreground/40',
              )}
            />
          )}
        </span>
        <span
          className={cn(
            'min-w-6 rounded-full px-1.5 text-xs tabular-nums',
            selected ? 'bg-accent text-accent-foreground' : 'text-muted-foreground',
          )}
        >
          {number}
        </span>
      </button>
      {/*
        Only the selected page's button is a tab stop, so a long document stays quick to tab
        through. Touch screens have no hover, so there it shows on the selected page only.
      */}
      <button
        type="button"
        tabIndex={selected ? 0 : -1}
        onClick={onDelete}
        aria-label={t('pages.deleteNumber', { number })}
        title={t('pages.delete')}
        className={cn(
          'absolute top-0 right-0 grid size-9 place-items-center rounded-lg pointer-coarse:size-11',
          '[&:hover>span]:bg-danger [&:hover>span]:text-surface',
          !selected &&
            'opacity-0 focus-visible:opacity-100 group-hover:opacity-100 pointer-coarse:hidden',
        )}
      >
        <span className="grid size-6 place-items-center rounded-full border border-border bg-surface text-danger shadow-sm transition-colors">
          <Trash2 aria-hidden className="size-3.5" />
        </span>
      </button>
    </div>
  );
}
