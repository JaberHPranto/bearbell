import type { ButtonHTMLAttributes } from 'react';

// Temporary until shadcn/ui (Base UI) is added in M1. Text on ember is always ink, never white.
const variants = {
  primary:
    'bg-ember text-[#2e211b] shadow-[0_4px_0_var(--ember-shadow)] active:translate-y-[2px] active:shadow-[0_2px_0_var(--ember-shadow)]',
  secondary: 'bg-surface text-ink border border-line',
  ghost: 'bg-transparent text-ember-ink',
} as const;

type ButtonProps = ButtonHTMLAttributes<HTMLButtonElement> & {
  variant?: keyof typeof variants;
};

export function Button({
  variant = 'primary',
  className = '',
  type = 'button',
  ...props
}: ButtonProps) {
  return (
    <button
      type={type}
      className={`inline-flex min-h-12 items-center justify-center gap-2 rounded-button px-5 text-base font-extrabold transition disabled:opacity-50 ${variants[variant]} ${className}`}
      {...props}
    />
  );
}
