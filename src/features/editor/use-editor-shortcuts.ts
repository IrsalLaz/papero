import { useEffect } from 'react';
import { useDocumentStore } from '@/core/document/store';
import { selectAnnotation, useAnnotateStore } from '@/features/annotate/annotate-store';
import { removeAnnotation } from '@/features/annotate/annotation-commands';
import { openExportDialog } from '@/features/export/export-dialog-store';
import { deletePageWithUndo, movePageBy, selectPageBy } from '@/features/pages/page-commands';
import { TOOLS } from '@/features/tools/ToolBar';
import { closeTool, toggleTool, useToolStore } from '@/features/tools/tool-store';
import { canCompareWith, hasVisibleEdits, setOriginal, useCompareStore } from './compare-store';
import { stepZoom } from './zoom';
import { setZoom, useZoomStore } from './zoom-store';

const NON_TEXT_INPUTS = new Set([
  'button',
  'checkbox',
  'radio',
  'range',
  'color',
  'file',
  'submit',
  'reset',
]);

/** Where the browser's own undo and typing must win: text fields and editable content. */
function isTextEntry(target: EventTarget | null): boolean {
  if (!(target instanceof HTMLElement)) return false;
  if (target.isContentEditable || target.tagName === 'TEXTAREA') return true;
  return target instanceof HTMLInputElement && !NON_TEXT_INPUTS.has(target.type);
}

/** Any form control: single-key shortcuts stay off here (Delete on a slider must not delete a page). */
function isFormControl(target: EventTarget | null): boolean {
  return target instanceof HTMLElement && ['INPUT', 'TEXTAREA', 'SELECT'].includes(target.tagName);
}

/** Leaves keys alone while a dialog or menu is open; those handle their own keyboard. */
function isInsideOverlay(target: EventTarget | null): boolean {
  return target instanceof Element && target.closest('dialog, [role="menu"]') !== null;
}

/** Same rules as the compare toggle: nothing to compare on an unedited page or in some tools. */
function toggleOriginal(): void {
  const { doc, selectedPageId } = useDocumentStore.getState();
  const page = doc.pages.find((entry) => entry.id === selectedPageId);
  if (!page || !hasVisibleEdits(page.edits)) return;
  if (!canCompareWith(useToolStore.getState().active)) return;
  setOriginal(!useCompareStore.getState().original);
}

/**
 * Editor-wide shortcuts. Alt+Left/Right are avoided on purpose: browsers use them for history
 * navigation.
 */
export function useEditorShortcuts(): void {
  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.defaultPrevented || isTextEntry(event.target) || isInsideOverlay(event.target)) {
        return;
      }
      const store = useDocumentStore.getState();
      const command = event.ctrlKey || event.metaKey;
      const key = event.key.toLowerCase();

      if (command && key === 'z') {
        event.preventDefault();
        if (event.shiftKey) store.redo();
        else store.undo();
        return;
      }
      if (command && key === 'y') {
        event.preventDefault();
        store.redo();
        return;
      }
      // "Save" in a browser app means exporting; the browser's own save would store the page HTML.
      if (command && key === 's') {
        event.preventDefault();
        openExportDialog();
        return;
      }
      if (command || isFormControl(event.target)) return;

      // Before the Shift check: many keyboards type + with Shift. Ctrl with + or - stays with the
      // browser, whose own zoom people rely on to read the interface.
      if (!event.altKey && ['+', '=', '-', '0'].includes(event.key)) {
        event.preventDefault();
        const { zoom } = useZoomStore.getState();
        if (event.key === '0') setZoom(1);
        else setZoom(stepZoom(zoom, event.key === '-' ? -1 : 1));
        return;
      }
      if (event.shiftKey) return;

      const selected = store.selectedPageId;
      if (event.altKey) {
        if (!selected) return;
        if (event.key === 'ArrowUp') {
          event.preventDefault();
          movePageBy(selected, -1);
        } else if (event.key === 'ArrowDown') {
          event.preventDefault();
          movePageBy(selected, 1);
        }
        return;
      }

      switch (event.key) {
        case 'Delete':
        case 'Backspace': {
          // In the annotate tool, Delete removes the selected annotation, not the page.
          const annotation = useAnnotateStore.getState().selectedId;
          const tool = useToolStore.getState().active;
          if (annotation && selected && (tool === 'annotate' || tool === 'signature')) {
            event.preventDefault();
            removeAnnotation(selected, annotation);
            break;
          }
          if (selected) {
            event.preventDefault();
            deletePageWithUndo(selected);
          }
          break;
        }
        case 'PageUp':
          event.preventDefault();
          selectPageBy(-1);
          break;
        case 'PageDown':
          event.preventDefault();
          selectPageBy(1);
          break;
        case 'Escape':
          if (useAnnotateStore.getState().selectedId) {
            event.preventDefault();
            selectAnnotation(null);
          } else if (useToolStore.getState().active) {
            event.preventDefault();
            closeTool();
          }
          break;
        case 'b':
        case 'B':
          if (selected) {
            event.preventDefault();
            toggleOriginal();
          }
          break;
        default: {
          const tool = TOOLS.find((entry) => entry.shortcut.toLowerCase() === key);
          if (tool && selected) {
            event.preventDefault();
            toggleTool(tool.id);
          }
        }
      }
    };

    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, []);
}
