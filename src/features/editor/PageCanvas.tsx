import { type RefObject, useEffect, useRef } from 'react';
import type { PageSource } from '@/core/document/types';
import { type PageView, viewKey } from '@/core/pipeline/render-view';
import { type RenderPriority, renderPage, renderSharpPage } from '@/core/render/page-renderer';
import { useStableValue } from '@/hooks/use-stable-value';
import { isAbortError } from '@/lib/abort';
import { cn } from '@/lib/cn';

interface PageCanvasProps {
  source: PageSource;
  /** The edits to show; pass only quarter turns to show the uncropped page while cropping. */
  view: PageView;
  /** CSS pixels at fit size; the bitmap is rendered at this size times the device pixel ratio. */
  width: number;
  height: number;
  /** Enlarges the canvas on screen without rendering again. */
  zoom?: number;
  /** Device pixels of a sharper render that replaces the normal one while zoomed in. */
  sharpWidth?: number;
  label: string;
  priority?: RenderPriority;
  /** Lets thumbnails wait until they scroll into view. */
  enabled?: boolean;
  className?: string;
  /** Receives the canvas element too, e.g. for the crop magnifier. */
  canvasRef?: RefObject<HTMLCanvasElement | null>;
}

function draw(canvas: HTMLCanvasElement, bitmap: ImageBitmap): void {
  canvas.width = bitmap.width;
  canvas.height = bitmap.height;
  canvas.getContext('2d')?.drawImage(bitmap, 0, 0);
}

export function PageCanvas({
  source,
  view,
  width,
  height,
  zoom = 1,
  sharpWidth,
  label,
  priority = 'low',
  enabled = true,
  className,
  canvasRef: externalRef,
}: PageCanvasProps) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const stableView = useStableValue(view, viewKey(view));
  /** The view the sharp render on the canvas belongs to, so a late normal one cannot blur it. */
  const sharpViewRef = useRef<PageView | null>(null);
  const sharp = sharpWidth !== undefined;

  useEffect(() => {
    if (!enabled || width <= 0) return;
    if (!sharp) sharpViewRef.current = null;
    let cancelled = false;
    renderPage(source, stableView, width * window.devicePixelRatio, priority).then(
      (bitmap) => {
        const canvas = canvasRef.current;
        if (cancelled || !canvas || sharpViewRef.current === stableView) return;
        // Draw right away: the renderer may close cached bitmaps on a later task.
        draw(canvas, bitmap);
      },
      (error: unknown) => {
        if (!cancelled) console.error('Page render failed', error);
      },
    );
    return () => {
      cancelled = true;
    };
  }, [source, stableView, width, priority, enabled, sharp]);

  // While zoomed in, the normal render above still shows edits quickly; this one follows.
  useEffect(() => {
    if (!enabled || sharpWidth === undefined) return;
    const controller = new AbortController();
    const { signal } = controller;
    renderSharpPage(source, stableView, sharpWidth, signal).then(
      (bitmap) => {
        const canvas = canvasRef.current;
        if (canvas && !signal.aborted) {
          draw(canvas, bitmap);
          sharpViewRef.current = stableView;
        }
        bitmap.close();
      },
      (error: unknown) => {
        if (!signal.aborted && !isAbortError(error)) console.error('Page render failed', error);
      },
    );
    return () => controller.abort();
  }, [source, stableView, sharpWidth, enabled]);

  return (
    <canvas
      ref={(element) => {
        canvasRef.current = element;
        if (externalRef) externalRef.current = element;
      }}
      role="img"
      aria-label={label}
      style={{ width: width * zoom, height: height * zoom }}
      className={cn('block bg-white', className)}
    />
  );
}
