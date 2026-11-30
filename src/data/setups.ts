import { useLiveQuery } from 'dexie-react-hooks';
import { cleanSetup } from '@/domain/setups';
import type { SetupItem } from '@/domain/workout';
import { checkAwardsAndAnnounce } from './awards';
import { newId } from './ids';
import type { UserStore } from './store';
import { useStore } from './store-context';

/** Saved machine setups by exercise id (one small table, so all of them at once). */
export function useSetups(): Map<string, SetupItem[]> | undefined {
  const { db } = useStore();
  return useLiveQuery(async () => {
    const rows = await db.exerciseSetups.toArray();
    return new Map(rows.filter((r) => r.deletedAt === null).map((r) => [r.exerciseId, r.items]));
  }, [db]);
}

/** Saves the setup an exercise starts with next time; an empty list removes it. */
export async function saveSetup(
  store: UserStore,
  exerciseId: string,
  items: readonly SetupItem[],
): Promise<void> {
  const cleaned = cleanSetup(items);
  const existing = (
    await store.db.exerciseSetups.where('exerciseId').equals(exerciseId).toArray()
  ).find((r) => r.deletedAt === null);
  if (cleaned.length === 0) {
    if (existing) await store.remove('exerciseSetups', [existing.id]);
    return;
  }
  await store.save('exerciseSetups', [{ id: existing?.id ?? newId(), exerciseId, items: cleaned }]);
  await checkAwardsAndAnnounce(store);
}
