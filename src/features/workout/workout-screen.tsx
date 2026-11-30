import {
  Add01Icon,
  ArrowLeft01Icon,
  MinusSignIcon,
  PlusSignIcon,
  Time04Icon,
} from '@hugeicons/core-free-icons';
import { Link, useNavigate } from '@tanstack/react-router';
import { useMemo, useState } from 'react';
import { useExerciseList } from '@/data/exercises';
import { newId } from '@/data/ids';
import { useStore } from '@/data/store-context';
import { addOnExercises, usePrevious } from '@/data/workouts';
import {
  addExercises,
  adjustRest,
  clock,
  formatKg,
  REST_STEP_SECONDS,
  restLeft,
  startRest,
  stopRest,
  summarise,
  type WorkoutDraft,
} from '@/domain/workout';
import { Button } from '@/ui/button';
import { EmptyState } from '@/ui/empty-state';
import { TextField } from '@/ui/field';
import { Icon } from '@/ui/icon';
import { Sheet } from '@/ui/sheet';
import { ExercisePickerSheet } from '../exercises/exercise-picker-sheet';
import { primeAudio } from './alerts';
import { ExerciseBlock } from './exercise-block';
import { useNow } from './use-now';
import { useWakeLock } from './use-wake-lock';
import { useWorkout } from './workout-store';

export function WorkoutScreen({ draft }: { draft: WorkoutDraft }) {
  const store = useStore();
  const navigate = useNavigate();
  const update = useWorkout((s) => s.update);
  const discard = useWorkout((s) => s.discard);
  const exercises = useExerciseList();
  const names = useMemo(() => new Map((exercises ?? []).map((e) => [e.id, e.name])), [exercises]);
  const previous = usePrevious(
    draft.exercises.map((e) => e.exerciseId),
    draft.sessionId,
  );
  const [picking, setPicking] = useState(false);
  const [finishing, setFinishing] = useState(false);

  useWakeLock(true);

  async function throwAway() {
    const { doneSets } = summarise(draft);
    const ok = window.confirm(
      doneSets > 0
        ? `Discard this workout? ${doneSets} ticked set${doneSets === 1 ? '' : 's'} will be lost.`
        : 'Discard this workout?',
    );
    if (!ok) return;
    await discard();
    await navigate({ to: '/' });
  }

  return (
    <>
      <main className="mx-auto flex max-w-lg flex-col gap-3 px-3.5 pt-3 pb-[calc(7.5rem+env(safe-area-inset-bottom,0px))]">
        <header className="flex items-center gap-1">
          <Link
            to="/"
            aria-label="Back to Today (the workout keeps going)"
            className="flex size-11 shrink-0 items-center justify-center rounded-xl active:bg-sub"
          >
            <Icon icon={ArrowLeft01Icon} size={24} />
          </Link>
          <div className="flex min-w-0 flex-1 flex-col">
            <h1 className="truncate font-display text-[20px] leading-tight font-bold">
              {draft.title}
            </h1>
            <Elapsed startedAt={draft.startedAt} />
          </div>
          <Button size="sm" onClick={() => setFinishing(true)}>
            Finish
          </Button>
        </header>

        {draft.exercises.length === 0 && (
          <EmptyState pose="pointing" title="Add your first exercise">
            Pick from your library; sets and "Previous" fill in from last time.
          </EmptyState>
        )}

        {draft.exercises.map((exercise, i) => (
          <ExerciseBlock
            key={exercise.id}
            exercise={exercise}
            name={names.get(exercise.exerciseId) ?? 'Exercise'}
            previous={previous?.get(exercise.exerciseId)}
            isFirst={i === 0}
            isLast={i === draft.exercises.length - 1}
          />
        ))}

        <Button variant="soft" onClick={() => setPicking(true)}>
          <Icon icon={Add01Icon} size={20} strokeWidth={2.4} />
          Add exercise
        </Button>
        <Button variant="danger" className="mt-4" onClick={throwAway}>
          Discard workout
        </Button>
      </main>

      <RestBar draft={draft} />

      <ExercisePickerSheet
        open={picking}
        onOpenChange={setPicking}
        title="Add exercises"
        alreadyIn={new Set(draft.exercises.map((e) => e.exerciseId))}
        onAdd={async (ids) => {
          const items = await addOnExercises(store, ids, draft.sessionId);
          update((d) => addExercises(d, items, newId));
        }}
      />
      <FinishSheet draft={draft} open={finishing} onOpenChange={setFinishing} />
    </>
  );
}

function Elapsed({ startedAt }: { startedAt: string }) {
  const now = useNow(1000);
  return (
    <span className="text-[13px] font-bold text-muted tabular-nums">
      {clock((now.getTime() - Date.parse(startedAt)) / 1000)}
    </span>
  );
}

// ── Rest timer ───────────────────────────────────────────────────────────────────────────

/** Manual rest timer pinned above the system bar; RestAlarm rings when it ends. */
function RestBar({ draft }: { draft: WorkoutDraft }) {
  const update = useWorkout((s) => s.update);
  const now = useNow(250);
  const left = restLeft(draft, now);
  const running = left !== null;

  const small =
    'flex size-12 shrink-0 items-center justify-center rounded-xl border border-line bg-surface text-ink active:bg-sub disabled:opacity-40';
  const shown = running ? left : draft.restSeconds;
  const progress = running ? 1 - left / Math.max(1, draft.restSeconds) : 0;

  return (
    <div className="fixed inset-x-0 bottom-0 z-40 border-t border-line bg-surface/95 px-3.5 pt-2.5 pb-[calc(0.75rem+env(safe-area-inset-bottom,0px))] backdrop-blur">
      <div className="mx-auto flex max-w-lg items-center gap-2">
        <button
          type="button"
          className={small}
          aria-label={`${REST_STEP_SECONDS} seconds less rest`}
          disabled={!running && draft.restSeconds <= REST_STEP_SECONDS}
          onClick={() =>
            update((d) =>
              running
                ? adjustRest(d, new Date(), -REST_STEP_SECONDS)
                : { ...d, restSeconds: d.restSeconds - REST_STEP_SECONDS },
            )
          }
        >
          <Icon icon={MinusSignIcon} size={18} strokeWidth={2.4} />
        </button>

        <button
          type="button"
          onClick={() => {
            if (running) return update(stopRest);
            primeAudio(); // this tap unlocks sound for when the timer ends
            update((d) => startRest(d, new Date()));
          }}
          className="relative flex h-12 flex-1 items-center justify-center gap-2 overflow-hidden rounded-button bg-ember text-[#2e211b] shadow-[0_4px_0_var(--ember-shadow)] active:translate-y-[2px] active:shadow-[0_2px_0_var(--ember-shadow)]"
        >
          {running && (
            <span
              aria-hidden
              className="absolute inset-y-0 left-0 bg-black/10"
              style={{ width: `${progress * 100}%` }}
            />
          )}
          <Icon icon={Time04Icon} size={20} className="relative" />
          <span className="relative font-extrabold">{running ? 'Resting' : 'Start rest'}</span>
          <span
            className="relative font-display text-xl font-bold tabular-nums"
            aria-live={running ? 'off' : 'polite'}
          >
            {clock(shown)}
          </span>
          {running && <span className="sr-only">Tap to stop</span>}
        </button>

        <button
          type="button"
          className={small}
          aria-label={`${REST_STEP_SECONDS} seconds more rest`}
          disabled={!running && draft.restSeconds >= 900}
          onClick={() =>
            update((d) =>
              running
                ? adjustRest(d, new Date(), REST_STEP_SECONDS)
                : { ...d, restSeconds: d.restSeconds + REST_STEP_SECONDS },
            )
          }
        >
          <Icon icon={PlusSignIcon} size={18} strokeWidth={2.4} />
        </button>
      </div>
    </div>
  );
}

// ── Finish ───────────────────────────────────────────────────────────────────────────────

function FinishSheet({
  draft,
  open,
  onOpenChange,
}: {
  draft: WorkoutDraft;
  open: boolean;
  onOpenChange: (open: boolean) => void;
}) {
  const update = useWorkout((s) => s.update);
  const finish = useWorkout((s) => s.finish);
  const [busy, setBusy] = useState(false);
  const summary = summarise(draft);

  async function save() {
    setBusy(true);
    try {
      await finish();
      onOpenChange(false);
    } finally {
      setBusy(false);
    }
  }

  return (
    <Sheet open={open} onOpenChange={onOpenChange} title="Finish workout?">
      <dl className="grid grid-cols-3 gap-2 text-center">
        {[
          ['Exercises', String(summary.exercises)],
          ['Sets', String(summary.doneSets)],
          ['Volume', `${formatKg(summary.volumeKg)} kg`],
        ].map(([term, value]) => (
          <div key={term} className="rounded-tile bg-sub px-2 py-3">
            <dt className="text-xs font-extrabold text-muted uppercase">{term}</dt>
            <dd className="font-display text-xl font-bold">{value}</dd>
          </div>
        ))}
      </dl>
      {summary.unticked > 0 && (
        <p className="text-sm font-bold text-muted">
          {summary.unticked} set{summary.unticked === 1 ? ' has' : 's have'} numbers but no tick and
          will be left out.
        </p>
      )}
      <TextField
        label="Note"
        value={draft.note}
        onValueChange={(note) => update((d) => ({ ...d, note }))}
        maxLength={500}
        placeholder="Optional, e.g. shoulder felt tight"
      />
      {summary.doneSets === 0 ? (
        <p className="text-sm font-bold text-danger">Tick at least one set to save this workout.</p>
      ) : null}
      <div className="flex flex-col gap-2">
        <Button size="lg" onClick={save} disabled={busy || summary.doneSets === 0}>
          Save workout
        </Button>
        <Button variant="secondary" onClick={() => onOpenChange(false)}>
          Keep going
        </Button>
      </div>
    </Sheet>
  );
}
