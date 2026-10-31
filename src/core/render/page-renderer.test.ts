import { describe, expect, it } from 'vitest';
import { bucketWidth } from './page-renderer';

describe('bucketWidth', () => {
  it.each([
    [1, 128],
    [128, 128],
    [129, 256],
    [600.5, 640],
  ])('rounds %d up to %d', (width, expected) => {
    expect(bucketWidth(width)).toBe(expected);
  });
});
