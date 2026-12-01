import { newId } from '@/data/ids';
import { useStore } from '@/data/store-context';
import { useTrainingToday } from '@/data/week';
import { setShapeFor, useMuscleAlternatives, usePrevious, useSlotPool } from '@/data/workouts';
import { rankSwapOptions } from '@/domain/swap';
import type { IsoDate } from '@/domain/time';
import { type DraftExercise, swapExercise } from '@/domain/workout';
import { cn } from '@/ui/cn';
import { Sheet } from '@/ui/sheet';
import { useWorkout } from './workout-store';

type Props = {
  exercise: DraftExercise;
  name: string;
  names: ReadonlyMap<string, string>;
  inWorkout: ReadonlySet<string>;
  open: boolean;
  onOpenChange: (open: boolean) => void;
};

/**
 * Swap an exercise for another (e.g. the machine is taken): from its slot's pool, or for a focus
 * exercise, from the other exercises for the same muscle.
 */
export function SwapSheet({ exercise, name, names, inWorkout, open, onOpenChange }: Props) {
  const store = useStore();
  const update = useWorkout((s) => s.update);
  const fromSlot = exercise.slotId !== null;
  const slotPool = useSlotPool(open && fromSlot ? exercise.slotId : null);
  const sameMuscle = useMuscleAlternatives(open && !fromSlot ? exercise.exerciseId : null);
  const pool = fromSlot ? slotPool : sameMuscle;
  const sessionId = useWorkout((s) => s.draft?.sessionId ?? '');
  const options = (pool ?? []).filter(
    (p) =>
      p.exerciseId !== exercise.exerciseId &&
      !inWorkout.has(p.exerciseId) &&
      names.has(p.exerciseId),
  );

  const previous = usePrevious(
    options.map((o) => o.exerciseId),
    sessionId,
  );
  const today = useTrainingToday();
  // Wait for the history so the list doesn't reshuffle under a finger.
  const ranked = previous
    ? rankSwapOptions(
        options,
        new Map([...previous].map(([id, p]) => [id, p.trainingDate as IsoDate])),
        today,
      )
    : null;

  async function pick(toExerciseId: string) {
    const shape = await setShapeFor(store, toExerciseId, sessionId);
    update((d) => swapExercise(d, exercise.id, toExerciseId, shape, newId));
    onOpenChange(false);
  }

  return (
    <Sheet
      open={open}
      onOpenChange={onOpenChange}
      title={`Swap ${name}`}
      description={
        fromSlot
          ? "From this slot's pool, the one you've left alone longest first. Once you finish, what you picked becomes the usual one."
          : 'Other exercises for the same muscle, the one you have left alone longest first.'
      }
    >
      {pool === undefined || ranked === null ? null : options.length === 0 ? (
        <p className="text-sm font-bold text-muted">
          {fromSlot
            ? "Nothing else in this slot's pool. Add more in Plan, or use Add exercise."
            : 'No other exercises for this muscle. Add one in Plan › Exercises.'}
        </p>
      ) : (
        <ul className="flex flex-col gap-2">
          {ranked.map(({ option: p, reason }) => (
            <li key={p.id}>
              <button
                type="button"
                onClick={() => pick(p.exerciseId)}
                className={cn(
                  'flex min-h-14 w-full items-center justify-between gap-2 rounded-tile border border-line bg-bg px-4 text-left active:bg-sub',
                )}
              >
                <span className="flex min-w-0 flex-col">
                  <span className="font-extrabold">{names.get(p.exerciseId)}</span>
                  <span className="text-[13px] font-bold text-muted">{reason}</span>
                </span>
              </button>
            </li>
          ))}
        </ul>
      )}
    </Sheet>
  );
}
