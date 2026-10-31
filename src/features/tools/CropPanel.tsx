import { useTranslation } from 'react-i18next';
import { Button } from '@/components/ui/Button';
import { SegmentedControl } from '@/components/ui/SegmentedControl';
import { useDocumentStore } from '@/core/document/store';
import type { Page } from '@/core/document/types';
import { rotatedSize } from '@/core/geometry/quad';
import { centeredCrop } from './quad-editing';
import { type CropAspect, cropAspectFor, useToolStore } from './tool-store';

export function CropPanel({ page }: { page: Page }) {
  const { t } = useTranslation();
  const updateEdits = useDocumentStore((state) => state.updateEdits);
  const aspect = useToolStore((state) => state.cropAspect);

  function chooseAspect(next: CropAspect) {
    useToolStore.setState({ cropAspect: next });
    const frame = rotatedSize(page.source, page.edits.rotation);
    const ratio = cropAspectFor(next, frame);
    if (ratio === null) return;
    updateEdits([page.id], (edits) => {
      edits.quad = centeredCrop(ratio, frame);
    });
  }

  return (
    <>
      <SegmentedControl
        name="crop-aspect"
        legend={t('crop.aspect')}
        value={aspect}
        options={[
          { value: 'free', label: t('crop.free') },
          { value: 'a4', label: 'A4' },
          { value: 'f4', label: 'F4' },
          { value: 'square', label: '1:1' },
        ]}
        onChange={chooseAspect}
      />
      <p className="text-muted-foreground text-sm">{t('crop.hint')}</p>
      <Button
        className="w-full"
        disabled={!page.edits.quad}
        onClick={() =>
          updateEdits([page.id], (edits) => {
            edits.quad = undefined;
          })
        }
      >
        {t('crop.reset')}
      </Button>
    </>
  );
}
