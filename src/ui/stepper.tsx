import { MinusSignIcon, PlusSignIcon } from '@hugeicons/core-free-icons';
import { useId } from 'react';
import { Icon } from './icon';

type StepperProps = {
  label: string;
  value: number;
  /** Shown instead of the bare number, e.g. "2 kg". */
  display?: string;
  canDecrement: boolean;
  canIncrement: boolean;
  onStep: (by: -1 | 1) => void;
};

/** − value + with 44 px buttons; the value is announced politely when it changes. */
export function Stepper({
  label,
  value,
  display,
  canDecrement,
  canIncrement,
  onStep,
}: StepperProps) {
  const labelId = useId();
  const button =
    'flex size-11 items-center justify-center rounded-xl border border-line bg-surface text-ink active:bg-sub disabled:opacity-40';
  return (
    <fieldset aria-labelledby={labelId} className="flex items-center justify-between gap-3">
      <span id={labelId} className="text-sm font-extrabold">
        {label}
      </span>
      <div className="flex items-center gap-2">
        <button
          type="button"
          className={button}
          aria-label={`Fewer: ${label}`}
          disabled={!canDecrement}
          onClick={() => onStep(-1)}
        >
          <Icon icon={MinusSignIcon} size={18} strokeWidth={2.4} />
        </button>
        <output aria-live="polite" className="min-w-8 text-center font-display text-xl font-bold">
          {display ?? value}
        </output>
        <button
          type="button"
          className={button}
          aria-label={`More: ${label}`}
          disabled={!canIncrement}
          onClick={() => onStep(1)}
        >
          <Icon icon={PlusSignIcon} size={18} strokeWidth={2.4} />
        </button>
      </div>
    </fieldset>
  );
}
