import { createFileRoute } from '@tanstack/react-router';
import { EmptyState } from '@/ui/empty-state';

export const Route = createFileRoute('/_app/_tabs/progress')({
  component: () => (
    <EmptyState pose="clipboard" title="Progress is coming">
      Charts, PRs and history arrive in M3. Your workouts are already being saved.
    </EmptyState>
  ),
});
