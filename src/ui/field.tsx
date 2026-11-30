import { Field as BaseField } from '@base-ui/react/field';
import type { InputHTMLAttributes, ReactNode } from 'react';
import { cn } from './cn';

export const inputClass =
  'h-12 w-full rounded-tile border border-line bg-bg px-4 text-base font-bold text-ink outline-none placeholder:text-muted focus:border-ember aria-invalid:border-danger';

type TextFieldProps = Omit<InputHTMLAttributes<HTMLInputElement>, 'onChange'> & {
  label: string;
  value: string;
  onValueChange: (value: string) => void;
  error?: string | null;
  hint?: ReactNode;
};

/** Labelled text input; the label, hint and error are wired for screen readers by Base UI. */
export function TextField({
  label,
  value,
  onValueChange,
  error,
  hint,
  className,
  ...input
}: TextFieldProps) {
  return (
    <BaseField.Root invalid={!!error} className="flex flex-col gap-1.5">
      <BaseField.Label className="text-xs font-extrabold tracking-wide text-muted uppercase">
        {label}
      </BaseField.Label>
      <BaseField.Control
        value={value}
        onValueChange={(v) => onValueChange(String(v))}
        className={cn(inputClass, className)}
        {...input}
      />
      {hint && !error && (
        <BaseField.Description className="text-xs font-bold text-muted">
          {hint}
        </BaseField.Description>
      )}
      {error && (
        <BaseField.Error match className="text-sm font-bold text-danger">
          {error}
        </BaseField.Error>
      )}
    </BaseField.Root>
  );
}
