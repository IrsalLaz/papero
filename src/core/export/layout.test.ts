import { describe, expect, it } from 'vitest';
import {
  type EmbeddedPlacement,
  embeddedPagePlacement,
  fitAndCenter,
  outputPageSize,
  PAPER_SIZES,
  rasterPixels,
  type Size,
} from './layout';

const portraitPdf = { kind: 'pdf', width: 612, height: 792 } as const;
const landscapePhoto = { kind: 'image', width: 4000, height: 3000 } as const;

describe('outputPageSize', () => {
  it('keeps PDF pages at their own size for "original"', () => {
    expect(outputPageSize(portraitPdf, 'original', 'auto')).toEqual({ width: 612, height: 792 });
  });

  it('gives photos A4 width at their own aspect ratio for "original"', () => {
    const size = outputPageSize(landscapePhoto, 'original', 'auto');
    expect(size.width).toBeCloseTo(PAPER_SIZES.a4.width);
    expect(size.height).toBeCloseTo((PAPER_SIZES.a4.width * 3) / 4);
  });

  it('keeps the print size of images that have one, such as Word pages', () => {
    const letter = { kind: 'image', width: 1632, height: 2112, dpi: 192 } as const;
    expect(outputPageSize(letter, 'original', 'auto')).toEqual({ width: 612, height: 792 });
  });

  it('turns the paper to match the content when orientation is auto', () => {
    expect(outputPageSize(portraitPdf, 'a4', 'auto')).toEqual(PAPER_SIZES.a4);
    expect(outputPageSize(landscapePhoto, 'f4', 'auto')).toEqual({ width: 935.43, height: 609.45 });
  });

  it('honors a forced orientation', () => {
    expect(outputPageSize(landscapePhoto, 'letter', 'portrait')).toEqual(PAPER_SIZES.letter);
    expect(outputPageSize(portraitPdf, 'letter', 'landscape')).toEqual({ width: 792, height: 612 });
  });
});

describe('fitAndCenter', () => {
  it('fits by width and centers vertically', () => {
    expect(fitAndCenter({ width: 400, height: 300 }, { width: 200, height: 300 })).toEqual({
      x: 0,
      y: 75,
      width: 200,
      height: 150,
    });
  });
});

describe('rasterPixels', () => {
  it('converts points to pixels at the given DPI', () => {
    expect(rasterPixels(PAPER_SIZES.a4, 200)).toEqual({ width: 1654, height: 2339 });
  });

  it('never upscales past the natural size', () => {
    // A4 at 300 DPI would be 2480 × 3508 px; the photo only has 1000 px across.
    expect(rasterPixels(PAPER_SIZES.a4, 300, { width: 1000, height: 1415 })).toEqual({
      width: 1000,
      height: 1415,
    });
  });
});

/** Applies drawPage's transform (scale, then rotate counter-clockwise around x, y) to a point. */
function transform(placement: EmbeddedPlacement, [px, py]: [number, number]): [number, number] {
  const radians = (placement.rotate * Math.PI) / 180;
  const sx = px * placement.scale;
  const sy = py * placement.scale;
  return [
    Math.round(placement.x + sx * Math.cos(radians) - sy * Math.sin(radians)),
    Math.round(placement.y + sx * Math.sin(radians) + sy * Math.cos(radians)),
  ];
}

describe('embeddedPagePlacement', () => {
  const embedded: Size = { width: 200, height: 100 };

  it.each([
    [0, { x: 10, y: 20, width: 400, height: 200 }, [10, 220]],
    [90, { x: 10, y: 20, width: 200, height: 400 }, [210, 420]],
    [180, { x: 10, y: 20, width: 400, height: 200 }, [410, 20]],
    [270, { x: 10, y: 20, width: 200, height: 400 }, [10, 20]],
  ] as const)(
    'fills the target with /Rotate %i and turns the page clockwise',
    (rotation, target, topLeftLandsAt) => {
      const placement = embeddedPagePlacement(embedded, rotation, target);
      const corners = (
        [
          [0, 0],
          [200, 0],
          [0, 100],
          [200, 100],
        ] as const
      ).map((corner) => transform(placement, [corner[0], corner[1]]));

      const xs = corners.map(([x]) => x);
      const ys = corners.map(([, y]) => y);
      expect([Math.min(...xs), Math.min(...ys), Math.max(...xs), Math.max(...ys)]).toEqual([
        target.x,
        target.y,
        target.x + target.width,
        target.y + target.height,
      ]);
      // The page's own top-left corner ends up where a viewer would show it.
      expect(transform(placement, [0, 100])).toEqual(topLeftLandsAt);
    },
  );
});
