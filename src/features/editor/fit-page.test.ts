import { describe, expect, it } from 'vitest';
import { fitPage } from './fit-page';

describe('fitPage', () => {
  it('fits a portrait page by height', () => {
    expect(fitPage({ width: 595, height: 842 }, { width: 800, height: 600 })).toEqual({
      width: 423,
      height: 600,
    });
  });

  it('fits a landscape page by width', () => {
    expect(fitPage({ width: 842, height: 595 }, { width: 400, height: 900 })).toEqual({
      width: 400,
      height: 282,
    });
  });

  it('returns null when the box has no room', () => {
    expect(fitPage({ width: 595, height: 842 }, { width: 0, height: 600 })).toBeNull();
  });
});
