import { createFileRoute, Outlet, redirect } from '@tanstack/react-router';
import { ThemeSync } from '@/app/theme';
import { StoreProvider } from '@/data/store-context';
import { AwardToaster } from '@/features/awards/award-toaster';
import { PhotoUploader } from '@/features/profile/photo-uploader';
import { WeekRecordKeeper } from '@/features/today/week-record-keeper';
import { RestAlarm } from '@/features/workout/rest-alarm';
import { WorkoutProvider } from '@/features/workout/workout-store';
import { Splash } from '@/ui/splash';

/** Pathless layout for everything that needs a signed-in user and their local data. */
export const Route = createFileRoute('/_app')({
  beforeLoad: ({ context }) => {
    if (context.auth.status !== 'signed-in') throw redirect({ to: '/sign-in' });
    return { session: context.auth.session };
  },
  component: AppLayout,
});

function AppLayout() {
  const { session } = Route.useRouteContext();
  return (
    <StoreProvider userId={session.user.id} fallback={<Splash />}>
      <WorkoutProvider>
        <ThemeSync />
        <RestAlarm />
        <WeekRecordKeeper />
        <PhotoUploader />
        <AwardToaster />
        <Outlet />
      </WorkoutProvider>
    </StoreProvider>
  );
}
