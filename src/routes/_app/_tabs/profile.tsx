import { createFileRoute } from '@tanstack/react-router';
import { ProfileScreen } from '@/features/profile/profile-screen';

export const Route = createFileRoute('/_app/_tabs/profile')({
  component: ProfileRoute,
});

function ProfileRoute() {
  const { session } = Route.useRouteContext();
  return <ProfileScreen email={session.user.email} />;
}
