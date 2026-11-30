import { createFileRoute } from '@tanstack/react-router';
import { ExerciseLibrary } from '@/features/exercises/exercise-library';

export const Route = createFileRoute('/_app/_tabs/plan/exercises')({
  component: ExerciseLibrary,
});
