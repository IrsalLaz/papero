import { type RefObject, useEffect, useRef } from 'react';
import type { PageSource } from '@/core/document/types';
import { type PageView, viewKey } from '@/core/pipeline/render-view';
import { type RenderPriority, renderPage } from '@/core/render/page-renderer';
import { useStableValue } from '@/hooks/use-stable-value';
import { cn } from '@/lib/cn';

interface PageCanvasProps {
  source: PageSource;
  /** The edits to show; pass only quarter turns to show the uncropped page while cropping. */
  view: PageView;
  /** CSS pixels; the bitmap is rendered at this size times the device pixel ratio. */
  width: number;
  height: number;
  label: string;
  priority?: RenderPriority;
  /** Lets thumbnails wait until they scroll into view. */
  enabled?: boolean;
  className?: string;
  /** Receives the canvas element too, e.g. for the crop magnifier. */
  canvasRef?: RefObject<HTMLCanvasElement | null>;
}

export function PageCanvas({
  source,
  view,
  width,
  height,
  label,
  priority = 'low',
  enabled = true,
  className,
  canvasRef: externalRef,
}: PageCanvasProps) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const stableView = useStableValue(view, viewKey(view));

  useEffect(() => {
    if (!enabled || width <= 0) return;
    let cancelled = false;
    renderPage(source, stableView, width * window.devicePixelRatio, priority).then(
      (bitmap) => {
        const canvas = canvasRef.current;
        if (cancelled || !canvas) return;
        // Draw right away: the renderer may close cached bitmaps on a later task.
        canvas.width = bitmap.width;
        canvas.height = bitmap.height;
        canvas.getContext('2d')?.drawImage(bitmap, 0, 0);
      },
      (error: unknown) => {
        if (!cancelled) console.error('Page render failed', error);
      },
    );
    return () => {
      cancelled = true;
    };
  }, [source, stableView, width, priority, enabled]);

  return (
    <canvas
      ref={(element) => {
        canvasRef.current = element;
        if (externalRef) externalRef.current = element;
      }}
      role="img"
      aria-label={label}
      style={{ width, height }}
      className={cn('block bg-white', className)}
    />
  );
}
