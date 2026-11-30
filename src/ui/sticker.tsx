import type { ReactNode } from 'react';
import { cn } from './cn';

/**
 * A die-cut sticker: Fredoka on a white pill with a soft border, tilted a little. The words
 * live here in the app, never baked into Kuma's art.
 */
export function Sticker({ children, className }: { children: ReactNode; className?: string }) {
  return (
    <span
      className={cn(
        'inline-block rotate-6 rounded-full border-[3px] border-white bg-ember-soft px-3 py-1 font-display text-sm font-bold whitespace-nowrap text-ember-ink shadow-[0_2px_6px_rgb(0_0_0/0.18)]',
        className,
      )}
    >
      {children}
    </span>
  );
}
