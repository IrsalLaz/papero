import {
  ArrowDown,
  ArrowUp,
  ChevronLeft,
  ChevronRight,
  Copy,
  EllipsisVertical,
  Move,
  Trash2,
} from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { Button } from '@/components/ui/Button';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuShortcut,
  DropdownMenuTrigger,
} from '@/components/ui/DropdownMenu';
import { useDocumentStore } from '@/core/document/store';
import { toggleTool } from '@/features/tools/tool-store';
import { deletePageWithUndo, movePageBy, selectPageBy } from './page-commands';

/** Floating bar under the page: page navigation plus the menu for the selected page. */
export function PageToolbar() {
  const { t } = useTranslation();
  const pages = useDocumentStore((state) => state.doc.pages);
  const selectedPageId = useDocumentStore((state) => state.selectedPageId);
  const duplicatePage = useDocumentStore((state) => state.duplicatePage);

  const index = pages.findIndex((page) => page.id === selectedPageId);
  if (!selectedPageId || index === -1) return null;
  const number = index + 1;
  const isFirst = index === 0;
  const isLast = index === pages.length - 1;

  return (
    <div className="absolute bottom-3 left-1/2 flex -translate-x-1/2 items-center gap-0.5 rounded-full border border-border bg-surface/95 p-1 shadow-sm backdrop-blur-sm">
      <Button
        variant="ghost"
        size="icon"
        className="rounded-full"
        onClick={() => selectPageBy(-1)}
        disabled={isFirst}
        aria-label={t('pages.previous')}
        title={`${t('pages.previous')} (PageUp)`}
      >
        <ChevronLeft aria-hidden />
      </Button>
      <span className="whitespace-nowrap px-1 text-muted-foreground text-xs tabular-nums">
        {t('editor.pageOf', { number, total: pages.length })}
      </span>
      <Button
        variant="ghost"
        size="icon"
        className="rounded-full"
        onClick={() => selectPageBy(1)}
        disabled={isLast}
        aria-label={t('pages.next')}
        title={`${t('pages.next')} (PageDown)`}
      >
        <ChevronRight aria-hidden />
      </Button>

      <span aria-hidden className="mx-0.5 h-5 w-px bg-border" />

      <DropdownMenu>
        <DropdownMenuTrigger asChild>
          <Button
            variant="ghost"
            size="icon"
            className="rounded-full"
            aria-label={t('pages.menu', { number })}
            title={t('pages.menu', { number })}
          >
            <EllipsisVertical aria-hidden />
          </Button>
        </DropdownMenuTrigger>
        <DropdownMenuContent side="top" align="end">
          <DropdownMenuItem disabled={isFirst} onSelect={() => movePageBy(selectedPageId, -1)}>
            <ArrowUp aria-hidden />
            {t('pages.moveEarlier')}
            <DropdownMenuShortcut>Alt+↑</DropdownMenuShortcut>
          </DropdownMenuItem>
          <DropdownMenuItem disabled={isLast} onSelect={() => movePageBy(selectedPageId, 1)}>
            <ArrowDown aria-hidden />
            {t('pages.moveLater')}
            <DropdownMenuShortcut>Alt+↓</DropdownMenuShortcut>
          </DropdownMenuItem>
          <DropdownMenuItem onSelect={() => duplicatePage(selectedPageId)}>
            <Copy aria-hidden />
            {t('pages.duplicate')}
          </DropdownMenuItem>
          <DropdownMenuItem onSelect={() => toggleTool('layout')}>
            <Move aria-hidden />
            {t('pages.layout')}
            <DropdownMenuShortcut>L</DropdownMenuShortcut>
          </DropdownMenuItem>
          <DropdownMenuSeparator />
          <DropdownMenuItem variant="danger" onSelect={() => deletePageWithUndo(selectedPageId)}>
            <Trash2 aria-hidden />
            {t('pages.delete')}
            <DropdownMenuShortcut>Del</DropdownMenuShortcut>
          </DropdownMenuItem>
        </DropdownMenuContent>
      </DropdownMenu>
    </div>
  );
}
