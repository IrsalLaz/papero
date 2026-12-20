import {
  type Announcements,
  closestCenter,
  DndContext,
  type DragEndEvent,
  MouseSensor,
  TouchSensor,
  type UniqueIdentifier,
  useSensor,
  useSensors,
} from '@dnd-kit/core';
import {
  horizontalListSortingStrategy,
  SortableContext,
  useSortable,
  verticalListSortingStrategy,
} from '@dnd-kit/sortable';
import { CSS } from '@dnd-kit/utilities';
import { useMemo } from 'react';
import { useTranslation } from 'react-i18next';
import { useDocumentStore } from '@/core/document/store';
import type { Page } from '@/core/document/types';
import { useMediaQuery } from '@/hooks/use-media-query';
import { cn } from '@/lib/cn';
import { PageThumbnail } from './PageThumbnail';
import { deletePageWithUndo } from './page-commands';

export function PageRail({ className }: { className?: string }) {
  const { t } = useTranslation();
  const pages = useDocumentStore((state) => state.doc.pages);
  const selectedPageId = useDocumentStore((state) => state.selectedPageId);
  const selectPage = useDocumentStore((state) => state.selectPage);
  const movePage = useDocumentStore((state) => state.movePage);
  const wide = useMediaQuery('(min-width: 768px)');
  const thumbnailSize = wide ? 104 : 56;

  const sensors = useSensors(
    useSensor(MouseSensor, { activationConstraint: { distance: 6 } }),
    // A long press starts the drag on touch screens, so a normal swipe still scrolls the strip.
    useSensor(TouchSensor, { activationConstraint: { delay: 250, tolerance: 8 } }),
  );

  const ids = useMemo(() => pages.map((page) => page.id), [pages]);
  const numberOf = (id: UniqueIdentifier) => ids.indexOf(String(id)) + 1;

  const announcements: Announcements = {
    onDragStart: ({ active }) => t('pages.drag.start', { number: numberOf(active.id) }),
    onDragOver: ({ active, over }) =>
      over
        ? t('pages.drag.over', { number: numberOf(active.id), position: numberOf(over.id) })
        : undefined,
    onDragEnd: ({ active, over }) =>
      over
        ? t('pages.drag.end', { number: numberOf(active.id), position: numberOf(over.id) })
        : t('pages.drag.cancel'),
    onDragCancel: () => t('pages.drag.cancel'),
  };

  function onDragEnd({ active, over }: DragEndEvent) {
    if (!over || active.id === over.id) return;
    movePage(String(active.id), ids.indexOf(String(over.id)));
  }

  return (
    <nav
      aria-label={t('pages.label')}
      className={cn(
        'shrink-0 border-border bg-surface max-md:border-t md:w-36 md:border-r',
        className,
      )}
    >
      <DndContext
        sensors={sensors}
        collisionDetection={closestCenter}
        onDragEnd={onDragEnd}
        accessibility={{
          announcements,
          screenReaderInstructions: { draggable: t('pages.drag.instructions') },
        }}
      >
        <SortableContext
          items={ids}
          strategy={wide ? verticalListSortingStrategy : horizontalListSortingStrategy}
        >
          <ol className="flex gap-1 overflow-x-auto p-2 md:h-full md:flex-col md:items-center md:overflow-x-hidden md:overflow-y-auto">
            {pages.map((page, index) => (
              <SortablePage
                key={page.id}
                page={page}
                number={index + 1}
                selected={page.id === selectedPageId}
                size={thumbnailSize}
                onSelect={() => selectPage(page.id)}
                onDelete={() => deletePageWithUndo(page.id)}
              />
            ))}
          </ol>
        </SortableContext>
      </DndContext>
    </nav>
  );
}

interface SortablePageProps {
  page: Page;
  number: number;
  selected: boolean;
  size: number;
  onSelect: () => void;
  onDelete: () => void;
}

function SortablePage({ page, ...thumbnail }: SortablePageProps) {
  // Only pointer sensors are registered, so the listeners are mouse and touch handlers. Keyboard
  // and single-pointer users reorder through the page menu instead (WCAG 2.5.7).
  const { listeners, setNodeRef, transform, transition, isDragging } = useSortable({
    id: page.id,
  });

  return (
    <li
      ref={setNodeRef}
      style={{ transform: CSS.Translate.toString(transform), transition }}
      className={cn(
        'touch-manipulation select-none [-webkit-touch-callout:none]',
        isDragging && 'relative z-10 opacity-90',
      )}
      {...listeners}
    >
      <PageThumbnail page={page} {...thumbnail} />
    </li>
  );
}
