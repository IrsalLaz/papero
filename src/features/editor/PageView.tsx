import { useTranslation } from 'react-i18next';
import { useDocumentStore } from '@/core/document/store';
import { editedSize } from '@/core/geometry/quad';
import { viewOf } from '@/core/pipeline/render-view';
import { PageToolbar } from '@/features/pages/PageToolbar';
import { useElementSize } from '@/hooks/use-element-size';
import { fitPage } from './fit-page';
import { PageCanvas } from './PageCanvas';

/** Space kept around the page so it never touches the edges of the canvas area. */
const MARGIN_X = 32;
/** Taller than MARGIN_X so the page toolbar at the bottom never covers the page. */
const MARGIN_Y = 64;

export function PageView() {
  const { t } = useTranslation();
  const pages = useDocumentStore((state) => state.doc.pages);
  const selectedPageId = useDocumentStore((state) => state.selectedPageId);
  const [areaRef, area] = useElementSize<HTMLDivElement>();

  const index = pages.findIndex((page) => page.id === selectedPageId);
  const page = pages[index];
  const fitted = page
    ? fitPage(editedSize(page.source, page.edits), {
        width: area.width - MARGIN_X * 2,
        height: area.height - MARGIN_Y * 2,
      })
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
          view={viewOf(page.edits)}
          width={fitted.width}
          height={fitted.height}
          priority="high"
          label={t('editor.pageImage', { number: index + 1 })}
          className="rounded-sm shadow-lg ring-1 ring-black/5"
        />
      )}
      <PageToolbar />
    </div>
  );
}
