import { useTranslation } from 'react-i18next';
import type { Page } from '@/core/document/types';
import { useToolStore } from '@/features/tools/tool-store';
import { cn } from '@/lib/cn';
import { canCompareWith, hasVisibleEdits, setOriginal, useCompareStore } from './compare-store';

/** Switches the page between how it was uploaded and how it looks now (PRD UX principle 4). */
export function CompareToggle({ page, className }: { page: Page; className?: string }) {
  const { t } = useTranslation();
  const original = useCompareStore((state) => state.original);
  const tool = useToolStore((state) => state.active);
  const toolAllows = canCompareWith(tool);
  const enabled = toolAllows && hasVisibleEdits(page.edits);
  const showingOriginal = enabled && original;

  const hint = enabled
    ? `${t('compare.label')} (B)`
    : t(toolAllows ? 'compare.unedited' : 'compare.unavailable');

  return (
    <fieldset
      disabled={!enabled}
      title={hint}
      className={cn(
        'flex gap-0.5 rounded-full border border-border bg-surface/95 p-0.5 shadow-sm backdrop-blur-sm disabled:opacity-60',
        className,
      )}
    >
      <legend className="sr-only">{t('compare.label')}</legend>
      {([true, false] as const).map((before) => (
        <button
          key={String(before)}
          type="button"
          aria-pressed={showingOriginal === before}
          onClick={() => setOriginal(before)}
          className={cn(
            'h-8 rounded-full px-3 font-medium text-muted-foreground text-xs transition-colors pointer-coarse:h-11',
            'enabled:hover:text-foreground aria-pressed:bg-accent-soft aria-pressed:text-accent',
          )}
        >
          {t(before ? 'compare.before' : 'compare.after')}
        </button>
      ))}
    </fieldset>
  );
}
