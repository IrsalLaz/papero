import { assetBitmap } from '@/core/document/assets';
import type { Annotation, TextAnnotation } from '@/core/document/types';
import { cssFont, LINE_HEIGHT, loadFonts } from './fonts';

/** Draws annotations onto a page canvas of `width` × `height` pixels, in list order. */
export async function drawAnnotations(
  context: CanvasRenderingContext2D,
  annotations: readonly Annotation[],
  width: number,
  height: number,
): Promise<void> {
  if (annotations.length === 0) return;
  await loadFonts(annotations.flatMap((a) => (a.kind === 'text' ? [a.font] : [])));
  const bitmaps = new Map<string, ImageBitmap>();
  for (const annotation of annotations) {
    if (annotation.kind !== 'image') continue;
    const bitmap = await assetBitmap(annotation.assetId);
    if (bitmap) bitmaps.set(annotation.assetId, bitmap);
  }

  for (const annotation of annotations) {
    context.save();
    switch (annotation.kind) {
      case 'whiteout':
        context.fillStyle = annotation.color;
        context.fillRect(
          annotation.x * width,
          annotation.y * height,
          annotation.width * width,
          annotation.height * height,
        );
        break;

      case 'ink': {
        const { points } = annotation;
        context.strokeStyle = annotation.color;
        context.lineWidth = annotation.width * width;
        context.lineCap = 'round';
        context.lineJoin = 'round';
        if (annotation.highlighter) {
          context.globalAlpha = 0.4;
          context.globalCompositeOperation = 'multiply';
        }
        context.beginPath();
        context.moveTo((points[0] ?? 0) * width, (points[1] ?? 0) * height);
        for (let i = 2; i < points.length; i += 2) {
          context.lineTo((points[i] ?? 0) * width, (points[i + 1] ?? 0) * height);
        }
        // A single tap still leaves a dot.
        if (points.length === 2)
          context.lineTo((points[0] ?? 0) * width, (points[1] ?? 0) * height);
        context.stroke();
        break;
      }

      case 'text':
        rotateAroundCentre(context, annotation, width, height);
        drawText(context, annotation, width, height);
        break;

      case 'image': {
        const bitmap = bitmaps.get(annotation.assetId);
        if (!bitmap) break;
        rotateAroundCentre(context, annotation, width, height);
        context.drawImage(
          bitmap,
          annotation.x * width,
          annotation.y * height,
          annotation.width * width,
          annotation.height * height,
        );
        break;
      }
    }
    context.restore();
  }
}

function rotateAroundCentre(
  context: CanvasRenderingContext2D,
  box: { x: number; y: number; width: number; height: number; rotation: number },
  width: number,
  height: number,
): void {
  if (box.rotation === 0) return;
  const cx = (box.x + box.width / 2) * width;
  const cy = (box.y + box.height / 2) * height;
  context.translate(cx, cy);
  context.rotate((box.rotation * Math.PI) / 180);
  context.translate(-cx, -cy);
}

function drawText(
  context: CanvasRenderingContext2D,
  text: TextAnnotation,
  width: number,
  height: number,
): void {
  const size = text.size * width;
  context.font = cssFont(text.font, size);
  context.fillStyle = text.color;
  context.textBaseline = 'alphabetic';
  context.textAlign = text.align;
  const left = text.x * width;
  const boxWidth = text.width * width;
  const x =
    text.align === 'left' ? left : text.align === 'center' ? left + boxWidth / 2 : left + boxWidth;

  text.text.split('\n').forEach((line, index) => {
    const ascent = context.measureText(line || 'M').fontBoundingBoxAscent;
    context.fillText(line, x, text.y * height + index * size * LINE_HEIGHT + ascent);
  });
}

/** The text's box in page shares, measured with the same font the canvas will use. */
export function measureText(
  text: Pick<TextAnnotation, 'text' | 'font' | 'size'>,
  pageAspect: number,
): { width: number; height: number } {
  const reference = 1000;
  const context = document.createElement('canvas').getContext('2d');
  const lines = text.text.split('\n');
  if (!context) return { width: text.size, height: text.size * LINE_HEIGHT * lines.length };
  context.font = cssFont(text.font, text.size * reference);
  const widest = Math.max(
    ...lines.map((line) => context.measureText(line).width),
    text.size * reference * 0.5,
  );
  return {
    width: widest / reference,
    // Heights are shares of the page height: a page twice as tall makes the same text half as tall.
    height: text.size * LINE_HEIGHT * lines.length * pageAspect,
  };
}
