import { useRef } from 'react';
import { useTranslation } from 'react-i18next';
import { useDocumentStore } from '@/core/document/store';
import { outputPageSize } from '@/core/export/layout';
import { placeOnPaper } from '@/core/export/plan';
import { loadExportSettings } from '@/core/export/settings';
import { editedSize, rotatedSize } from '@/core/geometry/quad';
import { type PageView as PageViewEdits, viewOf } from '@/core/pipeline/render-view';
import { AnnotationLayer } from '@/features/annotate/AnnotationLayer';
import { PageToolbar } from '@/features/pages/PageToolbar';
import { PaperPreview } from '@/features/tools/PaperPreview';
import { QuadEditor } from '@/features/tools/QuadEditor';
import { cropAspectFor, useToolStore } from '@/features/tools/tool-store';
import { useElementSize } from '@/hooks/use-element-size';
import { fitPage } from './fit-page';
import { PageCanvas } from './PageCanvas';

/** Space kept around the page so it never touches the edges of the canvas area. */
const MARGIN_X = 32;
/** Taller than MARGIN_X so the page toolbar at the bottom never covers the page. */
const MARGIN_Y = 64;
/** While cropping or annotating the page toolbar is hidden, so the page can use that room. */
const MARGIN_Y_EDITING = 32;

export function PageView() {
  const { t } = useTranslation();
  const pages = useDocumentStore((state) => state.doc.pages);
  const selectedPageId = useDocumentStore((state) => state.selectedPageId);
  const tool = useToolStore((state) => state.active);
  const cropAspect = useToolStore((state) => state.cropAspect);
  const [areaRef, area] = useElementSize<HTMLDivElement>();
  const canvasRef = useRef<HTMLCanvasElement>(null);

  const index = pages.findIndex((page) => page.id === selectedPageId);
  const page = pages[index];
  // While cropping, show the whole turned page so the handles can reach every edge.
  const editingQuad = tool === 'crop' || tool === 'perspective';
  const annotating = tool === 'annotate' || tool === 'signature';
  // On phones the page toolbar would cover the corner handles or the place people draw on.
  const hideToolbar = editingQuad || annotating;

  let view: PageViewEdits | null = null;
  let size = null;
  if (page) {
    // The crop tools show the whole page; the annotate tool draws annotations itself, live.
    view = editingQuad
      ? { ...viewOf(page.edits), quad: undefined, straighten: 0, annotations: [] }
      : annotating
        ? { ...viewOf(page.edits), annotations: [] }
        : viewOf(page.edits);
    size = editingQuad
      ? rotatedSize(page.source, page.edits.rotation)
      : editedSize(page.source, page.edits);
  }
  const box = {
    width: area.width - MARGIN_X * 2,
    height: area.height - (hideToolbar ? MARGIN_Y_EDITING : MARGIN_Y) * 2,
  };
  const fitted = size ? fitPage(size, box) : null;

  // The position tool shows the page on its export paper, margins and clipping included.
  const settings = tool === 'layout' ? loadExportSettings() : null;
  let onPaper = null;
  if (page && settings && settings.paper !== 'original') {
    const content = editedSize(page.source, page.edits);
    const paper = outputPageSize(
      { kind: page.source.kind, ...content },
      settings.paper,
      settings.orientation,
    );
    const paperFit = fitPage(paper, box);
    if (paperFit) {
      onPaper = {
        paper,
        scale: paperFit.width / paper.width,
        ...placeOnPaper(content, paper, page.edits.layout),
      };
    }
  }

  return (
    <div
      ref={areaRef}
      className="relative grid h-full place-items-center overflow-hidden bg-canvas"
    >
      {page && view && onPaper && (
        <PaperPreview
          paper={onPaper.paper}
          placement={onPaper.placement}
          clip={onPaper.clip}
          scale={onPaper.scale}
        >
          <PageCanvas
            key={page.id}
            source={page.source}
            view={view}
            width={Math.round(onPaper.placement.width * onPaper.scale)}
            height={Math.round(onPaper.placement.height * onPaper.scale)}
            priority="high"
            label={t('editor.pageImage', { number: index + 1 })}
          />
        </PaperPreview>
      )}
      {page && view && fitted && !onPaper && (
        <div className="relative" style={{ width: fitted.width, height: fitted.height }}>
          <PageCanvas
            key={page.id}
            canvasRef={canvasRef}
            source={page.source}
            view={view}
            width={fitted.width}
            height={fitted.height}
            priority="high"
            label={t('editor.pageImage', { number: index + 1 })}
            className="rounded-sm shadow-lg ring-1 ring-black/5"
          />
          {annotating && (
            <AnnotationLayer
              page={page}
              width={fitted.width}
              height={fitted.height}
              canvasRef={canvasRef}
            />
          )}
          {editingQuad && (
            <QuadEditor
              key={`${page.id}-${tool}`}
              page={page}
              mode={tool}
              aspect={tool === 'crop' ? cropAspectFor(cropAspect, fitted) : null}
              width={fitted.width}
              height={fitted.height}
              canvasRef={canvasRef}
            />
          )}
        </div>
      )}
      {!hideToolbar && <PageToolbar />}
    </div>
  );
}
