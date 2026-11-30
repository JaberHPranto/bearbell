import { createFileRoute } from '@tanstack/react-router';
import { EmptyState } from '@/ui/empty-state';

// Replaced by the active workout screen in M1.4.
export const Route = createFileRoute('/_app/workout')({
  component: () => <EmptyState pose="working-out" title="Workout screen coming next" />,
});
