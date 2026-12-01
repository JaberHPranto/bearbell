import {
  ChartLineData01Icon,
  Dumbbell01Icon,
  Home01Icon,
  PlayIcon,
  TaskDaily01Icon,
  UserCircleIcon,
} from '@hugeicons/core-free-icons';
import { Link, useRouterState } from '@tanstack/react-router';
import { motion } from 'motion/react';
import { useState } from 'react';
import { StartSheet } from '@/features/workout/start-sheet';
import { useWorkout } from '@/features/workout/workout-store';
import { Icon, type IconSvgElement } from '@/ui/icon';
import { spring } from '@/ui/motion';

type Tab = { to: '/' | '/progress' | '/plan' | '/profile'; label: string; icon: IconSvgElement };

const LEFT: Tab[] = [
  { to: '/', label: 'Today', icon: Home01Icon },
  { to: '/progress', label: 'Progress', icon: ChartLineData01Icon },
];
const RIGHT: Tab[] = [
  { to: '/plan', label: 'Plan', icon: TaskDaily01Icon },
  { to: '/profile', label: 'Profile', icon: UserCircleIcon },
];

const isActive = (path: string, to: Tab['to']) =>
  to === '/' ? path === '/' : path === to || path.startsWith(`${to}/`);

function TabLink({ tab, active }: { tab: Tab; active: boolean }) {
  return (
    <Link
      to={tab.to}
      aria-current={active ? 'page' : undefined}
      className="relative flex min-h-14 flex-1 flex-col items-center justify-center gap-0.5 rounded-2xl text-[11px] font-extrabold text-muted aria-[current=page]:text-ember-ink"
    >
      {active && (
        <motion.span
          layoutId="tab-pill"
          transition={spring.snappy}
          aria-hidden
          className="absolute inset-0 -z-0 rounded-2xl bg-ember-soft"
        />
      )}
      <motion.span
        className="relative flex flex-col items-center gap-0.5"
        whileTap={{ scale: 0.9 }}
        transition={spring.snappy}
      >
        <Icon icon={tab.icon} size={22} strokeWidth={active ? 2 : 1.6} />
        {tab.label}
      </motion.span>
    </Link>
  );
}

/**
 * Bottom navigation with Start raised in the middle, where the thumb is. It opens the Start
 * sheet over the current page, or resumes the workout in progress.
 */
const startClass =
  '-mt-5 flex size-[54px] items-center justify-center rounded-[18px] bg-ember text-[#2e211b] shadow-[0_4px_0_var(--ember-shadow)]';

export function TabBar() {
  const path = useRouterState({ select: (s) => s.location.pathname });
  const running = useWorkout((s) => s.draft !== null);
  const [starting, setStarting] = useState(false);
  return (
    <>
      <nav
        aria-label="Main"
        className="fixed inset-x-0 bottom-0 z-30 [view-transition-name:tab-bar] border-t border-line bg-surface/95 px-2.5 pt-2 pb-[calc(0.75rem+env(safe-area-inset-bottom,0px))] backdrop-blur"
      >
        <div className="mx-auto flex max-w-lg items-center gap-1">
          {LEFT.map((t) => (
            <TabLink key={t.to} tab={t} active={isActive(path, t.to)} />
          ))}
          <div className="flex flex-1 justify-center">
            <motion.div whileTap={{ scale: 0.9, y: 2 }} transition={spring.snappy}>
              {running ? (
                <Link to="/workout" aria-label="Resume workout" className={startClass}>
                  <Icon icon={PlayIcon} size={24} strokeWidth={1.6} />
                </Link>
              ) : (
                <button
                  type="button"
                  aria-label="Start workout"
                  aria-haspopup="dialog"
                  onClick={() => setStarting(true)}
                  className={startClass}
                >
                  <Icon icon={Dumbbell01Icon} size={24} strokeWidth={1.6} />
                </button>
              )}
            </motion.div>
          </div>
          {RIGHT.map((t) => (
            <TabLink key={t.to} tab={t} active={isActive(path, t.to)} />
          ))}
        </div>
      </nav>
      <StartSheet open={starting} onOpenChange={setStarting} />
    </>
  );
}
