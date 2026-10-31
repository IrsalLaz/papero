import { cn } from '@/lib/cn';

export interface SegmentedOption<T extends string> {
  value: T;
  label: string;
  hint?: string;
}

interface SegmentedControlProps<T extends string> {
  name: string;
  legend: string;
  value: T;
  options: readonly SegmentedOption<T>[];
  onChange: (value: T) => void;
  className?: string;
}

/** A row of mutually exclusive choices built on native radio buttons, so keyboards just work. */
export function SegmentedControl<T extends string>({
  name,
  legend,
  value,
  options,
  onChange,
  className,
}: SegmentedControlProps<T>) {
  return (
    <fieldset className={className}>
      <legend className="mb-1.5 font-medium text-sm">{legend}</legend>
      <div className="grid auto-cols-fr grid-flow-col gap-1 rounded-lg bg-surface-muted p-1">
        {options.map((option) => (
          <label
            key={option.value}
            className={cn(
              'flex cursor-pointer flex-col items-center justify-center whitespace-nowrap rounded-md px-1.5 py-1.5 text-center text-sm transition-colors pointer-coarse:py-2.5',
              'text-muted-foreground hover:text-foreground',
              'has-checked:bg-surface has-checked:text-foreground has-checked:shadow-sm',
              'has-focus-visible:outline-2 has-focus-visible:outline-accent',
            )}
          >
            <input
              type="radio"
              name={name}
              value={option.value}
              checked={value === option.value}
              onChange={() => onChange(option.value)}
              className="sr-only"
            />
            <span className="font-medium">{option.label}</span>
            {option.hint && <span className="text-xs opacity-80">{option.hint}</span>}
          </label>
        ))}
      </div>
    </fieldset>
  );
}
