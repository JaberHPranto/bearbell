import { useLiveQuery } from 'dexie-react-hooks';
import { removalMode } from '@/domain/exercises';
import { trainingDate } from '@/domain/time';
import { newId } from './ids';
import type { UserStore } from './store';
import { useStore } from './store-context';
import type { RowOf } from './sync/tables';

export type Exercise = RowOf<'exercises'>;

export type ExerciseDraft = Pick<
  Exercise,
  'name' | 'equipment' | 'primaryMuscle' | 'secondaryMuscles' | 'note'
>;

/** All exercises on this phone (deleted ones included; domain filters decide what to show). */
export function useExerciseList(): Exercise[] | undefined {
  const { db } = useStore();
  return useLiveQuery(() => db.exercises.toArray(), [db]);
}

export function useExercise(id: string | undefined): Exercise | undefined {
  const { db } = useStore();
  return useLiveQuery(() => (id ? db.exercises.get(id) : undefined), [db, id]);
}

export async function createExercise(store: UserStore, draft: ExerciseDraft): Promise<string> {
  const id = newId();
  await store.save('exercises', [
    {
      id,
      ...draft,
      name: draft.name.trim(),
      isCustom: true,
      isFavourite: false,
      archivedAt: null,
    },
  ]);
  return id;
}

export async function updateExercise(
  store: UserStore,
  exercise: Exercise,
  changes: Partial<ExerciseDraft & Pick<Exercise, 'isFavourite' | 'archivedAt'>>,
): Promise<void> {
  await store.save('exercises', [{ ...exercise, ...changes }]);
}

/** Delete or archive, whichever keeps history safe (see domain removalMode). */
export async function removeExercise(
  store: UserStore,
  exercise: Exercise,
): Promise<'deleted' | 'archived'> {
  const { db } = store;
  const [inSessions, inPools] = await Promise.all([
    db.sessionExercises.where('exerciseId').equals(exercise.id).count(),
    db.slotPoolItems
      .where('exerciseId')
      .equals(exercise.id)
      .filter((p) => p.deletedAt === null)
      .count(),
  ]);
  const mode = removalMode({
    createdAt: exercise.createdAt,
    referencedLocally: inSessions + inPools > 0,
    today: trainingDate(new Date()),
  });
  if (mode === 'delete') {
    await store.remove('exercises', [exercise.id]);
    return 'deleted';
  }
  await updateExercise(store, exercise, { archivedAt: new Date().toISOString() });
  return 'archived';
}
