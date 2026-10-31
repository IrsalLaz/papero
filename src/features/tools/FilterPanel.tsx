import { useTranslation } from 'react-i18next';
import { Button } from '@/components/ui/Button';
import { showToast } from '@/components/ui/toast-store';
import { DEFAULT_EDITS } from '@/core/document/edits';
import { useDocumentStore } from '@/core/document/store';
import type { FilterPreset, FilterSettings, Page } from '@/core/document/types';
import { editedSize } from '@/core/geometry/quad';
import { viewOf } from '@/core/pipeline/render-view';
import { fitPage } from '@/features/editor/fit-page';
import { PageCanvas } from '@/features/editor/PageCanvas';
import { Slider } from './Slider';

const PRESETS: readonly FilterPreset[] = ['original', 'paper', 'white', 'bw', 'gray'];
const THUMBNAIL = 64;

export function FilterPanel({ page }: { page: Page }) {
  const { t } = useTranslation();
  const updateEdits = useDocumentStore((state) => state.updateEdits);
  const { filter } = page.edits;
  const thumbnail = fitPage(editedSize(page.source, page.edits), {
    width: THUMBNAIL,
    height: THUMBNAIL,
  });

  function update(patch: Partial<FilterSettings>, coalesce?: string) {
    updateEdits(
      [page.id],
      (edits) => {
        edits.filter = { ...edits.filter, ...patch };
      },
      { coalesce },
    );
  }

  function applyToAll() {
    const ids = useDocumentStore.getState().doc.pages.map((p) => p.id);
    updateEdits(ids, (edits) => {
      edits.filter = { ...filter };
    });
    showToast('info', t('filter.applied', { count: ids.length }));
  }

  return (
    <>
      <fieldset>
        <legend className="mb-1.5 font-medium text-sm">{t('filter.preset')}</legend>
        <div className="grid grid-cols-3 gap-1.5">
          {PRESETS.map((preset) => (
            <label
              key={preset}
              className="flex cursor-pointer flex-col items-center gap-1 rounded-lg p-1.5 text-muted-foreground text-xs hover:bg-surface-muted has-checked:bg-accent-soft has-checked:text-accent has-focus-visible:outline-2 has-focus-visible:outline-accent"
            >
              <input
                type="radio"
                name="filter-preset"
                checked={filter.preset === preset}
                onChange={() => update({ preset })}
                className="sr-only"
              />
              <span
                aria-hidden
                className="grid place-items-center"
                style={{ width: THUMBNAIL, height: THUMBNAIL }}
              >
                {thumbnail && (
                  <PageCanvas
                    source={page.source}
                    view={{
                      ...viewOf(page.edits),
                      filter: { preset, brightness: 0, contrast: 0 },
                      scan: DEFAULT_EDITS.scan,
                    }}
                    width={thumbnail.width}
                    height={thumbnail.height}
                    label=""
                    className="rounded-sm ring-1 ring-border"
                  />
                )}
              </span>
              <span className="font-medium">{t(`filter.presets.${preset}`)}</span>
            </label>
          ))}
        </div>
      </fieldset>

      <Slider
        id="filter-brightness"
        label={t('filter.brightness')}
        min={-100}
        max={100}
        value={filter.brightness}
        onChange={(brightness) => update({ brightness }, `brightness:${page.id}`)}
      />
      <Slider
        id="filter-contrast"
        label={t('filter.contrast')}
        min={-100}
        max={100}
        value={filter.contrast}
        onChange={(contrast) => update({ contrast }, `contrast:${page.id}`)}
      />
      <Button
        variant="ghost"
        disabled={filter.brightness === 0 && filter.contrast === 0}
        onClick={() => update({ brightness: 0, contrast: 0 })}
      >
        {t('filter.resetAdjustments')}
      </Button>

      <Button className="w-full" onClick={applyToAll}>
        {t('filter.applyAll')}
      </Button>
    </>
  );
}
