import { createFileRoute } from '@tanstack/react-router';
import { RoutineList } from '@/features/routines/routine-list';

export const Route = createFileRoute('/_app/_tabs/plan/routines')({
  component: RoutineList,
});
