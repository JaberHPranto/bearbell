import { Link, type LinkProps } from '@tanstack/react-router';
import { motion } from 'motion/react';
import { spring } from './motion';

export type Segment = { to: LinkProps['to']; label: string; exact?: boolean };

/**
 * Sub-page tabs (Stats | History, Week | Routines | Exercises). The highlight slides to the
 * active tab, and the page below slides in the direction you moved (src/app/transitions.ts).
 */
export function SegmentedNav({
  id,
  label,
  items,
}: {
  id: string;
  label: string;
  items: Segment[];
}) {
  return (
    <nav aria-label={label} className="vt-section-tabs flex gap-1 rounded-2xl bg-sub p-1">
      {items.map((item) => (
        <Link
          key={item.label}
          to={item.to}
          activeOptions={{ exact: item.exact ?? false }}
          className="relative flex min-h-11 flex-1 items-center justify-center rounded-xl text-sm font-extrabold text-muted transition-colors duration-200 data-[status=active]:text-ink"
        >
          {({ isActive }) => (
            <>
              {isActive && (
                <motion.span
                  layoutId={`segment-${id}`}
                  transition={spring.snappy}
                  aria-hidden
                  className="absolute inset-0 rounded-xl bg-surface shadow-card"
                />
              )}
              <span className="relative">{item.label}</span>
            </>
          )}
        </Link>
      ))}
    </nav>
  );
}
