import { ArrowLeft01Icon } from '@hugeicons/core-free-icons';
import { Link } from '@tanstack/react-router';
import { motion } from 'motion/react';
import { useState } from 'react';
import { usePrograms } from '@/data/programs';
import { useRoutines } from '@/data/routines';
import { useStore } from '@/data/store-context';
import { skipRoutine, useWeek } from '@/data/week';
import { planFromRoutine } from '@/data/workouts';
import { rangeLabel, weekdayShort } from '@/domain/routines';
import type { RoutineStatus } from '@/domain/week';
import { Button } from '@/ui/button';
import { Card } from '@/ui/card';
import { cn } from '@/ui/cn';
import { Icon } from '@/ui/icon';
import { Kuma } from '@/ui/kuma';
import { riseItem, staggerList } from '@/ui/motion';
import { MUSCLE_LABEL } from '../exercises/labels';
import { useWorkout } from './workout-store';

type State = RoutineStatus | 'none';

/** Today's first, then missed ones (still available this week), then the rest. */
const ORDER: Record<State, number> = {
  today: 0,
  missed: 1,
  upcoming: 2,
  extra: 3,
  none: 3,
  done: 4,
  skipped: 5,
};

const BADGE: Partial<Record<State, string>> = {
  missed: 'Missed',
  upcoming: 'Planned',
  done: 'Done this week',
  skipped: 'Skipped',
};

/** Pick what to train: a routine (today's first, then missed ones) or an empty workout. */
export function StartWorkout() {
  const store = useStore();
  const programs = usePrograms();
  const routines = useRoutines(programs?.active?.id);
  const start = useWorkout((s) => s.start);
  const [busy, setBusy] = useState(false);
  const week = useWeek();
  const status = new Map(week?.plan.routines.map((r) => [r.routine.id, r.status]));
  const sorted = [...(routines ?? [])].sort(
    (a, b) => ORDER[status.get(a.routine.id) ?? 'none'] - ORDER[status.get(b.routine.id) ?? 'none'],
  );

  async function begin(routineId: string | null) {
    setBusy(true);
    try {
      await start(
        routineId
          ? await planFromRoutine(store, routineId)
          : { title: 'Workout', routineId: null, exercises: [] },
      );
    } finally {
      setBusy(false);
    }
  }

  return (
    <main className="mx-auto flex max-w-lg flex-col gap-3 px-3.5 pt-3 pb-[calc(2rem+env(safe-area-inset-bottom,0px))]">
      <header className="flex items-center gap-1">
        <Link
          to="/"
          aria-label="Back to Today"
          className="flex size-11 items-center justify-center rounded-xl active:bg-sub"
        >
          <Icon icon={ArrowLeft01Icon} size={24} />
        </Link>
        <h1 className="font-display text-[22px] font-bold">Start a workout</h1>
      </header>

      <div className="flex justify-center">
        <Kuma pose="working-out" size={150} />
      </div>

      <motion.div
        variants={staggerList}
        initial="hidden"
        animate="show"
        className="flex flex-col gap-3"
      >
        {sorted.map(({ routine, slots }) => {
          const state = status.get(routine.id) ?? 'none';
          const isToday = state === 'today';
          const day = weekdayShort(routine.weekday);
          return (
            <motion.div key={routine.id} variants={riseItem}>
              <Card className="flex flex-col gap-3">
                <div className="flex flex-col gap-0.5">
                  <div className="flex items-center gap-2">
                    <h2 className="truncate font-display text-lg font-semibold">{routine.name}</h2>
                    {isToday ? (
                      <span className="rounded-full bg-honey-soft px-2 py-0.5 text-xs font-extrabold text-ink">
                        Today
                      </span>
                    ) : (
                      BADGE[state] && (
                        <span
                          className={cn(
                            'rounded-full px-2 py-0.5 text-xs font-extrabold',
                            state === 'missed'
                              ? 'bg-ember-soft text-ember-ink'
                              : 'bg-sub text-muted',
                          )}
                        >
                          {BADGE[state]}
                          {day && state !== 'done' ? ` · ${day}` : ''}
                        </span>
                      )
                    )}
                  </div>
                  <p className="text-[13px] font-bold text-muted">
                    {slots
                      .map((s) => `${s.label || MUSCLE_LABEL[s.muscle]} ${rangeLabel(s)}`)
                      .join(' · ') || 'No slots yet'}
                  </p>
                </div>
                <div className="flex gap-2">
                  <Button
                    variant={isToday ? 'primary' : 'secondary'}
                    className="flex-1"
                    disabled={busy}
                    onClick={() => begin(routine.id)}
                  >
                    Start {routine.name}
                  </Button>
                  {state === 'missed' && week && (
                    <Button
                      variant="ghost"
                      aria-label={`Skip ${routine.name} this week`}
                      onClick={() => skipRoutine(store, routine.id, week.plan.weekStart)}
                    >
                      Skip
                    </Button>
                  )}
                </div>
              </Card>
            </motion.div>
          );
        })}
      </motion.div>

      {routines && routines.length === 0 && (
        <p className="px-1 text-center text-sm font-bold text-muted">
          No routines yet. Make one under Plan, or just start empty.
        </p>
      )}

      <Button variant="soft" disabled={busy} onClick={() => begin(null)}>
        Empty workout
      </Button>
    </main>
  );
}
