import { createFileRoute } from '@tanstack/react-router';
import { RoutineEditor } from '@/features/routines/routine-editor';

/** Full-screen editor (no tab bar), like the active workout. */
export const Route = createFileRoute('/_app/routines/$routineId')({
  component: RoutineEditorRoute,
});

function RoutineEditorRoute() {
  const { routineId } = Route.useParams();
  return <RoutineEditor routineId={routineId} />;
}
