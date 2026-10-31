import { LoaderCircle, WandSparkles } from 'lucide-react';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Button } from '@/components/ui/Button';
import { showToast } from '@/components/ui/toast-store';
import { useDocumentStore } from '@/core/document/store';
import type { Page } from '@/core/document/types';
import { detectPageEdges } from './detect-edges';

export function PerspectivePanel({ page }: { page: Page }) {
  const { t } = useTranslation();
  const updateEdits = useDocumentStore((state) => state.updateEdits);
  const [detecting, setDetecting] = useState(false);

  async function detect() {
    setDetecting(true);
    try {
      const quad = await detectPageEdges(page);
      if (quad) {
        updateEdits([page.id], (edits) => {
          edits.quad = quad;
        });
      } else {
        showToast('info', t('perspective.notFound'));
      }
    } catch (error) {
      console.error('Edge detection failed', error);
      showToast('error', t('perspective.failed'));
    } finally {
      setDetecting(false);
    }
  }

  return (
    <>
      <Button variant="primary" className="w-full" disabled={detecting} onClick={detect}>
        {detecting ? (
          <LoaderCircle aria-hidden className="animate-spin" />
        ) : (
          <WandSparkles aria-hidden />
        )}
        {t('perspective.detect')}
      </Button>
      <p className="text-muted-foreground text-sm">{t('perspective.hint')}</p>
      <Button
        className="w-full"
        disabled={!page.edits.quad}
        onClick={() =>
          updateEdits([page.id], (edits) => {
            edits.quad = undefined;
          })
        }
      >
        {t('perspective.reset')}
      </Button>
    </>
  );
}
