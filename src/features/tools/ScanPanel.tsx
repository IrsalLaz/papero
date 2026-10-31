import { Shuffle } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { Button } from '@/components/ui/Button';
import { SegmentedControl } from '@/components/ui/SegmentedControl';
import { showToast } from '@/components/ui/toast-store';
import { randomSeed } from '@/core/document/edits';
import { useDocumentStore } from '@/core/document/store';
import type { Page, ScanSettings } from '@/core/document/types';
import { Slider } from './Slider';

const OPTIONS = ['grain', 'dust', 'skew', 'blur'] as const;

export function ScanPanel({ page }: { page: Page }) {
  const { t } = useTranslation();
  const updateEdits = useDocumentStore((state) => state.updateEdits);
  const { scan } = page.edits;

  function update(patch: Partial<ScanSettings>, coalesce?: string) {
    updateEdits(
      [page.id],
      (edits) => {
        edits.scan = { ...edits.scan, ...patch };
      },
      { coalesce },
    );
  }

  /** Copies the look but keeps each page's own pattern, as real scans differ per sheet. */
  function applyToAll() {
    const ids = useDocumentStore.getState().doc.pages.map((p) => p.id);
    updateEdits(ids, (edits) => {
      edits.scan = { ...scan, seed: edits.scan.seed };
    });
    showToast('info', t('scan.applied', { count: ids.length }));
  }

  return (
    <>
      <Slider
        id="scan-intensity"
        label={t('scan.intensity')}
        min={0}
        max={100}
        value={scan.intensity}
        hint={t('scan.intensityHint')}
        onChange={(intensity) => update({ intensity }, `scan:${page.id}`)}
      />

      <SegmentedControl
        name="scan-tone"
        legend={t('scan.tone')}
        value={scan.tone}
        options={[
          { value: 'gray', label: t('scan.toneGray') },
          { value: 'warm', label: t('scan.toneWarm') },
        ]}
        onChange={(tone) => update({ tone })}
      />

      <details className="group">
        <summary className="cursor-pointer font-medium text-sm">{t('scan.advanced')}</summary>
        <div className="mt-3 space-y-2">
          {OPTIONS.map((option) => (
            <label key={option} className="flex items-center gap-2 text-sm pointer-coarse:min-h-11">
              <input
                type="checkbox"
                checked={scan[option]}
                onChange={(event) => update({ [option]: event.currentTarget.checked })}
                className="size-4 accent-accent"
              />
              {t(`scan.options.${option}`)}
            </label>
          ))}
        </div>
      </details>

      <Button
        className="w-full"
        disabled={scan.intensity === 0}
        onClick={() => update({ seed: randomSeed() })}
      >
        <Shuffle aria-hidden />
        {t('scan.reshuffle')}
      </Button>
      <Button className="w-full" onClick={applyToAll}>
        {t('scan.applyAll')}
      </Button>
      <p className="text-muted-foreground text-xs">{t('scan.rasterNote')}</p>
    </>
  );
}
