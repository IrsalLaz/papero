import {
  BlendMode,
  concatTransformationMatrix,
  LineCapStyle,
  type PDFFont,
  type PDFImage,
  type PDFPage,
  popGraphicsState,
  pushGraphicsState,
  rgb,
} from '@cantoo/pdf-lib';
import type { Annotation, AnnotationFont } from '@/core/document/types';
import type { Rect } from '@/core/export/layout';
import { LINE_HEIGHT } from './fonts';

export interface PdfAnnotationResources {
  fonts: Partial<Record<AnnotationFont, PDFFont>>;
  images: Readonly<Record<string, PDFImage>>;
}

/**
 * Draws annotations as real PDF objects (text with an embedded font, vector strokes), so text
 * stays selectable. `placement` is where the page content sits on the PDF page, in points from
 * the bottom-left corner. No DOM: runs in the export worker.
 */
export function drawAnnotationsOnPdf(
  page: PDFPage,
  annotations: readonly Annotation[],
  placement: Rect,
  resources: PdfAnnotationResources,
): void {
  const left = (x: number) => placement.x + x * placement.width;
  const top = (y: number) => placement.y + placement.height - y * placement.height;

  for (const annotation of annotations) {
    switch (annotation.kind) {
      case 'whiteout':
        page.drawRectangle({
          x: left(annotation.x),
          y: top(annotation.y + annotation.height),
          width: annotation.width * placement.width,
          height: annotation.height * placement.height,
          color: hexColor(annotation.color),
        });
        break;

      case 'ink': {
        const { points } = annotation;
        let path = `M ${(points[0] ?? 0) * placement.width} ${(points[1] ?? 0) * placement.height}`;
        for (let i = 2; i < points.length; i += 2) {
          path += ` L ${(points[i] ?? 0) * placement.width} ${(points[i + 1] ?? 0) * placement.height}`;
        }
        if (points.length === 2)
          path += ` L ${(points[0] ?? 0) * placement.width} ${(points[1] ?? 0) * placement.height}`;
        // SVG paths grow downwards from the given origin: the top-left corner of the content.
        page.drawSvgPath(path, {
          x: placement.x,
          y: placement.y + placement.height,
          borderColor: hexColor(annotation.color),
          borderWidth: annotation.width * placement.width,
          borderLineCap: LineCapStyle.Round,
          borderOpacity: annotation.highlighter ? 0.4 : 1,
          blendMode: annotation.highlighter ? BlendMode.Multiply : BlendMode.Normal,
        });
        break;
      }

      case 'text': {
        const font = resources.fonts[annotation.font];
        if (!font) break;
        const size = annotation.size * placement.width;
        const boxLeft = left(annotation.x);
        const boxTop = top(annotation.y);
        const boxWidth = annotation.width * placement.width;
        const ascent = font.heightAtSize(size, { descender: false });
        withRotation(page, annotation, placement, () => {
          annotation.text.split('\n').forEach((line, index) => {
            const lineWidth = font.widthOfTextAtSize(line, size);
            const x =
              annotation.align === 'left'
                ? boxLeft
                : annotation.align === 'center'
                  ? boxLeft + (boxWidth - lineWidth) / 2
                  : boxLeft + boxWidth - lineWidth;
            page.drawText(line, {
              x,
              y: boxTop - index * size * LINE_HEIGHT - ascent,
              size,
              font,
              color: hexColor(annotation.color),
            });
          });
        });
        break;
      }

      case 'image': {
        const image = resources.images[annotation.assetId];
        if (!image) break;
        withRotation(page, annotation, placement, () => {
          page.drawImage(image, {
            x: left(annotation.x),
            y: top(annotation.y + annotation.height),
            width: annotation.width * placement.width,
            height: annotation.height * placement.height,
          });
        });
        break;
      }
    }
  }
}

/** Rotates around the box centre; annotation rotation is clockwise on screen, PDF y points up. */
function withRotation(
  page: PDFPage,
  box: { x: number; y: number; width: number; height: number; rotation: number },
  placement: Rect,
  draw: () => void,
): void {
  if (box.rotation === 0) {
    draw();
    return;
  }
  const cx = placement.x + (box.x + box.width / 2) * placement.width;
  const cy = placement.y + placement.height - (box.y + box.height / 2) * placement.height;
  const angle = (-box.rotation * Math.PI) / 180;
  const cos = Math.cos(angle);
  const sin = Math.sin(angle);
  page.pushOperators(
    pushGraphicsState(),
    concatTransformationMatrix(
      cos,
      sin,
      -sin,
      cos,
      cx - cos * cx + sin * cy,
      cy - sin * cx - cos * cy,
    ),
  );
  draw();
  page.pushOperators(popGraphicsState());
}

function hexColor(hex: string) {
  const value = Number.parseInt(hex.replace('#', ''), 16);
  return rgb(((value >> 16) & 0xff) / 255, ((value >> 8) & 0xff) / 255, (value & 0xff) / 255);
}
