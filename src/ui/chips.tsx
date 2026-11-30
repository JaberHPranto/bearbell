import { Toggle } from '@base-ui/react/toggle';
import { ToggleGroup } from '@base-ui/react/toggle-group';
import { cn } from './cn';

export type ChipOption<V extends string> = { value: V; label: string };

const chipClass =
  'min-h-10 whitespace-nowrap rounded-full border border-line bg-surface px-3.5 text-[13px] font-extrabold text-ink transition outline-none focus-visible:outline-3 focus-visible:outline-ember data-pressed:border-ember data-pressed:bg-ember data-pressed:text-[#2e211b]';

type BaseProps<V extends string> = {
  label: string;
  options: readonly ChipOption<V>[];
  className?: string;
  /** Scroll horizontally on one line instead of wrapping. */
  scroll?: boolean;
};

const groupClass = (scroll: boolean | undefined, className?: string) =>
  cn(
    'flex gap-1.5',
    scroll ? '-mx-4 overflow-x-auto px-4 pb-1 [scrollbar-width:none]' : 'flex-wrap',
    className,
  );

/** Pick exactly one. */
export function ChoiceChips<V extends string>({
  label,
  options,
  value,
  onChange,
  className,
  scroll,
}: BaseProps<V> & { value: V; onChange: (value: V) => void }) {
  return (
    <ToggleGroup
      aria-label={label}
      value={[value]}
      onValueChange={(next) => {
        const picked = next[0] as V | undefined;
        if (picked) onChange(picked); // ignore un-pressing the current one
      }}
      className={groupClass(scroll, className)}
    >
      {options.map((o) => (
        <Toggle key={o.value} value={o.value} className={chipClass}>
          {o.label}
        </Toggle>
      ))}
    </ToggleGroup>
  );
}

/** Pick any number. */
export function MultiChips<V extends string>({
  label,
  options,
  value,
  onChange,
  className,
  scroll,
}: BaseProps<V> & { value: readonly V[]; onChange: (value: V[]) => void }) {
  return (
    <ToggleGroup
      aria-label={label}
      multiple
      value={[...value]}
      onValueChange={(next) => onChange(next as V[])}
      className={groupClass(scroll, className)}
    >
      {options.map((o) => (
        <Toggle key={o.value} value={o.value} className={chipClass}>
          {o.label}
        </Toggle>
      ))}
    </ToggleGroup>
  );
}
