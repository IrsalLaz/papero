import type { ComponentType } from 'react';
import { useTranslation } from 'react-i18next';
import { Button } from '@/components/ui/Button';
import type { Page } from '@/core/document/types';
import { AnnotatePanel } from '@/features/annotate/AnnotatePanel';
import { SignaturePanel } from '@/features/signature/SignaturePanel';
import { cn } from '@/lib/cn';
import { CropPanel } from './CropPanel';
import { FilterPanel } from './FilterPanel';
import { LayoutPanel } from './LayoutPanel';
import { PerspectivePanel } from './PerspectivePanel';
import { useSelectedPage } from './page-edits';
import { RotatePanel } from './RotatePanel';
import { ScanPanel } from './ScanPanel';
import { closeTool, type ToolId, useToolStore } from './tool-store';

const PANELS: Partial<Record<ToolId, ComponentType<{ page: Page }>>> = {
  crop: CropPanel,
  perspective: PerspectivePanel,
  rotate: RotatePanel,
  layout: LayoutPanel,
  filter: FilterPanel,
  scan: ScanPanel,
  annotate: AnnotatePanel,
  signature: SignaturePanel,
};

/** Settings for the active tool: a side panel on desktop, a sheet above the tools on phones. */
export function ToolPanel({ className }: { className?: string }) {
  const { t } = useTranslation();
  const active = useToolStore((state) => state.active);
  const page = useSelectedPage();
  const Panel = active ? PANELS[active] : undefined;
  if (!active || !page || !Panel) return null;

  return (
    <aside
      aria-label={t(`tools.${active}`)}
      className={cn(
        'border-border bg-surface max-md:max-h-[45dvh] max-md:overflow-y-auto max-md:border-t md:w-72 md:overflow-y-auto md:border-l',
        className,
      )}
    >
      <div className="flex items-center justify-between gap-2 px-4 pt-3">
        <h2 className="font-semibold">{t(`tools.${active}`)}</h2>
        <Button variant="ghost" onClick={closeTool}>
          {t('tools.done')}
        </Button>
      </div>
      <div className="space-y-5 p-4">
        <Panel page={page} />
      </div>
    </aside>
  );
}
