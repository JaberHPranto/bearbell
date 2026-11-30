import { createFileRoute } from '@tanstack/react-router';
import { EmptyState } from '@/ui/empty-state';

export const Route = createFileRoute('/_app/_tabs/progress/')({
  component: () => (
    <EmptyState pose="clipboard" title="Charts are coming">
      Your workouts are saved. Look under History.
    </EmptyState>
  ),
});
