import { RotateCcw, RotateCw } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { Button } from '@/components/ui/Button';
import { showToast } from '@/components/ui/toast-store';
import { useDocumentStore } from '@/core/document/store';
import type { Page } from '@/core/document/types';
import { addTurns, rotateQuad } from '@/core/geometry/quad';

export function RotatePanel({ page }: { page: Page }) {
  const { t, i18n } = useTranslation();
  const updateEdits = useDocumentStore((state) => state.updateEdits);
  const pageCount = useDocumentStore((state) => state.doc.pages.length);
  const { straighten } = page.edits;

  function turn(turns: number) {
    updateEdits([page.id], (edits) => {
      edits.rotation = addTurns(edits.rotation, turns);
      // Keep an existing crop on the same content.
      if (edits.quad) edits.quad = rotateQuad(edits.quad, turns);
    });
  }

  function setStraighten(value: number) {
    updateEdits(
      [page.id],
      (edits) => {
        edits.straighten = value;
      },
      { coalesce: `straighten:${page.id}` },
    );
  }

  function matchAllPages() {
    const target = page.edits.rotation;
    const ids = useDocumentStore.getState().doc.pages.map((p) => p.id);
    updateEdits(ids, (edits) => {
      const turns = (target - edits.rotation) / 90;
      if (edits.quad) edits.quad = rotateQuad(edits.quad, turns);
      edits.rotation = target;
    });
    showToast('info', t('rotate.matched', { count: ids.length }));
  }

  return (
    <>
      <div className="grid grid-cols-2 gap-2">
        <Button onClick={() => turn(-1)}>
          <RotateCcw aria-hidden />
          {t('rotate.left')}
        </Button>
        <Button onClick={() => turn(1)}>
          <RotateCw aria-hidden />
          {t('rotate.right')}
        </Button>
      </div>

      <div>
        <div className="mb-1.5 flex items-baseline justify-between">
          <label htmlFor="straighten" className="font-medium text-sm">
            {t('rotate.straighten')}
          </label>
          <output htmlFor="straighten" className="text-muted-foreground text-sm tabular-nums">
            {new Intl.NumberFormat(i18n.language, { maximumFractionDigits: 1 }).format(straighten)}°
          </output>
        </div>
        <input
          id="straighten"
          type="range"
          min={-45}
          max={45}
          step={0.5}
          value={straighten}
          onChange={(event) => setStraighten(Number(event.currentTarget.value))}
          className="w-full accent-accent pointer-coarse:h-11"
        />
        <p className="mt-1 text-muted-foreground text-xs">{t('rotate.straightenHint')}</p>
        <Button
          variant="ghost"
          className="mt-2"
          disabled={straighten === 0}
          onClick={() => setStraighten(0)}
        >
          {t('rotate.resetStraighten')}
        </Button>
      </div>

      {pageCount > 1 && (
        <Button className="w-full" onClick={matchAllPages}>
          {t('rotate.matchAll')}
        </Button>
      )}
    </>
  );
}
