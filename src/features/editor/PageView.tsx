import { useLayoutEffect, useRef } from 'react';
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
import { useMediaQuery } from '@/hooks/use-media-query';
import { useSettledValue } from '@/hooks/use-settled-value';
import { cn } from '@/lib/cn';
import { CompareToggle } from './CompareToggle';
import { canCompareWith, ORIGINAL_EDITS, useCompareStore } from './compare-store';
import { fitPage } from './fit-page';
import { PageCanvas } from './PageCanvas';
import { useZoomGestures } from './use-zoom-gestures';
import { ZoomControls } from './ZoomControls';
import { sharpWidth } from './zoom';
import { useZoomStore } from './zoom-store';

/** Space kept around the page so it never touches the edges of the canvas area. */
const MARGIN_X = 32;
/** Room for the view controls at the top, so they never cover the page. */
const MARGIN_TOP = 64;
/** Room for the page toolbar at the bottom. */
const MARGIN_BOTTOM = 64;
/** While cropping or annotating the page toolbar is hidden, so the page can use that room. */
const MARGIN_BOTTOM_EDITING = 32;

/** Most pixels a zoomed page is rendered at: 4 bytes each, so phones get a smaller budget. */
const MAX_SHARP_PIXELS = 16e6;
const MAX_SHARP_PIXELS_TOUCH = 8e6;
/** Zooming scales the page at once; the sharp render waits until the fingers rest. */
const SHARP_DELAY_MS = 200;

export function PageView() {
  const { t } = useTranslation();
  const pages = useDocumentStore((state) => state.doc.pages);
  const selectedPageId = useDocumentStore((state) => state.selectedPageId);
  const tool = useToolStore((state) => state.active);
  const cropAspect = useToolStore((state) => state.cropAspect);
  const original = useCompareStore((state) => state.original) && canCompareWith(tool);
  const [areaRef, area] = useElementSize<HTMLDivElement>();
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const scrollerRef = useRef<HTMLDivElement>(null);
  const pageRef = useRef<HTMLDivElement>(null);
  const zoom = useZoomStore((state) => state.zoom);
  const settledZoom = useSettledValue(zoom, SHARP_DELAY_MS);
  const coarse = useMediaQuery('(pointer: coarse)');
  const zoomed = zoom > 1;
  useZoomGestures(scrollerRef, pageRef, zoom);

  const index = pages.findIndex((page) => page.id === selectedPageId);
  const page = pages[index];
  // A new page starts at its top, as in any PDF reader.
  // biome-ignore lint/correctness/useExhaustiveDependencies: only when the page changes
  useLayoutEffect(() => {
    const scroller = scrollerRef.current;
    if (!scroller) return;
    scroller.scrollTop = 0;
    scroller.scrollLeft = (scroller.scrollWidth - scroller.clientWidth) / 2;
  }, [page?.id]);

  // While cropping, show the whole turned page so the handles can reach every edge.
  const editingQuad = tool === 'crop' || tool === 'perspective';
  const annotating = tool === 'annotate' || tool === 'signature';
  // On phones the page toolbar would cover the corner handles or the place people draw on.
  const hideToolbar = editingQuad || annotating;

  let view: PageViewEdits | null = null;
  let size = null;
  if (page && original) {
    view = viewOf(ORIGINAL_EDITS);
    size = editedSize(page.source, ORIGINAL_EDITS);
  } else if (page) {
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
  const marginBottom = hideToolbar ? MARGIN_BOTTOM_EDITING : MARGIN_BOTTOM;
  const box = {
    width: area.width - MARGIN_X * 2,
    height: area.height - MARGIN_TOP - marginBottom,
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

  const sharp = (size: { width: number; height: number }) =>
    zoomed
      ? sharpWidth(
          size,
          settledZoom,
          window.devicePixelRatio,
          coarse ? MAX_SHARP_PIXELS_TOUCH : MAX_SHARP_PIXELS,
        )
      : undefined;
  const placed = onPaper && {
    width: Math.round(onPaper.placement.width * onPaper.scale),
    height: Math.round(onPaper.placement.height * onPaper.scale),
  };
  const shown = fitted && { width: fitted.width * zoom, height: fitted.height * zoom };

  return (
    <div ref={areaRef} className="relative h-full overflow-hidden bg-canvas">
      <section
        ref={scrollerRef}
        // Arrow keys scroll a zoomed page once the area has focus.
        tabIndex={zoomed ? 0 : undefined}
        aria-label={zoomed ? t('zoom.area') : undefined}
        className={cn(
          // One finger scrolls; two are ours, so the browser must not zoom the whole app.
          'absolute inset-0 touch-pan-x touch-pan-y -outline-offset-2',
          zoomed ? 'overflow-auto' : 'overflow-hidden',
        )}
      >
        <div
          className="grid min-h-full w-max min-w-full place-items-center"
          style={{ padding: `${MARGIN_TOP}px ${MARGIN_X}px ${marginBottom}px` }}
        >
          {page && view && onPaper && placed && (
            <div ref={pageRef}>
              <PaperPreview
                paper={onPaper.paper}
                placement={onPaper.placement}
                clip={onPaper.clip}
                scale={onPaper.scale * zoom}
              >
                <PageCanvas
                  key={page.id}
                  source={page.source}
                  view={view}
                  width={placed.width}
                  height={placed.height}
                  zoom={zoom}
                  sharpWidth={sharp(placed)}
                  priority="high"
                  label={t('editor.pageImage', { number: index + 1 })}
                />
              </PaperPreview>
            </div>
          )}
          {page && view && fitted && shown && !onPaper && (
            <div ref={pageRef} className="relative" style={shown}>
              <PageCanvas
                key={page.id}
                canvasRef={canvasRef}
                source={page.source}
                view={view}
                width={fitted.width}
                height={fitted.height}
                zoom={zoom}
                sharpWidth={sharp(fitted)}
                priority="high"
                label={t('editor.pageImage', { number: index + 1 })}
                className="rounded-sm shadow-lg ring-1 ring-black/5"
              />
              {annotating && (
                <AnnotationLayer
                  page={page}
                  width={shown.width}
                  height={shown.height}
                  canvasRef={canvasRef}
                />
              )}
              {editingQuad && (
                <QuadEditor
                  key={`${page.id}-${tool}`}
                  page={page}
                  mode={tool}
                  aspect={tool === 'crop' ? cropAspectFor(cropAspect, fitted) : null}
                  width={shown.width}
                  height={shown.height}
                  canvasRef={canvasRef}
                />
              )}
            </div>
          )}
        </div>
      </section>
      {page && <ZoomControls className="absolute top-2 left-2" />}
      {page && <CompareToggle page={page} className="absolute top-2 right-2" />}
      {!hideToolbar && <PageToolbar />}
    </div>
  );
}
