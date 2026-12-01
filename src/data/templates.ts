import { SEED_EXERCISES } from '@db/seed/exercises';
import type { SeedWorkout } from '@db/seed/programs';
import type { ProgramTemplate } from '@db/seed/templates';
import { nextPosition, ordered } from '@/domain/routines';
import type { BearbellDb } from './db';
import { newId } from './ids';
import { saveOp, type WriteOp } from './sync/local-writes';

const exerciseIds = new Map(SEED_EXERCISES.map((e) => [e.name, e.id]));
const key = (name: string) => name.trim().toLocaleLowerCase();

/** Writes for one routine from a seed recipe: the routine, its slots and their pools. */
export function workoutOps(
  workout: SeedWorkout,
  routineId: string,
  fields: { position: number; isAddon?: boolean },
): WriteOp[] {
  const ops: WriteOp[] = [
    saveOp('routines', [
      {
        id: routineId,
        name: workout.name,
        position: fields.position,
        note: null,
        isAddon: fields.isAddon ?? false,
      },
    ]),
  ];
  workout.slots.forEach((slot, slotPosition) => {
    const slotId = newId();
    ops.push(
      saveOp('routineSlots', [
        {
          id: slotId,
          routineId,
          muscle: slot.muscle,
          label: slot.label ?? null,
          minCount: slot.min,
          maxCount: slot.max,
          position: slotPosition,
        },
      ]),
      saveOp(
        'slotPoolItems',
        [
          ...slot.usual.map((name) => [name, true] as const),
          ...slot.others.map((name) => [name, false] as const),
        ].flatMap(([name, isUsual], position) => {
          const exerciseId = exerciseIds.get(name);
          return exerciseId ? [{ id: newId(), slotId, exerciseId, isUsual, position }] : [];
        }),
      ),
    );
  });
  return ops;
}

/**
 * Writes that place a template's routines on a program's days. A routine already in the library
 * under the same name is reused (so "Legs" stays one routine everywhere); the rest are created.
 */
export async function templateOps(
  db: BearbellDb,
  template: ProgramTemplate,
  programId: string,
): Promise<WriteOp[]> {
  const library = ordered(await db.routines.toArray()).filter((r) => !r.isAddon);
  const byName = new Map(library.map((r) => [key(r.name), r.id]));
  let position = nextPosition(library);
  const ops: WriteOp[] = [];
  const days = template.days.map(({ weekday, workout }) => {
    let routineId = byName.get(key(workout.name));
    if (!routineId) {
      routineId = newId();
      byName.set(key(workout.name), routineId);
      ops.push(...workoutOps(workout, routineId, { position: position++ }));
    }
    return { id: newId(), programId, weekday, routineId };
  });
  if (days.length) ops.push(saveOp('programDays', days));
  return ops;
}
