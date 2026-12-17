import { ArrowLeft01Icon } from '@hugeicons/core-free-icons';
import { Link, useNavigate } from '@tanstack/react-router';
import { useMemo, useState } from 'react';
import { useExerciseList } from '@/data/exercises';
import {
  deleteSession,
  planFromSession,
  saveAsRoutine,
  useSessionDetail,
  useSetRecords,
} from '@/data/history';
import { usePrograms } from '@/data/programs';
import { useStore } from '@/data/store-context';
import { durationMinutes, totals } from '@/domain/history';
import { formatVolume } from '@/domain/volume';
import { formatKg, setLabels } from '@/domain/workout';
import { Button } from '@/ui/button';
import { Card } from '@/ui/card';
import { TextField } from '@/ui/field';
import { Icon } from '@/ui/icon';
import { Sheet } from '@/ui/sheet';
import { useWorkout } from '../workout/workout-store';
import { dayLabel } from './format';
import { recordText } from './records-text';

export function SessionScreen({ sessionId }: { sessionId: string }) {
  const store = useStore();
  const navigate = useNavigate();
  const detail = useSessionDetail(sessionId);
  const exercises = useExerciseList();
  const programs = usePrograms();
  const draft = useWorkout((s) => s.draft);
  const start = useWorkout((s) => s.start);
  const names = useMemo(() => new Map((exercises ?? []).map((e) => [e.id, e.name])), [exercises]);
  const [naming, setNaming] = useState(false);
  const [routineName, setRoutineName] = useState('');
  const [busy, setBusy] = useState(false);
  const records = useSetRecords(detail?.entries.flatMap((e) => e.sets.map((x) => x.id)) ?? []);

  if (detail === undefined) return null;
  if (detail === null) {
    return (
      <main className="mx-auto flex max-w-lg flex-col gap-3 px-3.5 pt-3">
        <BackLink />
        <p className="font-bold text-muted">This workout is gone.</p>
      </main>
    );
  }

  const { session, title, entries } = detail;
  const all = totals(entries.flatMap((e) => e.sets));

  async function repeat() {
    if (!detail) return;
    setBusy(true);
    try {
      await start(await planFromSession(store, detail));
      await navigate({ to: '/workout' });
    } finally {
      setBusy(false);
    }
  }

  async function saveRoutine() {
    if (!detail || !routineName.trim()) return;
    setBusy(true);
    try {
      const id = await saveAsRoutine(store, routineName, detail.entries);
      setNaming(false);
      await navigate({ to: '/routines/$routineId', params: { routineId: id } });
    } finally {
      setBusy(false);
    }
  }

  async function remove() {
    if (!detail) return;
    if (!window.confirm('Delete this workout? Its sets are removed from your history.')) return;
    await deleteSession(store, detail);
    await navigate({ to: '/progress/history' });
  }

  return (
    <main className="mx-auto flex max-w-lg flex-col gap-3 px-3.5 pt-3 pb-[calc(2rem+env(safe-area-inset-bottom,0px))]">
      <header className="flex items-center gap-1">
        <BackLink />
        <div className="flex min-w-0 flex-1 flex-col">
          <h1 className="truncate font-display text-[20px] leading-tight font-bold">{title}</h1>
          <span className="text-[13px] font-bold text-muted">
            {dayLabel(session.trainingDate)} · {durationMinutes(session.startedAt, session.endedAt)}{' '}
            min
          </span>
        </div>
      </header>

      <dl className="grid grid-cols-3 gap-2 text-center">
        {[
          ['Exercises', String(entries.length)],
          ['Sets', String(all.sets)],
          ['Volume', `${formatVolume(all.volumeKg)} kg`],
        ].map(([term, value]) => (
          <div key={term} className="rounded-tile bg-sub px-2 py-3">
            <dt className="text-xs font-extrabold text-muted uppercase">{term}</dt>
            <dd className="font-display text-xl font-bold">{value}</dd>
          </div>
        ))}
      </dl>

      {session.note && <p className="px-1 text-sm font-bold text-muted">“{session.note}”</p>}

      {entries.map((entry) => {
        const labels = setLabels(entry.sets);
        return (
          <Card key={entry.id} className="flex flex-col gap-2 p-3">
            <h2 className="px-1 font-display text-lg font-semibold">
              {names.get(entry.exerciseId) ?? 'Exercise'}
            </h2>
            <ol className="flex flex-col">
              {entry.sets.map((set, i) => (
                <li
                  key={set.id}
                  className="flex min-h-11 items-center gap-3 rounded-xl px-2 odd:bg-sub/60"
                >
                  <span
                    className={`w-6 text-center font-display font-bold ${labels[i] === 'W' ? 'text-ember-ink' : ''}`}
                  >
                    {labels[i]}
                  </span>
                  <span className="font-extrabold tabular-nums">
                    {formatKg(set.weightKg)} kg × {set.reps}
                  </span>
                  {records.has(set.id) && (
                    <span className="ml-auto rounded-full bg-honey px-2.5 py-0.5 text-[11px] font-extrabold text-[#2e211b]">
                      PR ·{' '}
                      {recordText(
                        (records.get(set.id) ?? [])[0] as NonNullable<
                          ReturnType<typeof records.get>
                        >[number],
                      )}
                    </span>
                  )}
                </li>
              ))}
            </ol>
          </Card>
        );
      })}

      <div className="mt-2 flex flex-col gap-2">
        <Button size="lg" onClick={repeat} disabled={busy || !!draft || entries.length === 0}>
          Repeat this workout
        </Button>
        {draft && (
          <p className="px-1 text-sm font-bold text-muted">
            Finish or discard the workout in progress first.
          </p>
        )}
        <Button
          variant="secondary"
          disabled={busy || !programs?.active || entries.length === 0}
          onClick={() => {
            setRoutineName(title === 'Workout' ? '' : `${title} (copy)`);
            setNaming(true);
          }}
        >
          Save as routine
        </Button>
        <Button variant="danger" onClick={remove}>
          Delete workout
        </Button>
      </div>

      <Sheet
        open={naming}
        onOpenChange={setNaming}
        title="Save as routine"
        description={`Added to ${programs?.active?.name ?? 'your program'}. Neighbouring exercises for the same muscle share a slot.`}
      >
        <TextField
          label="Name"
          value={routineName}
          onValueChange={setRoutineName}
          maxLength={80}
          placeholder="e.g. Chest day"
        />
        <Button size="lg" disabled={busy || !routineName.trim()} onClick={saveRoutine}>
          Save routine
        </Button>
      </Sheet>
    </main>
  );
}

function BackLink() {
  return (
    <Link
      to="/progress/history"
      aria-label="Back to history"
      className="flex size-11 shrink-0 items-center justify-center rounded-xl active:bg-sub"
    >
      <Icon icon={ArrowLeft01Icon} size={24} />
    </Link>
  );
}
