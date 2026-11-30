import { createFileRoute } from '@tanstack/react-router';
import { EmptyState } from '@/ui/empty-state';

// Replaced by the routines list in M1.3.
export const Route = createFileRoute('/_app/_tabs/plan/')({
  component: () => <EmptyState pose="clipboard" title="Routines coming next" />,
});
