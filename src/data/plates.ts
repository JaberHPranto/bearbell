import { DEFAULT_PLATES_KG } from '@db/schema';
import { useLiveQuery } from 'dexie-react-hooks';
import type { UserStore } from './store';
import { useStore } from './store-context';

export type PlateSetup = {
  /** The bar or machine weight the calculator starts from (0 for a plate-only machine). */
  barKg: number;
  /** The plate sizes the gym has, heaviest first. */
  platesKg: number[];
};

/** The remembered bar weight and plate sizes, from settings. */
export function usePlateSetup(): PlateSetup | undefined {
  const { db, userId } = useStore();
  return useLiveQuery(async () => {
    const s = await db.settings.get(userId);
    if (!s) return undefined;
    const plates = s.platesKg?.length ? s.platesKg : [...DEFAULT_PLATES_KG];
    return { barKg: s.barKg ?? 20, platesKg: [...plates].sort((a, b) => b - a) };
  }, [db, userId]);
}

/** Remembers the bar or machine weight for next time. */
export async function setBarKg(store: UserStore, barKg: number): Promise<void> {
  const current = await store.db.settings.get(store.userId);
  if (current && current.barKg !== barKg) await store.save('settings', [{ ...current, barKg }]);
}
