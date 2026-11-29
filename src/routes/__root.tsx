import { createRootRouteWithContext, Outlet } from '@tanstack/react-router';
import { PwaUpdatePrompt } from '@/app/pwa-update-prompt';
import type { AuthState } from '@/features/auth/auth-context';

export type RouterContext = {
  auth: AuthState;
};

export const Route = createRootRouteWithContext<RouterContext>()({
  component: RootLayout,
});

function RootLayout() {
  return (
    <>
      <Outlet />
      <PwaUpdatePrompt />
    </>
  );
}
