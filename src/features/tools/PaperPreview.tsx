import type { ReactNode } from 'react';
import type { Rect, Size } from '@/core/export/layout';

interface PaperPreviewProps {
  /** Paper size in points. */
  paper: Size;
  /** Content placement in points, from the bottom-left corner (as in the PDF). */
  placement: Rect;
  /** Printable area when the content is clipped, in points. */
  clip?: Rect;
  /** CSS pixels per point. */
  scale: number;
  /** The page canvas, drawn at the placement size. */
  children: ReactNode;
}

/** Shows a page on its export paper with margins and clipping, as the PDF will look. */
export function PaperPreview({ paper, placement, clip, scale, children }: PaperPreviewProps) {
  const area = clip ?? { x: 0, y: 0, width: paper.width, height: paper.height };
  // PDF y grows upward; CSS top grows downward.
  const toTop = (rect: Rect) => (paper.height - rect.y - rect.height) * scale;

  return (
    <div
      className="relative bg-white shadow-lg ring-1 ring-black/5"
      style={{ width: paper.width * scale, height: paper.height * scale }}
    >
      <div
        className="absolute overflow-hidden"
        style={{
          left: area.x * scale,
          top: toTop(area),
          width: area.width * scale,
          height: area.height * scale,
        }}
      >
        <div
          className="absolute"
          style={{
            left: (placement.x - area.x) * scale,
            top: toTop(placement) - toTop(area),
            width: placement.width * scale,
            height: placement.height * scale,
          }}
        >
          {children}
        </div>
      </div>
      {clip && (
        <div
          aria-hidden
          className="pointer-events-none absolute border border-accent-on-page/50 border-dashed"
          style={{
            left: clip.x * scale,
            top: toTop(clip),
            width: clip.width * scale,
            height: clip.height * scale,
          }}
        />
      )}
    </div>
  );
}
