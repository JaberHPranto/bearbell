import type { Transition, Variants } from 'motion/react';

/** Shared motion tokens so every screen moves the same way. */
export const spring = {
  /** Taps, toggles, the tab pill. */
  snappy: { type: 'spring', stiffness: 520, damping: 34, mass: 0.7 },
  /** Cards and sheets settling in. */
  soft: { type: 'spring', stiffness: 260, damping: 28 },
} satisfies Record<string, Transition>;

/** A list whose children rise in one after another (pair with `riseItem`). */
export const staggerList: Variants = {
  hidden: {},
  show: { transition: { staggerChildren: 0.05, delayChildren: 0.02 } },
};

export const riseItem: Variants = {
  hidden: { opacity: 0, y: 12 },
  show: { opacity: 1, y: 0, transition: spring.soft },
};
