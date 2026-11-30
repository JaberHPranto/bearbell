import { ArrowLeft01Icon } from '@hugeicons/core-free-icons';
import { Link } from '@tanstack/react-router';
import { useState } from 'react';
import { usePrograms } from '@/data/programs';
import { useRoutines } from '@/data/routines';
import { useStore } from '@/data/store-context';
import { planFromRoutine } from '@/data/workouts';
import { rangeLabel } from '@/domain/routines';
import { trainingDate, weekday } from '@/domain/time';
import { Button } from '@/ui/button';
import { Card } from '@/ui/card';
import { Icon } from '@/ui/icon';
import { Kuma } from '@/ui/kuma';
import { MUSCLE_LABEL } from '../exercises/labels';
import { useWorkout } from './workout-store';

/** Pick what to train: a routine (today's first) or an empty workout. */
export function StartWorkout() {
  const store = useStore();
  const programs = usePrograms();
  const routines = useRoutines(programs?.active?.id);
  const start = useWorkout((s) => s.start);
  const [busy, setBusy] = useState(false);
  const today = weekday(trainingDate(new Date()));

  const sorted = [...(routines ?? [])].sort(
    (a, b) => Number(b.routine.weekday === today) - Number(a.routine.weekday === today),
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

      {sorted.map(({ routine, slots }) => {
        const isToday = routine.weekday === today;
        return (
          <Card key={routine.id} className="flex flex-col gap-3">
            <div className="flex flex-col gap-0.5">
              <div className="flex items-center gap-2">
                <h2 className="truncate font-display text-lg font-semibold">{routine.name}</h2>
                {isToday && (
                  <span className="rounded-full bg-honey-soft px-2 py-0.5 text-xs font-extrabold text-ink">
                    Today
                  </span>
                )}
              </div>
              <p className="text-[13px] font-bold text-muted">
                {slots
                  .map((s) => `${s.label || MUSCLE_LABEL[s.muscle]} ${rangeLabel(s)}`)
                  .join(' · ') || 'No slots yet'}
              </p>
            </div>
            <Button
              variant={isToday ? 'primary' : 'secondary'}
              disabled={busy}
              onClick={() => begin(routine.id)}
            >
              Start {routine.name}
            </Button>
          </Card>
        );
      })}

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
