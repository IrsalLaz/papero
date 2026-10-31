import { useTranslation } from 'react-i18next';
import { Button } from '@/components/ui/Button';
import { SegmentedControl } from '@/components/ui/SegmentedControl';
import { showToast } from '@/components/ui/toast-store';
import { useDocumentStore } from '@/core/document/store';
import type { Page, PageLayout } from '@/core/document/types';
import { loadExportSettings } from '@/core/export/settings';

const MARGINS = [0, 5, 10, 20] as const;

export function LayoutPanel({ page }: { page: Page }) {
  const { t } = useTranslation();
  const updateEdits = useDocumentStore((state) => state.updateEdits);
  const { layout } = page.edits;
  const { paper } = loadExportSettings();

  function update(patch: Partial<PageLayout>) {
    updateEdits([page.id], (edits) => {
      edits.layout = { ...edits.layout, ...patch };
    });
  }

  function applyToAll() {
    const ids = useDocumentStore.getState().doc.pages.map((p) => p.id);
    updateEdits(ids, (edits) => {
      edits.layout = { ...layout };
    });
    showToast('info', t('layout.applied', { count: ids.length }));
  }

  return (
    <>
      <p className="text-muted-foreground text-sm">
        {paper === 'original'
          ? t('layout.originalPaper')
          : t('layout.paper', { paper: t(`layout.papers.${paper}`) })}
      </p>
      <SegmentedControl
        name="layout-margin"
        legend={t('layout.margin')}
        value={String(layout.marginMm)}
        options={MARGINS.map((mm) => ({
          value: String(mm),
          label: mm === 0 ? t('layout.noMargin') : `${mm} mm`,
        }))}
        onChange={(value) => update({ marginMm: Number(value) })}
      />
      <SegmentedControl
        name="layout-fit"
        legend={t('layout.fit')}
        value={layout.fit}
        options={[
          { value: 'contain', label: t('layout.contain') },
          { value: 'cover', label: t('layout.cover') },
        ]}
        onChange={(fit) => update({ fit })}
      />
      <p className="text-muted-foreground text-xs">{t('layout.fitHint')}</p>
      <Button className="w-full" onClick={applyToAll}>
        {t('layout.applyAll')}
      </Button>
    </>
  );
}
