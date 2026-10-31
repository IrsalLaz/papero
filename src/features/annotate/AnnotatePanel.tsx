import {
  Eraser,
  Highlighter,
  type LucideIcon,
  MousePointer2,
  PenLine,
  Trash2,
  Type,
} from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { Button } from '@/components/ui/Button';
import { SegmentedControl } from '@/components/ui/SegmentedControl';
import { measureText } from '@/core/annotate/draw-canvas';
import type { AnnotationFont, Page, TextAnnotation } from '@/core/document/types';
import { editedSize } from '@/core/geometry/quad';
import { Slider } from '@/features/tools/Slider';
import { cn } from '@/lib/cn';
import {
  type AnnotateMode,
  HIGHLIGHT_COLORS,
  INK_COLORS,
  type NamedColor,
  setAnnotateMode,
  useAnnotateStore,
} from './annotate-store';
import { removeAnnotation, updateAnnotation } from './annotation-commands';

const MODES: readonly { mode: AnnotateMode; icon: LucideIcon }[] = [
  { mode: 'select', icon: MousePointer2 },
  { mode: 'text', icon: Type },
  { mode: 'pen', icon: PenLine },
  { mode: 'highlighter', icon: Highlighter },
  { mode: 'whiteout', icon: Eraser },
];

/** Font sizes and stroke widths are stored as shares of the page width; sliders show 1/1000s. */
const PER_MILLE = 1000;

export function AnnotatePanel({ page }: { page: Page }) {
  const { t } = useTranslation();
  const store = useAnnotateStore();
  const selected = page.edits.annotations.find((a) => a.id === store.selectedId);
  const selectedText = selected?.kind === 'text' ? selected : undefined;
  const size = editedSize(page.source, page.edits);
  const aspect = size.width / size.height;
  const showText = store.mode === 'text' || selectedText !== undefined;

  /** Text style changes go to the selected text, or become the default for new text. */
  function setTextStyle(patch: Partial<Pick<TextAnnotation, 'font' | 'size' | 'color' | 'align'>>) {
    useAnnotateStore.setState({
      ...(patch.font && { font: patch.font }),
      ...(patch.size && { fontSize: patch.size }),
      ...(patch.color && { inkColor: patch.color }),
      ...(patch.align && { align: patch.align }),
    });
    if (!selectedText) return;
    updateAnnotation(
      page.id,
      selectedText.id,
      (a) => {
        const next = { ...(a as TextAnnotation), ...patch };
        return { ...next, ...measureText(next, aspect) };
      },
      `style:${selectedText.id}`,
    );
  }

  return (
    <>
      <div role="toolbar" aria-label={t('annotate.modes')} className="grid grid-cols-5 gap-1">
        {MODES.map(({ mode, icon: Icon }) => (
          <button
            key={mode}
            type="button"
            aria-pressed={store.mode === mode}
            onClick={() => setAnnotateMode(mode)}
            className="flex flex-col items-center gap-0.5 rounded-lg px-1 py-1.5 text-muted-foreground text-xs hover:bg-surface-muted aria-pressed:bg-accent-soft aria-pressed:text-accent"
          >
            <Icon aria-hidden className="size-5" />
            {t(`annotate.mode.${mode}`)}
          </button>
        ))}
      </div>
      <p className="text-muted-foreground text-sm">{t(`annotate.hints.${store.mode}`)}</p>

      {store.mode === 'pen' && (
        <>
          <ColorSwatches
            name="ink-color"
            legend={t('annotate.color')}
            colors={INK_COLORS}
            value={store.inkColor}
            onChange={(inkColor) => useAnnotateStore.setState({ inkColor })}
          />
          <Slider
            id="pen-width"
            label={t('annotate.thickness')}
            min={1}
            max={12}
            value={Math.round(store.penWidth * PER_MILLE)}
            onChange={(value) => useAnnotateStore.setState({ penWidth: value / PER_MILLE })}
          />
        </>
      )}

      {store.mode === 'highlighter' && (
        <>
          <ColorSwatches
            name="highlight-color"
            legend={t('annotate.color')}
            colors={HIGHLIGHT_COLORS}
            value={store.highlightColor}
            onChange={(highlightColor) => useAnnotateStore.setState({ highlightColor })}
          />
          <Slider
            id="highlight-width"
            label={t('annotate.thickness')}
            min={8}
            max={40}
            value={Math.round(store.highlightWidth * PER_MILLE)}
            onChange={(value) => useAnnotateStore.setState({ highlightWidth: value / PER_MILLE })}
          />
        </>
      )}

      {showText && (
        <>
          <SegmentedControl
            name="text-font"
            legend={t('annotate.font')}
            value={selectedText?.font ?? store.font}
            options={(['sans', 'serif', 'hand'] as const).map((font: AnnotationFont) => ({
              value: font,
              label: t(`annotate.fonts.${font}`),
            }))}
            onChange={(font) => setTextStyle({ font })}
          />
          <Slider
            id="text-size"
            label={t('annotate.size')}
            min={10}
            max={80}
            value={Math.round((selectedText?.size ?? store.fontSize) * PER_MILLE)}
            onChange={(value) => setTextStyle({ size: value / PER_MILLE })}
          />
          <ColorSwatches
            name="text-color"
            legend={t('annotate.color')}
            colors={INK_COLORS}
            value={selectedText?.color ?? store.inkColor}
            onChange={(color) => setTextStyle({ color })}
          />
          <SegmentedControl
            name="text-align"
            legend={t('annotate.align')}
            value={selectedText?.align ?? store.align}
            options={(['left', 'center', 'right'] as const).map((align) => ({
              value: align,
              label: t(`annotate.aligns.${align}`),
            }))}
            onChange={(align) => setTextStyle({ align })}
          />
        </>
      )}

      {selected && (
        <Button
          variant="danger"
          className="w-full"
          onClick={() => removeAnnotation(page.id, selected.id)}
        >
          <Trash2 aria-hidden />
          {t('annotate.delete')}
        </Button>
      )}
    </>
  );
}

interface ColorSwatchesProps {
  name: string;
  legend: string;
  colors: readonly NamedColor[];
  value: string;
  onChange: (color: string) => void;
}

function ColorSwatches({ name, legend, colors, value, onChange }: ColorSwatchesProps) {
  const { t } = useTranslation();
  return (
    <fieldset>
      <legend className="mb-1.5 font-medium text-sm">{legend}</legend>
      <div className="flex gap-2">
        {colors.map((color) => (
          <label
            key={color.value}
            className={cn(
              'grid size-9 cursor-pointer place-items-center rounded-full ring-offset-2 ring-offset-surface pointer-coarse:size-11',
              'has-checked:ring-2 has-checked:ring-accent has-focus-visible:outline-2 has-focus-visible:outline-accent',
            )}
          >
            <input
              type="radio"
              name={name}
              checked={value === color.value}
              onChange={() => onChange(color.value)}
              aria-label={t(`annotate.colors.${color.name}`)}
              className="sr-only"
            />
            <span
              aria-hidden
              className="size-7 rounded-full border border-black/10"
              style={{ background: color.value }}
            />
          </label>
        ))}
      </div>
    </fieldset>
  );
}
