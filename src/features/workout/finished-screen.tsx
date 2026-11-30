import { useNavigate } from '@tanstack/react-router';
import { useMemo } from 'react';
import { useExerciseList } from '@/data/exercises';
import { useSyncStatus } from '@/data/store-context';
import { clock, formatKg } from '@/domain/workout';
import { Button } from '@/ui/button';
import { Kuma } from '@/ui/kuma';
import { DailyCheckIn } from '../checkin/daily-check-in';
import { recordText } from '../progress/records-text';
import type { FinishedInfo } from './workout-store';
import { useWorkout } from './workout-store';

/** Shown once, right after saving. XP and medals join this screen in M5. */
export function FinishedScreen({ info }: { info: FinishedInfo }) {
  const navigate = useNavigate();
  const dismiss = useWorkout((s) => s.dismissFinished);
  const sync = useSyncStatus();
  const uploaded = sync.state === 'idle' && sync.pending === 0;
  const exercises = useExerciseList();
  const names = useMemo(() => new Map((exercises ?? []).map((e) => [e.id, e.name])), [exercises]);
  const hasPr = info.prs.length > 0;

  const stats = [
    ['Time', clock(info.durationSec)],
    ['Sets', String(info.summary.doneSets)],
    ['Volume', `${formatKg(info.summary.volumeKg)} kg`],
  ];

  return (
    <main className="mx-auto flex min-h-dvh max-w-lg flex-col items-center gap-4 px-5 pt-10 pb-[calc(2rem+env(safe-area-inset-bottom,0px))] text-center">
      <Kuma
        pose={hasPr ? 'new-pr' : 'celebrating'}
        size={220}
        priority
        alt={hasPr ? 'Kuma celebrating a new record' : 'Kuma celebrating'}
      />
      <div>
        <h1 className="font-display text-[28px] font-bold">Workout saved</h1>
        <p className="font-bold text-muted">{info.title}</p>
      </div>
      <dl className="grid w-full grid-cols-3 gap-2">
        {stats.map(([term, value]) => (
          <div
            key={term}
            className="rounded-card border border-line bg-surface px-2 py-3 shadow-card"
          >
            <dt className="text-xs font-extrabold text-muted uppercase">{term}</dt>
            <dd className="font-display text-xl font-bold tabular-nums">{value}</dd>
          </div>
        ))}
      </dl>
      {hasPr && (
        <section className="flex w-full flex-col gap-2 rounded-card border border-honey bg-honey-soft px-4 py-3 text-left">
          <h2 className="font-display text-lg font-semibold">
            New record{info.prs.length === 1 ? '' : 's'}
          </h2>
          <ul className="flex flex-col gap-1">
            {info.prs.map((r) => (
              <li key={`${r.setId}-${r.kind}`} className="text-sm font-bold">
                <span className="font-extrabold">{names.get(r.exerciseId) ?? 'Exercise'}</span>
                {' · '}
                {recordText(r)}
              </li>
            ))}
          </ul>
        </section>
      )}
      <section className="w-full rounded-card border border-line bg-surface px-4 py-3 text-left shadow-card">
        <h2 className="mb-2 font-display text-lg font-semibold">How did it feel?</h2>
        <DailyCheckIn date={info.trainingDate} />
      </section>
      <p className="text-sm font-bold text-muted" aria-live="polite">
        {uploaded ? 'Backed up.' : 'Saved on this phone. It uploads as soon as you are online.'}
      </p>
      <Button
        size="lg"
        className="mt-auto w-full"
        onClick={async () => {
          dismiss();
          await navigate({ to: '/' });
        }}
      >
        Done
      </Button>
    </main>
  );
}
