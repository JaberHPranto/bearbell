import { DEFAULT_PLATES_KG } from '@db/schema';
import { SEED_EXERCISES } from '@db/seed/exercises';
import type { UserStore } from './store';

const SEEDED_KEY = 'seeded:exercises';

/**
 * First-run setup, done only after a successful sync so we know what the server already has:
 * - the single settings row (its id is the user id, so two phones can't create two rows);
 * - the starting exercise library, unless this account has ever had exercises. Seeding when
 *   the server is unknown could resurrect exercises deleted on another device.
 */
export async function ensureUserBasics(store: UserStore): Promise<void> {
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
}
