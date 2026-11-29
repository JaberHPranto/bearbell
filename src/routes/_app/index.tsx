import { createFileRoute } from '@tanstack/react-router';
import { TodayScreen } from '@/features/today/today-screen';

export const Route = createFileRoute('/_app/')({
  component: TodayRoute,
});

function TodayRoute() {
  const { session } = Route.useRouteContext();
  return <TodayScreen email={session.user.email} />;
}
