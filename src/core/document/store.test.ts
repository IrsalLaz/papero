import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { DEFAULT_EDITS } from './edits';
import { HISTORY_LIMIT, useDocumentStore } from './store';
import type { Page } from './types';

function page(name: string): Page {
  return {
    id: name,
    source: { kind: 'image', sourceId: `src-${name}`, width: 100, height: 140 },
    edits: DEFAULT_EDITS,
  };
}

const store = () => useDocumentStore.getState();
const pageIds = () => store().doc.pages.map((p) => p.id);

beforeEach(() => {
  store().reset();
});

describe('document store', () => {
  it('appends pages and selects the first new one', () => {
    store().addPages([page('a')]);
    store().addPages([page('b'), page('c')]);
    expect(pageIds()).toEqual(['a', 'b', 'c']);
    expect(store().selectedPageId).toBe('b');
  });

  it('inserts pages at an index', () => {
    store().addPages([page('a'), page('c')]);
    store().addPages([page('b')], 1);
    expect(pageIds()).toEqual(['a', 'b', 'c']);
  });

  it('selects the page that takes the place of removed pages', () => {
    store().addPages([page('a'), page('b'), page('c'), page('d')]);
    store().selectPage('b');
    store().removePages(['b', 'c']);
    expect(pageIds()).toEqual(['a', 'd']);
    expect(store().selectedPageId).toBe('d');
  });

  it('selects the new last page when the last page is removed', () => {
    store().addPages([page('a'), page('b')]);
    store().selectPage('b');
    store().removePages(['b']);
    expect(store().selectedPageId).toBe('a');
  });

  it('clears the selection when every page is removed', () => {
    store().addPages([page('a')]);
    store().removePages(['a']);
    expect(store().selectedPageId).toBeNull();
  });

  it('moves a page to a new index', () => {
    store().addPages([page('a'), page('b'), page('c')]);
    store().movePage('a', 2);
    expect(pageIds()).toEqual(['b', 'c', 'a']);
  });

  it('duplicates a page right after the original and selects the copy', () => {
    store().addPages([page('a'), page('b')]);
    store().duplicatePage('a');
    const [first, copy] = store().doc.pages;
    expect(store().doc.pages).toHaveLength(3);
    expect(copy?.id).not.toBe('a');
    expect(copy?.source).toEqual(first?.source);
    expect(store().selectedPageId).toBe(copy?.id);
  });

  it('undoes and redoes edits in order', () => {
    store().addPages([page('a'), page('b')]);
    store().movePage('b', 0);
    store().removePages(['a']);

    store().undo();
    expect(pageIds()).toEqual(['b', 'a']);
    store().undo();
    expect(pageIds()).toEqual(['a', 'b']);
    store().redo();
    expect(pageIds()).toEqual(['b', 'a']);
    store().redo();
    expect(pageIds()).toEqual(['b']);
  });

  it('drops the redo stack after a new edit', () => {
    store().addPages([page('a')]);
    store().addPages([page('b')]);
    store().undo();
    store().addPages([page('c')]);
    expect(store().future).toHaveLength(0);
    store().redo();
    expect(pageIds()).toEqual(['a', 'c']);
  });

  it('does not record edits that change nothing', () => {
    store().addPages([page('a'), page('b')]);
    store().movePage('a', 0);
    store().removePages(['missing']);
    store().addPages([]);
    expect(store().past).toHaveLength(1);
  });

  it('keeps the selection valid when undo removes the selected page', () => {
    store().addPages([page('a')]);
    store().addPages([page('b')]);
    expect(store().selectedPageId).toBe('b');
    store().undo();
    expect(store().selectedPageId).toBe('a');
  });

  it('selects the page that undo brings back', () => {
    store().addPages([page('a'), page('b'), page('c')]);
    store().removePages(['b']);
    expect(store().selectedPageId).toBe('a');
    store().undo();
    expect(store().selectedPageId).toBe('b');
  });

  it('selects the page that redo brings back', () => {
    store().addPages([page('a')]);
    store().duplicatePage('a');
    const copy = store().selectedPageId;
    store().undo();
    store().redo();
    expect(store().selectedPageId).toBe(copy);
  });

  it(`keeps at most ${HISTORY_LIMIT} undo steps`, () => {
    for (let i = 0; i < HISTORY_LIMIT + 5; i++) store().addPages([page(`p${i}`)]);
    expect(store().past).toHaveLength(HISTORY_LIMIT);
  });

  describe('updateEdits', () => {
    afterEach(() => {
      vi.useRealTimers();
    });

    it('changes the edits of the given pages in one undo step', () => {
      store().addPages([page('a'), page('b'), page('c')]);
      store().updateEdits(['a', 'c'], (edits) => {
        edits.rotation = 90;
      });

      expect(store().doc.pages.map((p) => p.edits.rotation)).toEqual([90, 0, 90]);
      store().undo();
      expect(store().doc.pages.map((p) => p.edits.rotation)).toEqual([0, 0, 0]);
    });

    it('merges quick edits with the same coalesce key into one undo step', () => {
      vi.useFakeTimers();
      store().addPages([page('a')]);
      for (const value of [1, 2, 3]) {
        store().updateEdits(
          ['a'],
          (edits) => {
            edits.straighten = value;
          },
          { coalesce: 'straighten' },
        );
        vi.advanceTimersByTime(200);
      }
      expect(store().past).toHaveLength(2);

      store().undo();
      expect(store().doc.pages[0]?.edits.straighten).toBe(0);
      store().redo();
      expect(store().doc.pages[0]?.edits.straighten).toBe(3);
    });

    it('starts a new undo step after a pause or a different key', () => {
      vi.useFakeTimers();
      store().addPages([page('a')]);
      const straighten = (value: number) =>
        store().updateEdits(
          ['a'],
          (edits) => {
            edits.straighten = value;
          },
          { coalesce: 'straighten' },
        );

      straighten(1);
      vi.advanceTimersByTime(2000);
      straighten(2);
      store().updateEdits(['a'], (edits) => {
        edits.rotation = 90;
      });
      straighten(3);
      expect(store().past).toHaveLength(5);
    });
  });
});
