import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, it } from 'vitest';
import { useToastStore } from '@/components/ui/toast-store';
import { DEFAULT_EDITS } from '@/core/document/edits';
import { useDocumentStore } from '@/core/document/store';
import type { Page } from '@/core/document/types';
import { useExportDialog } from '@/features/export/export-dialog-store';
import { useEditorShortcuts } from './use-editor-shortcuts';

function page(id: string): Page {
  return {
    id,
    source: { kind: 'image', sourceId: `src-${id}`, width: 100, height: 140 },
    edits: DEFAULT_EDITS,
  };
}

function Harness() {
  useEditorShortcuts();
  return <input aria-label="nama file" />;
}

const store = () => useDocumentStore.getState();
const pageIds = () => store().doc.pages.map((p) => p.id);

beforeEach(() => {
  store().reset();
  useToastStore.setState({ toasts: [] });
  store().addPages([page('a'), page('b'), page('c')]);
  render(<Harness />);
});

describe('editor shortcuts', () => {
  it('undoes with Ctrl+Z and redoes with Ctrl+Shift+Z or Ctrl+Y', async () => {
    store().removePages(['b']);

    await userEvent.keyboard('{Control>}z{/Control}');
    expect(pageIds()).toEqual(['a', 'b', 'c']);
    await userEvent.keyboard('{Control>}{Shift>}z{/Shift}{/Control}');
    expect(pageIds()).toEqual(['a', 'c']);
    await userEvent.keyboard('{Control>}z{/Control}{Control>}y{/Control}');
    expect(pageIds()).toEqual(['a', 'c']);
  });

  it('deletes the selected page with Delete and offers undo', async () => {
    store().selectPage('b');
    await userEvent.keyboard('{Delete}');
    expect(pageIds()).toEqual(['a', 'c']);
    expect(useToastStore.getState().toasts[0]).toMatchObject({
      message: 'Halaman 2 dihapus',
      action: { label: 'Urungkan' },
    });
  });

  it('moves the selected page with Alt+Arrow keys', async () => {
    store().selectPage('a');
    await userEvent.keyboard('{Alt>}{ArrowDown}{/Alt}');
    expect(pageIds()).toEqual(['b', 'a', 'c']);
    await userEvent.keyboard('{Alt>}{ArrowUp}{/Alt}');
    expect(pageIds()).toEqual(['a', 'b', 'c']);
  });

  it('selects the next and previous page with PageDown and PageUp', async () => {
    store().selectPage('a');
    await userEvent.keyboard('{PageDown}{PageDown}');
    expect(store().selectedPageId).toBe('c');
    await userEvent.keyboard('{PageUp}');
    expect(store().selectedPageId).toBe('b');
  });

  it('opens the export dialog with Ctrl+S instead of saving the web page', async () => {
    useExportDialog.setState({ open: false });
    await userEvent.keyboard('{Control>}s{/Control}');
    expect(useExportDialog.getState().open).toBe(true);
  });

  it('still undoes from a slider or radio, but keeps Delete away from them', async () => {
    store().removePages(['b']);
    const slider = document.createElement('input');
    slider.type = 'range';
    document.body.append(slider);
    slider.focus();

    await userEvent.keyboard('{Control>}z{/Control}');
    expect(pageIds()).toEqual(['a', 'b', 'c']);
    await userEvent.keyboard('{Delete}');
    expect(pageIds()).toEqual(['a', 'b', 'c']);
    slider.remove();
  });

  it('ignores keys typed into a text field', async () => {
    await userEvent.type(screen.getByRole('textbox', { name: 'nama file' }), 'x{Backspace}');
    expect(pageIds()).toEqual(['a', 'b', 'c']);
  });
});
