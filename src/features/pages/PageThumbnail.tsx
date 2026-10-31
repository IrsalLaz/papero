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
}

export function PageThumbnail({ page, number, selected, size, onSelect }: PageThumbnailProps) {
  const { t } = useTranslation();
  const [ref, inView] = useInView<HTMLButtonElement>();
  const fitted = fitPage(editedSize(page.source, page.edits), { width: size, height: size });

  useEffect(() => {
    if (selected) ref.current?.scrollIntoView?.({ block: 'nearest', inline: 'nearest' });
  }, [selected, ref]);

  return (
    <button
      ref={ref}
      type="button"
      onClick={onSelect}
      aria-label={t('pages.select', { number })}
      aria-current={selected ? 'page' : undefined}
      className="group flex flex-col items-center gap-1.5 rounded-lg p-1.5 outline-offset-0"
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
  );
}
