import { createRouter } from '@tanstack/react-router';
import { routeTree } from '@/routeTree.gen';
import { transitionTypes } from './transitions';

export const router = createRouter({
  routeTree,
  // Real auth state is passed in by <App /> once known.
  context: { auth: { status: 'loading' } },
  defaultPreload: 'intent',
  scrollRestoration: true,
  // Native View Transitions (Chrome on Android); browsers without them just switch pages.
  defaultViewTransition: { types: transitionTypes },
});

declare module '@tanstack/react-router' {
  interface Register {
    router: typeof router;
  }
}
