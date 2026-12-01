import { AnimatePresence, motion } from 'motion/react';
import { useEffect, useState } from 'react';
import { Kuma } from '@/ui/kuma';
import { riseItem, spring, staggerList } from '@/ui/motion';

const SECONDS = 5;

const buzz = (ms: number) => {
  try {
    navigator.vibrate?.(ms);
  } catch {
    // Some browsers refuse vibration without a recent tap; the countdown works without it.
  }
};

const plural = (n: number, word: string) => `${n} ${word}${n === 1 ? '' : 's'}`;

/**
 * Five seconds to get set before a workout ("Big number"): the count fills the screen behind
 * Kuma with his guard up, a bar drains, and the workout's muscles sit on top. "Start now"
 * skips it; "Not now" backs out. The workout clock starts when it ends.
 */
export function ReadyCountdown({
  title,
  muscles,
  exercises,
  sets,
  onGo,
  onCancel,
}: {
  title: string;
  /** Muscles the workout trains, in order (e.g. "Biceps", "Triceps"). */
  muscles: string[];
  exercises: number;
  sets: number;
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
      exit={{ opacity: 0, scale: 1.04 }}
      transition={{ duration: 0.25 }}
      className="fixed inset-0 z-[60] overflow-hidden bg-bg"
    >
      <div className="mx-auto flex h-full max-w-lg flex-col px-7 pt-[calc(2.5rem+env(safe-area-inset-top,0px))] pb-[calc(1.5rem+env(safe-area-inset-bottom,0px))]">
        <div className="flex items-baseline justify-between gap-3">
          <span className="text-xs font-extrabold tracking-[0.2em] text-muted uppercase">
            Get ready
          </span>
          {exercises > 0 && (
            <span className="text-[13px] font-extrabold text-ember-ink">
              {plural(exercises, 'exercise')} · {plural(sets, 'set')}
            </span>
          )}
        </div>
        <h1 className="mt-2 font-display text-[40px] leading-[1.05] font-bold">{title}</h1>
        {muscles.length > 0 && (
          <motion.div
            variants={staggerList}
            initial="hidden"
            animate="show"
            className="mt-3 flex flex-wrap gap-1.5"
          >
            {muscles.map((m) => (
              <motion.span
                key={m}
                variants={riseItem}
                className="rounded-full bg-ember-soft px-3 py-1.5 text-[13px] font-extrabold text-ember-ink"
              >
                {m}
              </motion.span>
            ))}
          </motion.div>
        )}

        {/* One stage: the count and Kuma share the same centre, the count behind him. */}
        <div className="relative mt-2 grid min-h-0 flex-1 place-items-center overflow-hidden">
          <div
            aria-hidden
            className="pointer-events-none [grid-area:1/1] flex items-center justify-center"
          >
            <AnimatePresence mode="popLayout">
              <motion.span
                key={left}
                initial={{ scale: 1.25, opacity: 0 }}
                animate={{ scale: 1, opacity: 1 }}
                exit={{ scale: 0.85, opacity: 0 }}
                transition={spring.snappy}
                className={
                  left > 0
                    ? 'block font-display text-[clamp(320px,66dvh,520px)] leading-[0.8] font-bold text-ember tabular-nums'
                    : 'block font-display text-[clamp(120px,32vw,180px)] leading-none font-bold text-ember'
                }
              >
                {left > 0 ? left : 'Go!'}
              </motion.span>
            </AnimatePresence>
          </div>
          <AnimatePresence>
            {left > 0 && (
              <motion.div
                key="kuma"
                exit={{ opacity: 0, scale: 0.8, transition: { duration: 0.2 } }}
                className="relative z-10 [grid-area:1/1] translate-y-[24%]"
                initial={{ y: 40, opacity: 0 }}
                animate={{ y: 0, opacity: 1 }}
                transition={{ ...spring.soft, delay: 0.1 }}
              >
                {/* A boxer's bob: small sway with the guard up. */}
                <motion.div
                  animate={{ y: [0, -7, 0], rotate: [-2.5, 2.5, -2.5] }}
                  transition={{
                    duration: 0.9,
                    repeat: Number.POSITIVE_INFINITY,
                    ease: 'easeInOut',
                  }}
                >
                  <Kuma pose="motivated" size={250} priority alt="Kuma with his guard up, ready" />
                </motion.div>
              </motion.div>
            )}
          </AnimatePresence>
        </div>

        <div className="mt-2 h-2 overflow-hidden rounded-full bg-sub">
          <motion.div
            className="h-full rounded-full bg-ember"
            initial={{ width: '0%' }}
            animate={{ width: '100%' }}
            transition={{ duration: SECONDS, ease: 'linear' }}
          />
        </div>
        <p aria-live="polite" className="mt-2.5 text-center text-sm font-bold text-muted">
          {left > 0 ? `Gloves on. Starting in ${plural(left, 'second')}.` : "Let's go!"}
        </p>

        <div className="mt-4 flex items-center justify-between">
          <button
            type="button"
            onClick={onCancel}
            className="min-h-11 rounded-xl px-4 text-sm font-bold text-muted active:bg-sub"
          >
            Not now
          </button>
          <motion.button
            type="button"
            onClick={onGo}
            whileTap={{ scale: 0.95 }}
            className="min-h-11 rounded-[14px] border-[1.5px] border-line bg-surface px-[18px] text-[15px] font-extrabold text-ink"
          >
            Start now
          </motion.button>
        </div>
      </div>
    </motion.div>
  );
}
