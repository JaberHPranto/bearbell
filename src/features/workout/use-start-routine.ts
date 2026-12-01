import { useNavigate } from '@tanstack/react-router';
import { useState } from 'react';
import { useStore } from '@/data/store-context';
import { planFromRoutine, type WorkoutPlan } from '@/data/workouts';
import { useWorkout } from './workout-store';

const EMPTY: WorkoutPlan = { title: 'Workout', routineId: null, exercises: [] };

/** Starts a workout (from a routine, a focus, or empty) and opens the workout screen. */
export function useStartWorkout() {
  const store = useStore();
  const navigate = useNavigate();
  const start = useWorkout((s) => s.start);
  const [busy, setBusy] = useState(false);

  async function run(plan: () => Promise<WorkoutPlan>, pick = false) {
    setBusy(true);
    try {
      // Pick exercises: choose first, then the countdown (the workout screen starts it).
      await start(await plan(), { countdown: !pick });
      await navigate({ to: '/workout', search: pick ? { pick: true } : {} });
    } finally {
      setBusy(false);
    }
  }

  return {
    busy,
    /** A routine's workout, or an empty one for null. */
    begin: (routineId: string | null) =>
      run(async () => (routineId ? planFromRoutine(store, routineId) : EMPTY)),
    /** An empty workout with the exercise picker already open. */
    pickExercises: () => run(async () => EMPTY, true),
    /** A ready-made plan, e.g. a focus. */
    beginPlan: (plan: () => Promise<WorkoutPlan>) => run(plan),
  };
}
