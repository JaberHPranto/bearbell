import { Link } from '@tanstack/react-router';
import { useMemo } from 'react';
import { useExerciseList } from '@/data/exercises';
import { useSessionList } from '@/data/history';
import { formatVolume } from '@/domain/volume';
import { Card } from '@/ui/card';
import { EmptyState } from '@/ui/empty-state';
import { dayLabel } from './format';

export function HistoryList() {
  const sessions = useSessionList();
  const exercises = useExerciseList();
  const names = useMemo(() => new Map((exercises ?? []).map((e) => [e.id, e.name])), [exercises]);

  if (!sessions) return null;
  if (sessions.length === 0) {
    return (
      <EmptyState pose="sleeping" title="No workouts yet">
        Finish a workout and it shows up here.
      </EmptyState>
    );
  }

  return (
    <ul className="flex flex-col gap-2">
      {sessions.map(({ session, title, exerciseIds, sets, volumeKg }) => (
        <li key={session.id}>
          <Link
            to="/sessions/$sessionId"
            params={{ sessionId: session.id }}
            className="block rounded-card active:opacity-80"
          >
            <Card className="flex flex-col gap-1 p-4">
              <div className="flex items-baseline justify-between gap-2">
                <span className="truncate font-display text-lg font-semibold">{title}</span>
                <span className="shrink-0 text-sm font-extrabold text-muted">
                  {dayLabel(session.trainingDate)}
                </span>
              </div>
              <span className="text-[13px] font-bold text-muted">
                {exerciseIds.length} exercise{exerciseIds.length === 1 ? '' : 's'} · {sets} set
                {sets === 1 ? '' : 's'} · {formatVolume(volumeKg)} kg
              </span>
              <span className="truncate text-[13px] font-bold text-muted">
                {exerciseIds.map((id) => names.get(id) ?? 'Exercise').join(', ')}
              </span>
            </Card>
          </Link>
        </li>
      ))}
    </ul>
  );
}
