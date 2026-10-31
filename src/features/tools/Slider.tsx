import { useTranslation } from 'react-i18next';

interface SliderProps {
  id: string;
  label: string;
  min: number;
  max: number;
  step?: number;
  value: number;
  unit?: string;
  hint?: string;
  onChange: (value: number) => void;
}

/** A labelled native range input with its current value shown, so it works with any input. */
export function Slider({
  id,
  label,
  min,
  max,
  step = 1,
  value,
  unit = '',
  hint,
  onChange,
}: SliderProps) {
  const { i18n } = useTranslation();

  return (
    <div>
      <div className="mb-1.5 flex items-baseline justify-between">
        <label htmlFor={id} className="font-medium text-sm">
          {label}
        </label>
        <output htmlFor={id} className="text-muted-foreground text-sm tabular-nums">
          {new Intl.NumberFormat(i18n.language, { maximumFractionDigits: 1 }).format(value)}
          {unit}
        </output>
      </div>
      <input
        id={id}
        type="range"
        min={min}
        max={max}
        step={step}
        value={value}
        onChange={(event) => onChange(Number(event.currentTarget.value))}
        className="w-full accent-accent pointer-coarse:h-11"
      />
      {hint && <p className="mt-1 text-muted-foreground text-xs">{hint}</p>}
    </div>
  );
}
