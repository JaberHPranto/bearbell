import { createFileRoute, redirect } from '@tanstack/react-router';
import { SignInScreen } from '@/features/auth/sign-in-screen';

export const Route = createFileRoute('/sign-in')({
  beforeLoad: ({ context }) => {
    if (context.auth.status === 'signed-in') throw redirect({ to: '/' });
  },
  component: SignInScreen,
});
