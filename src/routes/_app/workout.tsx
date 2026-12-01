import { createFileRoute } from '@tanstack/react-router';
import { AnimatePresence, motion } from 'motion/react';
import { FinishedScreen } from '@/features/workout/finished-screen';
import { StartWorkout } from '@/features/workout/start-workout';
import { WorkoutScreen } from '@/features/workout/workout-screen';
import { useWorkout } from '@/features/workout/workout-store';

/** One route for the whole flow: pick → train → saved. */
export const Route = createFileRoute('/_app/workout')({
  // `pick`: open the exercise picker straight away (Start › Pick exercises).
  validateSearch: (search: Record<string, unknown>): { pick?: boolean } =>
    search.pick === true || search.pick === 'true' ? { pick: true } : {},
  component: WorkoutRoute,
});

function WorkoutRoute() {
  const status = useWorkout((s) => s.status);
  const draft = useWorkout((s) => s.draft);
  const finished = useWorkout((s) => s.justFinished);
  const { pick } = Route.useSearch();

  if (status === 'loading') return null;
  const step = draft ? 'train' : finished ? 'finished' : 'pick';
  return (
    <AnimatePresence mode="wait" initial={false}>
      <motion.div
        key={step}
        initial={{ opacity: 0, x: 24 }}
        animate={{ opacity: 1, x: 0 }}
        exit={{ opacity: 0, x: -24 }}
        transition={{ duration: 0.22, ease: [0.22, 1, 0.36, 1] }}
      >
        {draft ? (
          <WorkoutScreen draft={draft} openPicker={pick === true} />
        ) : finished ? (
          <FinishedScreen info={finished} />
        ) : (
          <StartWorkout />
        )}
      </motion.div>
    </AnimatePresence>
  );
}
