import { useTranslation } from 'react-i18next';
import { useDocumentStore } from '@/core/document/store';
import { useMediaQuery } from '@/hooks/use-media-query';
import { PageThumbnail } from './PageThumbnail';

export function PageRail() {
  const { t } = useTranslation();
  const pages = useDocumentStore((state) => state.doc.pages);
  const selectedPageId = useDocumentStore((state) => state.selectedPageId);
  const selectPage = useDocumentStore((state) => state.selectPage);
  const wide = useMediaQuery('(min-width: 768px)');
  const thumbnailSize = wide ? 104 : 56;

  return (
    <nav
      aria-label={t('pages.label')}
      className="shrink-0 border-border bg-surface max-md:border-t md:w-36 md:border-r"
    >
      <ol className="flex gap-1 overflow-x-auto p-2 md:h-full md:flex-col md:items-center md:overflow-x-hidden md:overflow-y-auto">
        {pages.map((page, index) => (
          <li key={page.id}>
            <PageThumbnail
              page={page}
              number={index + 1}
              selected={page.id === selectedPageId}
              size={thumbnailSize}
              onSelect={() => selectPage(page.id)}
            />
          </li>
        ))}
      </ol>
    </nav>
  );
}
