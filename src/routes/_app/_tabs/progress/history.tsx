import { createFileRoute } from '@tanstack/react-router';
import { HistoryList } from '@/features/progress/history-list';

export const Route = createFileRoute('/_app/_tabs/progress/history')({
  component: HistoryList,
});
