import { createFileRoute } from '@tanstack/react-router';
import { WeekScreen } from '@/features/plan/week-screen';

export const Route = createFileRoute('/_app/_tabs/plan/')({
  component: WeekScreen,
});
