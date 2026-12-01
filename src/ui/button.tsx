import { cva, type VariantProps } from 'class-variance-authority';
import type { ButtonHTMLAttributes } from 'react';
import { cn } from './cn';

export const buttonVariants = cva(
  'inline-flex shrink-0 select-none items-center justify-center gap-2 font-extrabold transition duration-150 active:scale-[0.97] outline-none focus-visible:outline-3 focus-visible:outline-ember disabled:pointer-events-none disabled:opacity-50',
  {
    variants: {
      variant: {
        // Text on ember is always ink, never white.
        primary:
          'bg-ember text-[#2e211b] shadow-[0_4px_0_var(--ember-shadow)] active:translate-y-[2px] active:shadow-[0_2px_0_var(--ember-shadow)]',
        secondary: 'border border-line bg-surface text-ink active:bg-sub',
        soft: 'bg-ember-soft text-ember-ink active:brightness-95',
        ghost: 'bg-transparent text-ember-ink active:bg-sub',
        danger: 'border border-line bg-surface text-danger active:bg-sub',
      },
      size: {
        sm: 'min-h-11 rounded-xl px-3 text-sm',
        md: 'min-h-12 rounded-button px-5 text-base',
        lg: 'min-h-14 rounded-button px-6 text-[17px]',
        icon: 'size-11 rounded-xl',
      },
    },
    defaultVariants: { variant: 'primary', size: 'md' },
  },
);

type ButtonProps = ButtonHTMLAttributes<HTMLButtonElement> & VariantProps<typeof buttonVariants>;

export function Button({ variant, size, className, type = 'button', ...props }: ButtonProps) {
  return (
    <button type={type} className={cn(buttonVariants({ variant, size }), className)} {...props} />
  );
}
