import { DEFAULT_PLATES_KG, DEFAULT_SLIP_TAGS, DEFAULT_WIN_TAGS } from '@db/schema';
import { SEED_EXERCISES } from '@db/seed/exercises';
import { SEED_ADDONS, SEED_FIVE_DAY_SPLIT, type SeedRoutine } from '@db/seed/programs';
import { newId } from './ids';
import { ensureWeekRecord } from './programs';
import type { UserStore } from './store';
import { saveOp, type WriteOp } from './sync/local-writes';

const SEEDED_KEY = 'seeded:exercises';
const SEEDED_PROGRAMS_KEY = 'seeded:programs';

/** What first-run setup needs from the store (so it can be tested without Supabase). */
export type BootstrapStore = Pick<UserStore, 'db' | 'userId' | 'save' | 'commit'>;

/**
 * First-run setup, done only after a successful sync so we know what the server already has:
 * - the single settings row (its id is the user id, so two phones can't create two rows);
 * - the starting exercise library, unless this account has ever had exercises. Seeding when
 *   the server is unknown could resurrect exercises deleted on another device.
 */
export async function ensureUserBasics(store: BootstrapStore): Promise<void> {
  const { db, userId } = store;

  if (!(await db.settings.get(userId))) {
    await store.save('settings', [
      {
        id: userId,
        theme: 'system',
        restDefaultSeconds: 120,
        reminderTime: '18:30:00',
        barKg: 20,
        platesKg: [...DEFAULT_PLATES_KG],
        remindTraining: true,
        remindStreak: true,
        remindFood: true,
        aiFeatures: {},
        aiBudgetUsd: 5,
        foodCheckinTime: '08:00:00',
        weekendFoodDefault: true,
        cleanGoal: 5,
        slipTags: [...DEFAULT_SLIP_TAGS],
        winTags: [...DEFAULT_WIN_TAGS],
      },
    ]);
  }

  const seeded = await db.meta.get(SEEDED_KEY);
  if (!seeded && (await db.exercises.count()) === 0) {
    await store.save(
      'exercises',
      SEED_EXERCISES.map((e) => ({
        ...e,
        secondaryMuscles: [...e.secondaryMuscles],
        isCustom: false,
        isFavourite: false,
        note: null,
        archivedAt: null,
      })),
    );
  }
  if (!seeded) await db.meta.put({ key: SEEDED_KEY, value: true });

  await seedPrograms(store);
  await ensureWeekRecord(store);
}

const exerciseIds = new Map(SEED_EXERCISES.map((e) => [e.name, e.id]));

/**
 * The starting plan (your usual 5-day split, active) and the hidden add-ons program. Like the
 * exercises, only when this account has no programs at all after a successful sync, so it can't
 * bring back programs deleted on another device.
 */
async function seedPrograms(store: BootstrapStore): Promise<void> {
  const { db } = store;
  if ((await db.meta.get(SEEDED_PROGRAMS_KEY)) || (await db.programs.count()) > 0) return;

  const ops: WriteOp[] = [];
  const add = (program: {
    name: string;
    kind: 'split' | 'addons';
    days: number;
    isActive: boolean;
    position: number;
    routines: SeedRoutine[];
  }) => {
    const programId = newId();
    ops.push(
      saveOp('programs', [
        {
          id: programId,
          name: program.name,
          kind: program.kind,
          daysPerWeek: program.days,
          isActive: program.isActive,
          position: program.position,
        },
      ]),
    );
    program.routines.forEach((routine, position) => {
      const routineId = newId();
      ops.push(
        saveOp('routines', [
          {
            id: routineId,
            programId,
            name: routine.name,
            weekday: routine.weekday,
            position,
            note: null,
          },
        ]),
      );
      routine.slots.forEach((slot, slotPosition) => {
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
            ].flatMap(([name, isUsual], poolPosition) => {
              const exerciseId = exerciseIds.get(name);
              return exerciseId
                ? [{ id: newId(), slotId, exerciseId, isUsual, position: poolPosition }]
                : [];
            }),
          ),
        );
      });
    });
  };

  add({
    name: SEED_FIVE_DAY_SPLIT.name,
    kind: 'split',
    days: 5,
    isActive: true,
    position: 0,
    routines: SEED_FIVE_DAY_SPLIT.routines,
  });
  add({
    name: 'Add-ons',
    kind: 'addons',
    days: 0,
    isActive: false,
    position: 99,
    routines: [SEED_ADDONS],
  });

  await store.commit(ops);
  await db.meta.put({ key: SEEDED_PROGRAMS_KEY, value: true });
}
