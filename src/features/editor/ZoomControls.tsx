import { Minus, Plus } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { Button } from '@/components/ui/Button';
import { cn } from '@/lib/cn';
import { MAX_ZOOM, MIN_ZOOM, stepZoom } from './zoom';
import { setZoom, useZoomStore } from './zoom-store';

export function ZoomControls({ className }: { className?: string }) {
  const { t } = useTranslation();
  const zoom = useZoomStore((state) => state.zoom);
  const percent = Math.round(zoom * 100);

  return (
    <fieldset
      className={cn(
        'flex items-center rounded-full border border-border bg-surface/95 p-0.5 shadow-sm backdrop-blur-sm',
        className,
      )}
    >
      <legend className="sr-only">{t('zoom.label')}</legend>
      <Button
        variant="ghost"
        size="icon"
        className="size-8 rounded-full"
        onClick={() => setZoom(stepZoom(zoom, -1))}
        disabled={zoom <= MIN_ZOOM}
        aria-label={t('zoom.out')}
        title={`${t('zoom.out')} (−)`}
      >
        <Minus aria-hidden />
      </Button>
      <button
        type="button"
        onClick={() => setZoom(1)}
        aria-label={t('zoom.reset', { percent })}
        title={`${t('zoom.fit')} (0)`}
        className="h-8 min-w-12 rounded-full text-center font-medium text-xs tabular-nums hover:bg-surface-muted pointer-coarse:h-11"
      >
        {percent}%
      </button>
      <Button
        variant="ghost"
        size="icon"
        className="size-8 rounded-full"
        onClick={() => setZoom(stepZoom(zoom, 1))}
        disabled={zoom >= MAX_ZOOM}
        aria-label={t('zoom.in')}
        title={`${t('zoom.in')} (+)`}
      >
        <Plus aria-hidden />
      </Button>
    </fieldset>
  );
}
