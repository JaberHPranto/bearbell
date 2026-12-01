import { AnimatePresence, motion } from 'motion/react';
import { useEffect, useState } from 'react';
import { Kuma } from '@/ui/kuma';
import { spring } from '@/ui/motion';
import { Sticker } from '@/ui/sticker';

const SECONDS = 5;
const R = 46;
const CIRCUMFERENCE = 2 * Math.PI * R;

const buzz = (ms: number) => {
  try {
    navigator.vibrate?.(ms);
  } catch {
    // Some browsers refuse vibration without a recent tap; the countdown works without it.
  }
};

/**
 * Five seconds to get set before a workout: Kuma with his guard up, a draining ring and the
 * count. "Start now" skips it; "Not now" backs out. The workout clock starts when it ends.
 */
export function ReadyCountdown({
  title,
  onGo,
  onCancel,
}: {
  title: string;
  onGo: () => void;
  onCancel: () => void;
}) {
  const [left, setLeft] = useState(SECONDS);

  useEffect(() => {
    if (left <= 0) {
      buzz(120);
      const done = setTimeout(onGo, 650);
      return () => clearTimeout(done);
    }
    buzz(25);
    const tick = setTimeout(() => setLeft((n) => n - 1), 1000);
    return () => clearTimeout(tick);
  }, [left, onGo]);

  return (
    <motion.div
      role="dialog"
      aria-modal="true"
      aria-label={`Starting ${title}`}
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0 }}
      className="fixed inset-0 z-[60] flex flex-col items-center justify-center gap-5 bg-bg/95 px-6 backdrop-blur-md"
    >
      <p className="text-xs font-extrabold tracking-[0.2em] text-muted uppercase">Get ready</p>
      <h1 className="max-w-xs text-center font-display text-2xl font-semibold">{title}</h1>

      <motion.div
        className="relative"
        initial={{ scale: 0.6, y: 30 }}
        animate={{ scale: 1, y: 0 }}
        transition={spring.soft}
      >
        {/* A boxer's bob: small sway with the guard up. */}
        <motion.div
          animate={{ y: [0, -7, 0], rotate: [-2.5, 2.5, -2.5] }}
          transition={{ duration: 0.9, repeat: Number.POSITIVE_INFINITY, ease: 'easeInOut' }}
        >
          <Kuma pose="motivated" size={210} priority alt="Kuma with his guard up, ready" />
        </motion.div>
        <motion.span
          className="absolute -top-2 -right-8"
          initial={{ scale: 0, rotate: -25 }}
          animate={{ scale: 1, rotate: 0 }}
          transition={{ ...spring.snappy, delay: 0.3 }}
        >
          <Sticker>Ready to fight!</Sticker>
        </motion.span>
      </motion.div>

      <div className="relative flex size-28 items-center justify-center">
        <svg viewBox="0 0 100 100" className="absolute inset-0 -rotate-90" aria-hidden>
          <circle cx="50" cy="50" r={R} className="fill-none stroke-sub" strokeWidth={6} />
          <motion.circle
            cx="50"
            cy="50"
            r={R}
            className="fill-none stroke-ember"
            strokeWidth={6}
            strokeLinecap="round"
            strokeDasharray={CIRCUMFERENCE}
            initial={{ strokeDashoffset: 0 }}
            animate={{ strokeDashoffset: CIRCUMFERENCE }}
            transition={{ duration: SECONDS, ease: 'linear' }}
          />
        </svg>
        <AnimatePresence mode="popLayout">
          <motion.span
            key={left}
            initial={{ scale: 1.8, opacity: 0 }}
            animate={{ scale: 1, opacity: 1 }}
            exit={{ scale: 0.5, opacity: 0 }}
            transition={spring.snappy}
            aria-live="assertive"
            className="font-display text-5xl font-bold text-ember-ink tabular-nums"
          >
            {left > 0 ? left : 'Go!'}
          </motion.span>
        </AnimatePresence>
      </div>

      <div className="flex flex-col items-center gap-1">
        <button
          type="button"
          onClick={onGo}
          className="min-h-11 rounded-xl px-4 text-sm font-extrabold text-muted underline-offset-4 hover:underline active:bg-sub"
        >
          Start now
        </button>
        <button
          type="button"
          onClick={onCancel}
          className="min-h-11 rounded-xl px-4 text-xs font-bold text-muted/80 active:bg-sub"
        >
          Not now
        </button>
      </div>
    </motion.div>
  );
}
