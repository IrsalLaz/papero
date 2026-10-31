import { describe, expect, it } from 'vitest';
import { forEachConcurrent } from './concurrency';

const tick = () => new Promise((resolve) => setTimeout(resolve, 1));

describe('forEachConcurrent', () => {
  it('visits every item once and never runs more than the limit at a time', async () => {
    let running = 0;
    let peak = 0;
    const seen: number[] = [];
    await forEachConcurrent([1, 2, 3, 4, 5, 6, 7], 3, async (item) => {
      running++;
      peak = Math.max(peak, running);
      await tick();
      seen.push(item);
      running--;
    });

    expect(seen.sort()).toEqual([1, 2, 3, 4, 5, 6, 7]);
    expect(peak).toBe(3);
  });

  it('passes each item its index and copes with an empty list', async () => {
    const indexes: number[] = [];
    await forEachConcurrent(['a', 'b'], 4, async (_item, index) => {
      indexes.push(index);
    });
    expect(indexes.sort()).toEqual([0, 1]);
    await expect(forEachConcurrent([], 2, async () => {})).resolves.toBeUndefined();
  });

  it('stops starting new tasks after a failure and rejects with it', async () => {
    const started: number[] = [];
    const run = forEachConcurrent([1, 2, 3, 4, 5], 1, async (item) => {
      started.push(item);
      if (item === 2) throw new Error('boom');
    });

    await expect(run).rejects.toThrow('boom');
    expect(started).toEqual([1, 2]);
  });
});
