import { describe, expect, it } from 'vitest';
import { A4_FRAME, cssLength, pageSlices, sectionFrame } from './page-slices';

describe('cssLength', () => {
  it('reads points and pixels as CSS pixels', () => {
    expect(cssLength('72pt')).toBe(96);
    expect(cssLength('612.00pt')).toBeCloseTo(816);
    expect(cssLength('300px')).toBe(300);
  });

  it('ignores missing and relative lengths', () => {
    expect(cssLength(undefined)).toBeNull();
    expect(cssLength('')).toBeNull();
    expect(cssLength('100%')).toBeNull();
  });
});

describe('sectionFrame', () => {
  it('uses the section size, or A4 when the document has none', () => {
    expect(sectionFrame('612pt', '792pt')).toEqual({ width: 816, height: 1056 });
    expect(sectionFrame(undefined, '')).toEqual(A4_FRAME);
  });
});

describe('pageSlices', () => {
  it('keeps a section that fits as one page, despite measuring a little over', () => {
    expect(pageSlices(1000, 1000)).toEqual([0]);
    expect(pageSlices(1004, 1000)).toEqual([0]);
    expect(pageSlices(300, 1000)).toEqual([0]);
  });

  it('cuts a long section into whole pages', () => {
    expect(pageSlices(1200, 1000)).toEqual([0, 1000]);
    expect(pageSlices(3000, 1000)).toEqual([0, 1000, 2000]);
  });
});
