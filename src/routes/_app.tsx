import { createFileRoute, Outlet, redirect } from '@tanstack/react-router';

/** Pathless layout for everything that needs a signed-in user. */
export const Route = createFileRoute('/_app')({
  beforeLoad: ({ context }) => {
    if (context.auth.status !== 'signed-in') throw redirect({ to: '/sign-in' });
    return { session: context.auth.session };
  },
  component: Outlet,
});
