import { ImageUp, PenLine, Save, X } from 'lucide-react';
import { useCallback, useEffect, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Button } from '@/components/ui/Button';
import { showToast } from '@/components/ui/toast-store';
import { getAsset, registerAsset } from '@/core/document/assets';
import type { ImageAnnotation, Page } from '@/core/document/types';
import { useAnnotateStore } from '@/features/annotate/annotate-store';
import { updateAnnotation } from '@/features/annotate/annotation-commands';
import { Slider } from '@/features/tools/Slider';
import {
  deleteSignature,
  listSignatures,
  MAX_SAVED_SIGNATURES,
  type SavedSignature,
  saveSignature,
} from '@/lib/signature-store';
import { cutOutSignature, DEFAULT_THRESHOLD } from './cut-out';
import { insertImage } from './insert-image';
import { SignaturePad } from './SignaturePad';

export function SignaturePanel({ page }: { page: Page }) {
  const { t } = useTranslation();
  const fileRef = useRef<HTMLInputElement>(null);
  const [padOpen, setPadOpen] = useState(false);
  const [saved, setSaved] = useState<SavedSignature[]>([]);
  const [urls, setUrls] = useState<Record<string, string>>({});
  const selectedId = useAnnotateStore((state) => state.selectedId);
  const selected = page.edits.annotations.find(
    (a): a is ImageAnnotation => a.id === selectedId && a.kind === 'image',
  );
  const selectedAsset = selected && getAsset(selected.assetId);
  const latestCutOut = useRef(0);

  const reload = useCallback(async () => {
    try {
      setSaved(await listSignatures());
    } catch {
      // Storage can be unavailable (private mode); saving simply stays off.
      setSaved([]);
    }
  }, []);

  useEffect(() => {
    void reload();
  }, [reload]);

  // Object URLs for the thumbnails, released when the list changes.
  useEffect(() => {
    const next = Object.fromEntries(saved.map((s) => [s.id, URL.createObjectURL(s.png)]));
    setUrls(next);
    return () => {
      for (const url of Object.values(next)) URL.revokeObjectURL(url);
    };
  }, [saved]);

  async function keep(png: Blob) {
    try {
      const result = await saveSignature(png);
      if (result === 'full') {
        showToast('warning', t('signature.full', { count: MAX_SAVED_SIGNATURES }));
      } else {
        await reload();
      }
    } catch {
      showToast('error', t('signature.saveFailed'));
    }
  }

  async function onUpload(file: File) {
    const png = await cutOutSignature(file, DEFAULT_THRESHOLD);
    if (!png) {
      showToast('info', t('signature.nothingFound'));
      return;
    }
    await insertImage(page, png, { original: file, threshold: DEFAULT_THRESHOLD });
  }

  /** Redoes the cut-out from the original photo; only the newest slider value lands. */
  async function changeThreshold(annotation: ImageAnnotation, threshold: number) {
    const original = getAsset(annotation.assetId)?.original;
    if (!original) return;
    const request = ++latestCutOut.current;
    const png = await cutOutSignature(original, threshold);
    if (!png || request !== latestCutOut.current) return;
    const asset = await registerAsset(png, { original, threshold });
    updateAnnotation(
      page.id,
      annotation.id,
      (a) => {
        const image = a as ImageAnnotation;
        // Keep the width; the new crop may have another shape. The stored height already folds
        // in the page's aspect, so swap only the image ratio.
        const previous = getAsset(image.assetId);
        const oldRatio = previous ? previous.height / previous.width : asset.height / asset.width;
        const height = (image.height / oldRatio) * (asset.height / asset.width);
        return { ...image, assetId: asset.id, height };
      },
      `threshold:${annotation.id}`,
    );
  }

  return (
    <>
      <div className="grid gap-2">
        <Button variant="primary" onClick={() => setPadOpen(true)}>
          <PenLine aria-hidden />
          {t('signature.draw')}
        </Button>
        <Button onClick={() => fileRef.current?.click()}>
          <ImageUp aria-hidden />
          {t('signature.upload')}
        </Button>
        <input
          ref={fileRef}
          type="file"
          accept="image/png,image/jpeg,image/webp"
          hidden
          tabIndex={-1}
          onChange={(event) => {
            const file = event.currentTarget.files?.[0];
            event.currentTarget.value = '';
            if (file) void onUpload(file);
          }}
        />
      </div>
      <p className="text-muted-foreground text-xs">{t('signature.hint')}</p>

      {selected && selectedAsset?.original && (
        <Slider
          id="signature-threshold"
          label={t('signature.threshold')}
          min={120}
          max={250}
          value={selectedAsset.threshold ?? DEFAULT_THRESHOLD}
          hint={t('signature.thresholdHint')}
          onChange={(value) => void changeThreshold(selected, value)}
        />
      )}
      {selected && selectedAsset && (
        <Button className="w-full" onClick={() => void keep(selectedAsset.png)}>
          <Save aria-hidden />
          {t('signature.save')}
        </Button>
      )}

      <section aria-labelledby="saved-signatures">
        <h3 id="saved-signatures" className="mb-1.5 font-medium text-sm">
          {t('signature.saved', { count: saved.length, max: MAX_SAVED_SIGNATURES })}
        </h3>
        {saved.length === 0 ? (
          <p className="text-muted-foreground text-xs">{t('signature.noneSaved')}</p>
        ) : (
          <ul className="grid grid-cols-2 gap-2">
            {saved.map((signature, index) => (
              <li key={signature.id} className="relative">
                <button
                  type="button"
                  onClick={() => void insertImage(page, signature.png)}
                  aria-label={t('signature.insertSaved', { number: index + 1 })}
                  className="grid h-16 w-full place-items-center rounded-lg border border-border bg-white p-1.5 hover:border-accent"
                >
                  {urls[signature.id] && (
                    <img src={urls[signature.id]} alt="" className="max-h-full max-w-full" />
                  )}
                </button>
                <button
                  type="button"
                  onClick={async () => {
                    await deleteSignature(signature.id);
                    await reload();
                  }}
                  aria-label={t('signature.deleteSaved', { number: index + 1 })}
                  className="absolute -top-2 -right-2 grid size-6 place-items-center rounded-full border border-border bg-surface text-muted-foreground shadow-sm hover:text-danger"
                >
                  <X aria-hidden className="size-3.5" />
                </button>
              </li>
            ))}
          </ul>
        )}
      </section>
      <p className="text-muted-foreground text-xs">{t('signature.legal')}</p>

      <SignaturePad
        open={padOpen}
        onClose={() => setPadOpen(false)}
        onDone={async (drawing, keepIt) => {
          setPadOpen(false);
          const png = await cutOutSignature(drawing, 250);
          if (!png) return;
          await insertImage(page, png);
          if (keepIt) await keep(png);
        }}
      />
    </>
  );
}
