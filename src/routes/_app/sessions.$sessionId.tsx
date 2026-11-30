import { createFileRoute } from '@tanstack/react-router';
import { SessionScreen } from '@/features/progress/session-screen';

/** A past workout in full (no tab bar, like the editor and the active workout). */
export const Route = createFileRoute('/_app/sessions/$sessionId')({
  component: SessionRoute,
});

function SessionRoute() {
  const { sessionId } = Route.useParams();
  return <SessionScreen sessionId={sessionId} />;
}
