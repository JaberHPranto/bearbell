import {
  Add01Icon,
  ArrowLeft01Icon,
  MinusSignIcon,
  PlusSignIcon,
  Time04Icon,
} from '@hugeicons/core-free-icons';
import { Link, useNavigate } from '@tanstack/react-router';
import { AnimatePresence } from 'motion/react';
import { useEffect, useMemo, useState } from 'react';
import { useExerciseList } from '@/data/exercises';
import { newId } from '@/data/ids';
import { useSetups } from '@/data/setups';
import { useStore } from '@/data/store-context';
import { addOnExercises, useAddonChips, usePrevious } from '@/data/workouts';
import { addonPick } from '@/domain/routines';
import { formatVolume } from '@/domain/volume';
import {
  addExercises,
  adjustRest,
  clock,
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
import { MUSCLE_LABEL } from '../exercises/labels';
import { primeAudio } from './alerts';
import { ExerciseBlock } from './exercise-block';
import { QuickLog } from './quick-log';
import { ReadyCountdown } from './ready-countdown';
import { useNow } from './use-now';
import { useWakeLock } from './use-wake-lock';
import { useWorkout } from './workout-store';

export function WorkoutScreen({
  draft,
  openPicker = false,
}: {
  draft: WorkoutDraft;
  /** Open the exercise picker on arrival (an empty workout from Start › Pick exercises). */
  openPicker?: boolean;
}) {
  const store = useStore();
  const navigate = useNavigate();
  const update = useWorkout((s) => s.update);
  const discard = useWorkout((s) => s.discard);
  const exercises = useExerciseList();
  // The countdown's chips: each muscle once, in workout order.
  const readyMuscles = useMemo(() => {
    const muscleOf = new Map((exercises ?? []).map((e) => [e.id, e.primaryMuscle]));
    const seen = draft.exercises.flatMap((e) => {
      const m = muscleOf.get(e.exerciseId);
      return m ? [MUSCLE_LABEL[m]] : [];
    });
    return [...new Set(seen)];
  }, [exercises, draft.exercises]);
  const names = useMemo(() => new Map((exercises ?? []).map((e) => [e.id, e.name])), [exercises]);
  const previous = usePrevious(
    draft.exercises.map((e) => e.exerciseId),
    draft.sessionId,
  );
  const setups = useSetups();
  const countingDown = useWorkout((s) => s.countingDown);
  const beginNow = useWorkout((s) => s.beginNow);
  const startCountdown = useWorkout((s) => s.startCountdown);
  // Pick exercises starts empty with the picker open; the countdown follows the first pick.
  const [countdownAfterPick, setCountdownAfterPick] = useState(
    () => openPicker && draft.exercises.length === 0,
  );
  const [picking, setPicking] = useState(
    () => openPicker && draft.exercises.length === 0 && !countingDown,
  );
  const [finishing, setFinishing] = useState(false);

  const inWorkout = useMemo(
    () => new Set(draft.exercises.map((e) => e.exerciseId)),
    [draft.exercises],
  );

  useWakeLock(true);

  // Pick exercises: the picker opens once the countdown is over.
  const empty = draft.exercises.length === 0;
  useEffect(() => {
    if (!countingDown && openPicker && empty) setPicking(true);
  }, [countingDown, openPicker, empty]);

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
            {countdownAfterPick || countingDown ? (
              <span className="text-[13px] font-bold text-muted">Not started</span>
            ) : (
              <Elapsed startedAt={draft.startedAt} />
            )}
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
            savedSetup={setups?.get(exercise.exerciseId)}
            names={names}
            inWorkout={inWorkout}
            isFirst={i === 0}
            isLast={i === draft.exercises.length - 1}
          />
        ))}

        <AddonChips draft={draft} names={names} inWorkout={inWorkout} />

        <QuickLog draft={draft} />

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
          const items = await addOnExercises(
            store,
            ids.map((exerciseId) => ({ exerciseId, slotId: null })),
            draft.sessionId,
          );
          update((d) => addExercises(d, items, newId));
          if (countdownAfterPick && items.length > 0) {
            setCountdownAfterPick(false);
            startCountdown();
          }
        }}
      />
      <FinishSheet draft={draft} open={finishing} onOpenChange={setFinishing} />
      <AnimatePresence>
        {countingDown && (
          <ReadyCountdown
            title={draft.title}
            muscles={readyMuscles}
            exercises={draft.exercises.length}
            sets={draft.exercises.reduce((n, e) => n + e.sets.length, 0)}
            onGo={beginNow}
            onCancel={async () => {
              await discard();
              await navigate({ to: '/' });
            }}
          />
        )}
      </AnimatePresence>
    </>
  );
}

/** One tap adds the add-on (shrugs, abs, forearms…) with the slot's usual pick. */
function AddonChips({
  draft,
  names,
  inWorkout,
}: {
  draft: WorkoutDraft;
  names: ReadonlyMap<string, string>;
  inWorkout: ReadonlySet<string>;
}) {
  const store = useStore();
  const update = useWorkout((s) => s.update);
  const chips = useAddonChips();
  if (!chips || chips.length === 0) return null;

  return (
    <section className="flex flex-col gap-2">
      <h2 className="px-1 text-xs font-extrabold tracking-wide text-muted uppercase">Add-ons</h2>
      <div className="flex flex-wrap gap-2">
        {chips.map((chip) => {
          const added = draft.exercises.some((e) => e.isAddon && e.slotId === chip.slotId);
          const pick = addonPick(chip.pool, inWorkout);
          const label = chip.label || MUSCLE_LABEL[chip.muscle];
          return (
            <button
              key={chip.slotId}
              type="button"
              disabled={added || !pick || !names.has(pick)}
              aria-label={
                added ? `${label} added` : `Add ${label}${pick ? `: ${names.get(pick)}` : ''}`
              }
              onClick={async () => {
                if (!pick) return;
                const items = await addOnExercises(
                  store,
                  [{ exerciseId: pick, slotId: chip.slotId }],
                  draft.sessionId,
                );
                update((d) => addExercises(d, items, newId));
              }}
              className="flex min-h-11 items-center gap-1.5 rounded-full border border-line bg-surface px-4 font-extrabold active:bg-sub disabled:opacity-50"
            >
              {added ? '✓' : '+'} {label}
            </button>
          );
        })}
      </div>
    </section>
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
          ['Volume', `${formatVolume(summary.volumeKg)} kg`],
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
