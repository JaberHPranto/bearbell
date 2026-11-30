import { createFileRoute } from '@tanstack/react-router';
import { AwardsScreen } from '@/features/awards/awards-screen';

/** Medals and Kuma badges (no tab bar, reached from Profile). */
export const Route = createFileRoute('/_app/awards')({
  component: AwardsScreen,
});
