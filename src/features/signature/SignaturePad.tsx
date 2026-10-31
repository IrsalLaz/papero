import { type PointerEvent, useEffect, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Button } from '@/components/ui/Button';
import { cn } from '@/lib/cn';

const PEN_COLORS = [
  { value: '#111827', name: 'black' },
  { value: '#1d4ed8', name: 'blue' },
] as const;
const PAD_WIDTH = 560;
const PAD_HEIGHT = 220;

interface SignaturePadProps {
  open: boolean;
  onClose: () => void;
  /** The drawing as a PNG on a transparent background; `keep` asks to save it on this device. */
  onDone: (png: Blob, keep: boolean) => void;
}

/** A dialog to draw a signature with finger, pen or mouse. */
export function SignaturePad({ open, onClose, onDone }: SignaturePadProps) {
  const { t } = useTranslation();
  const dialogRef = useRef<HTMLDialogElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const last = useRef<{ x: number; y: number } | null>(null);
  const [empty, setEmpty] = useState(true);
  const [color, setColor] = useState<string>(PEN_COLORS[0].value);
  const [keep, setKeep] = useState(true);

  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;
    if (open && !dialog.open) {
      // Start every signature on a blank pad.
      const canvas = canvasRef.current;
      canvas?.getContext('2d')?.clearRect(0, 0, canvas.width, canvas.height);
      setEmpty(true);
      dialog.showModal();
    } else if (!open && dialog.open) {
      dialog.close();
    }
  }, [open]);

  function context() {
    const canvas = canvasRef.current;
    const ctx = canvas?.getContext('2d');
    if (!canvas || !ctx) return null;
    return { canvas, ctx };
  }

  function clear() {
    const pad = context();
    pad?.ctx.clearRect(0, 0, pad.canvas.width, pad.canvas.height);
    setEmpty(true);
  }

  function position(event: PointerEvent<HTMLCanvasElement>) {
    const rect = event.currentTarget.getBoundingClientRect();
    return {
      x: ((event.clientX - rect.left) / rect.width) * event.currentTarget.width,
      y: ((event.clientY - rect.top) / rect.height) * event.currentTarget.height,
    };
  }

  function onPointerDown(event: PointerEvent<HTMLCanvasElement>) {
    event.currentTarget.setPointerCapture(event.pointerId);
    last.current = position(event);
    onPointerMove(event);
  }

  function onPointerMove(event: PointerEvent<HTMLCanvasElement>) {
    const pad = context();
    if (!pad || !last.current) return;
    const point = position(event);
    // Pen pressure where available, so strokes thin out like real ink.
    const pressure = event.pressure > 0 && event.pointerType === 'pen' ? event.pressure : 0.5;
    pad.ctx.strokeStyle = color;
    pad.ctx.lineWidth = 2 + pressure * 4;
    pad.ctx.lineCap = 'round';
    pad.ctx.lineJoin = 'round';
    pad.ctx.beginPath();
    pad.ctx.moveTo(last.current.x, last.current.y);
    pad.ctx.lineTo(point.x, point.y);
    pad.ctx.stroke();
    last.current = point;
    setEmpty(false);
  }

  function finish() {
    canvasRef.current?.toBlob((png) => {
      if (png) onDone(png, keep);
    }, 'image/png');
  }

  return (
    <dialog
      ref={dialogRef}
      aria-labelledby="signature-title"
      onCancel={(event) => {
        event.preventDefault();
        onClose();
      }}
      className="m-auto w-[min(38rem,calc(100%-2rem))] rounded-2xl border border-border bg-surface p-5 text-foreground shadow-xl backdrop:bg-black/40"
    >
      <h2 id="signature-title" className="font-semibold text-lg">
        {t('signature.padTitle')}
      </h2>
      <p className="mt-1 text-muted-foreground text-sm">{t('signature.padHint')}</p>

      <canvas
        ref={canvasRef}
        width={PAD_WIDTH * 2}
        height={PAD_HEIGHT * 2}
        aria-label={t('signature.padCanvas')}
        role="img"
        onPointerDown={onPointerDown}
        onPointerMove={(event) => last.current && onPointerMove(event)}
        onPointerUp={() => {
          last.current = null;
        }}
        onPointerCancel={() => {
          last.current = null;
        }}
        className="mt-4 aspect-56/22 w-full touch-none rounded-xl border-2 border-border border-dashed bg-white"
      />

      <div className="mt-3 flex flex-wrap items-center gap-3">
        <fieldset className="flex items-center gap-2">
          <legend className="sr-only">{t('annotate.color')}</legend>
          {PEN_COLORS.map((pen) => (
            <label
              key={pen.value}
              className={cn(
                'grid size-9 cursor-pointer place-items-center rounded-full ring-offset-2 ring-offset-surface',
                'has-checked:ring-2 has-checked:ring-accent has-focus-visible:outline-2',
              )}
            >
              <input
                type="radio"
                name="signature-color"
                checked={color === pen.value}
                onChange={() => setColor(pen.value)}
                aria-label={t(`annotate.colors.${pen.name}`)}
                className="sr-only"
              />
              <span aria-hidden className="size-7 rounded-full" style={{ background: pen.value }} />
            </label>
          ))}
        </fieldset>
        <Button variant="ghost" onClick={clear} disabled={empty}>
          {t('signature.clear')}
        </Button>
        <label className="ml-auto flex items-center gap-2 text-sm pointer-coarse:min-h-11">
          <input
            type="checkbox"
            checked={keep}
            onChange={(event) => setKeep(event.currentTarget.checked)}
            className="size-4 accent-accent"
          />
          {t('signature.keep')}
        </label>
      </div>

      <div className="mt-5 flex justify-end gap-2">
        <Button onClick={onClose}>{t('common.cancel')}</Button>
        <Button variant="primary" disabled={empty} onClick={finish}>
          {t('signature.use')}
        </Button>
      </div>
    </dialog>
  );
}
