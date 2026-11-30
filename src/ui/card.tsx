import type { HTMLAttributes } from 'react';
import { cn } from './cn';

/** Light theme: soft warm shadow. Dark theme: border only (the token turns the shadow off). */
export function Card({ className, ...props }: HTMLAttributes<HTMLElement>) {
  return (
    <section
      className={cn('rounded-card border border-line bg-surface p-4 shadow-card', className)}
      {...props}
    />
  );
}
