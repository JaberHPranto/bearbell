import { newId } from '@/data/ids';
import { useStore } from '@/data/store-context';
import { setShapeFor, useSlotPool } from '@/data/workouts';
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

/** Swap a slot exercise for another from the same pool (e.g. the machine is taken). */
export function SwapSheet({ exercise, name, names, inWorkout, open, onOpenChange }: Props) {
  const store = useStore();
  const update = useWorkout((s) => s.update);
  const pool = useSlotPool(open ? exercise.slotId : null);
  const sessionId = useWorkout((s) => s.draft?.sessionId ?? '');
  const options = (pool ?? []).filter(
    (p) =>
      p.exerciseId !== exercise.exerciseId &&
      !inWorkout.has(p.exerciseId) &&
      names.has(p.exerciseId),
  );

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
      description="From this slot's pool. Once you finish, what you picked becomes the usual one."
    >
      {pool === undefined ? null : options.length === 0 ? (
        <p className="text-sm font-bold text-muted">
          Nothing else in this slot's pool. Add more in Plan, or use Add exercise.
        </p>
      ) : (
        <ul className="flex flex-col gap-2">
          {options.map((p) => (
            <li key={p.id}>
              <button
                type="button"
                onClick={() => pick(p.exerciseId)}
                className={cn(
                  'flex min-h-14 w-full items-center justify-between gap-2 rounded-tile border border-line bg-bg px-4 text-left active:bg-sub',
                )}
              >
                <span className="font-extrabold">{names.get(p.exerciseId)}</span>
                <span className="text-xs font-extrabold tracking-wide text-muted uppercase">
                  {p.isUsual ? 'Usual' : 'Other'}
                </span>
              </button>
            </li>
          ))}
        </ul>
      )}
    </Sheet>
  );
}
