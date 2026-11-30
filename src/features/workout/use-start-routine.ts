import { useNavigate } from '@tanstack/react-router';
import { useState } from 'react';
import { useStore } from '@/data/store-context';
import { planFromRoutine } from '@/data/workouts';
import { useWorkout } from './workout-store';

/** Starts a workout from a routine (or an empty one) and opens the workout screen. */
export function useStartWorkout() {
  const store = useStore();
  const navigate = useNavigate();
  const start = useWorkout((s) => s.start);
  const [busy, setBusy] = useState(false);

  async function begin(routineId: string | null) {
    setBusy(true);
    try {
      await start(
        routineId
          ? await planFromRoutine(store, routineId)
          : { title: 'Workout', routineId: null, exercises: [] },
      );
      await navigate({ to: '/workout' });
    } finally {
      setBusy(false);
    }
  }

  return { begin, busy };
}
