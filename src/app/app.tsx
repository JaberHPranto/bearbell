import { RouterProvider } from '@tanstack/react-router';
import { MotionConfig } from 'motion/react';
import { useEffect } from 'react';
import { AuthProvider, useAuth } from '@/features/auth/auth-context';
import { Splash } from '@/ui/splash';
import { router } from './router';

function RoutedApp() {
  const auth = useAuth();

  // Re-run route guards whenever the session changes (sign in, sign out, expiry).
  useEffect(() => {
    if (auth.status !== 'loading') void router.invalidate();
  }, [auth]);

  if (auth.status === 'loading') return <Splash />;
  return <RouterProvider router={router} context={{ auth }} />;
}

export function App() {
  return (
    // Every animation falls back to a plain fade when the phone asks for reduced motion.
    <MotionConfig reducedMotion="user">
      <AuthProvider>
        <RoutedApp />
      </AuthProvider>
    </MotionConfig>
  );
}
