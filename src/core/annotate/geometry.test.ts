import { describe, expect, it } from 'vitest';
import type { ImageAnnotation, InkAnnotation, TextAnnotation } from '@/core/document/types';
import { annotationBox, moveAnnotation, scaleAnnotation, simplifyPoints } from './geometry';

const ink: InkAnnotation = {
  id: 'i',
  kind: 'ink',
  points: [0.1, 0.2, 0.3, 0.4],
  width: 0.02,
  color: '#000000',
  highlighter: false,
};

const text: TextAnnotation = {
  id: 't',
  kind: 'text',
  x: 0.1,
  y: 0.1,
  width: 0.3,
  height: 0.05,
  rotation: 0,
  text: 'Halo',
  font: 'sans',
  size: 0.04,
  align: 'left',
  color: '#000000',
};

const image: ImageAnnotation = {
  id: 'img',
  kind: 'image',
  x: 0.5,
  y: 0.5,
  width: 0.2,
  height: 0.1,
  rotation: 0,
  assetId: 'a',
};

describe('annotation geometry', () => {
  it('boxes ink around its points plus half the stroke', () => {
    const box = annotationBox(ink, 1);
    expect(box.x).toBeCloseTo(0.09);
    expect(box.y).toBeCloseTo(0.19);
    expect(box.width).toBeCloseTo(0.22);
    expect(box.height).toBeCloseTo(0.22);
  });

  it('moves every kind', () => {
    expect(moveAnnotation(ink, 0.1, 0.1).points).toEqual([0.2, 0.30000000000000004, 0.4, 0.5]);
    expect(moveAnnotation(image, -0.1, 0)).toMatchObject({ x: 0.4, y: 0.5 });
  });

  it('scales text through its font size', () => {
    const big = scaleAnnotation(text, 2);
    expect(big).toMatchObject({ x: 0.1, y: 0.1, size: 0.08, width: 0.6, height: 0.1 });
  });

  it('scales ink about its top-left point', () => {
    const big = scaleAnnotation(ink, 2);
    expect(big.points[0]).toBeCloseTo(0.1);
    expect(big.points[2]).toBeCloseTo(0.5);
    expect(big.width).toBeCloseTo(0.04);
  });

  it('drops points that barely move but keeps the last one', () => {
    expect(simplifyPoints([0, 0, 0.0001, 0, 0.5, 0, 0.5001, 0], 0.01)).toEqual([
      0, 0, 0.5, 0, 0.5001, 0,
    ]);
  });
});
