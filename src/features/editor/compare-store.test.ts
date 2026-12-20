import { beforeEach, describe, expect, it } from 'vitest';
import { DEFAULT_EDITS } from '@/core/document/edits';
import { useDocumentStore } from '@/core/document/store';
import type { Page, PageEdits } from '@/core/document/types';
import { hasVisibleEdits, setOriginal, useCompareStore } from './compare-store';

const page = (id: string): Page => ({
  id,
  source: { kind: 'image', sourceId: id, width: 100, height: 140 },
  edits: DEFAULT_EDITS,
});

beforeEach(() => {
  useDocumentStore.getState().reset();
  useDocumentStore.getState().addPages([page('a'), page('b')]);
  setOriginal(false);
});

describe('showing the original', () => {
  it('ends when the document changes, so the edit is visible', () => {
    setOriginal(true);
    useDocumentStore.getState().updateEdits(['a'], (edits) => {
      edits.rotation = 90;
    });
    expect(useCompareStore.getState().original).toBe(false);
  });

  it('stays on while paging through the document', () => {
    setOriginal(true);
    useDocumentStore.getState().selectPage('b');
    expect(useCompareStore.getState().original).toBe(true);
  });
});

describe('hasVisibleEdits', () => {
  const edits = (change: Partial<PageEdits>): PageEdits => ({ ...DEFAULT_EDITS, ...change });

  it('ignores settings that do not change the page on screen', () => {
    expect(hasVisibleEdits(edits({}))).toBe(false);
    expect(hasVisibleEdits(edits({ layout: { fit: 'cover', marginMm: 5 } }))).toBe(false);
    expect(hasVisibleEdits(edits({ scan: { ...DEFAULT_EDITS.scan, seed: 7 } }))).toBe(false);
  });

  it('counts rotation, colour and annotations', () => {
    expect(hasVisibleEdits(edits({ rotation: 180 }))).toBe(true);
    expect(hasVisibleEdits(edits({ filter: { preset: 'bw', brightness: 0, contrast: 0 } }))).toBe(
      true,
    );
    expect(
      hasVisibleEdits(
        edits({
          annotations: [
            { id: 'x', kind: 'whiteout', x: 0, y: 0, width: 1, height: 1, color: '#fff' },
          ],
        }),
      ),
    ).toBe(true);
  });
});
