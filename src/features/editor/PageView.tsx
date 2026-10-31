import { useTranslation } from 'react-i18next';
import { useDocumentStore } from '@/core/document/store';
import { useElementSize } from '@/hooks/use-element-size';
import { fitPage } from './fit-page';
import { PageCanvas } from './PageCanvas';

/** Space kept around the page so it never touches the edges of the canvas area. */
const MARGIN_X = 32;
/** Taller than MARGIN_X so the page indicator at the bottom never covers the page. */
const MARGIN_Y = 56;

export function PageView() {
  const { t } = useTranslation();
  const pages = useDocumentStore((state) => state.doc.pages);
  const selectedPageId = useDocumentStore((state) => state.selectedPageId);
  const [areaRef, area] = useElementSize<HTMLDivElement>();

  const index = pages.findIndex((page) => page.id === selectedPageId);
  const page = pages[index];
  const fitted = page
    ? fitPage(page.source, { width: area.width - MARGIN_X * 2, height: area.height - MARGIN_Y * 2 })
    : null;

  return (
    <div
      ref={areaRef}
      className="relative grid h-full place-items-center overflow-hidden bg-canvas"
    >
      {page && fitted && (
        <PageCanvas
          key={page.id}
          source={page.source}
          width={fitted.width}
          height={fitted.height}
          priority="high"
          label={t('editor.pageImage', { number: index + 1 })}
          className="rounded-sm shadow-lg ring-1 ring-black/5"
        />
      )}
      {page && (
        <p className="absolute bottom-3 left-1/2 -translate-x-1/2 rounded-full bg-surface/90 px-3 py-1 text-muted-foreground text-xs shadow-sm">
          {t('editor.pageOf', { number: index + 1, total: pages.length })}
        </p>
      )}
    </div>
  );
}
