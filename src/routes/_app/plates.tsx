import { createFileRoute } from '@tanstack/react-router';
import { PlatesScreen } from '@/features/plates/plates-screen';

/** The plate calculator (no tab bar, reached from Today's folders). */
export const Route = createFileRoute('/_app/plates')({
  component: PlatesScreen,
});
