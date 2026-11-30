import { createFileRoute } from '@tanstack/react-router';
import { FinishedScreen } from '@/features/workout/finished-screen';
import { StartWorkout } from '@/features/workout/start-workout';
import { WorkoutScreen } from '@/features/workout/workout-screen';
import { useWorkout } from '@/features/workout/workout-store';

/** One route for the whole flow: pick → train → saved. */
export const Route = createFileRoute('/_app/workout')({
  component: WorkoutRoute,
});

function WorkoutRoute() {
  const status = useWorkout((s) => s.status);
  const draft = useWorkout((s) => s.draft);
  const finished = useWorkout((s) => s.justFinished);

  if (status === 'loading') return null;
  if (draft) return <WorkoutScreen draft={draft} />;
  if (finished) return <FinishedScreen info={finished} />;
  return <StartWorkout />;
}
