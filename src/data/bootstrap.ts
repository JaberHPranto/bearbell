import { DEFAULT_PLATES_KG, DEFAULT_SLIP_TAGS, DEFAULT_WIN_TAGS } from '@db/schema';
import { SEED_EXERCISES } from '@db/seed/exercises';
import { SEED_ADDONS, SEED_FIVE_DAY_SPLIT } from '@db/seed/programs';
import { newId } from './ids';
import { ensureWeekRecord, templateById } from './programs';
import type { UserStore } from './store';
import { saveOp } from './sync/local-writes';
import { templateOps, workoutOps } from './templates';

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

/**
 * The starting plan: your usual 5-day split (active, its routines in the library) and the
 * add-on list. Like the exercises, only when this account has no programs at all after a
 * successful sync, so it can't bring back programs deleted on another device.
 */
async function seedPrograms(store: BootstrapStore): Promise<void> {
  const { db } = store;
  if ((await db.meta.get(SEEDED_PROGRAMS_KEY)) || (await db.programs.count()) > 0) return;

  const programId = newId();
  const fiveDay = templateById('five-day');
  const library = await db.routines.count();
  await store.commit([
    saveOp('programs', [
      {
        id: programId,
        name: SEED_FIVE_DAY_SPLIT.name,
        kind: 'split',
        daysPerWeek: 5,
        isActive: true,
        position: 0,
      },
    ]),
    ...(fiveDay ? await templateOps(db, fiveDay, programId) : []),
    ...workoutOps(SEED_ADDONS, newId(), { position: library + 99, isAddon: true }),
  ]);
  await db.meta.put({ key: SEEDED_PROGRAMS_KEY, value: true });
}
