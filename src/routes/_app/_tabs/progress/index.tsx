import { createFileRoute } from '@tanstack/react-router';
import { StatsScreen } from '@/features/progress/stats-screen';

export const Route = createFileRoute('/_app/_tabs/progress/')({
  component: StatsScreen,
});
