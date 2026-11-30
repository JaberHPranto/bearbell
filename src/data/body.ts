import type { MeasurementKind } from '@shared/vocab.ts';
import { useLiveQuery } from 'dexie-react-hooks';
import { checkAwardsAndAnnounce } from './awards';
import { newId } from './ids';
import type { UserStore } from './store';
import { useStore } from './store-context';
import type { RowOf } from './sync/tables';

export type BodyWeight = RowOf<'bodyWeights'>;
export type Measurement = RowOf<'measurements'>;

export function useBodyWeights(): BodyWeight[] | undefined {
  const { db } = useStore();
  return useLiveQuery(async () => {
    const rows = (await db.bodyWeights.toArray()).filter((r) => r.deletedAt === null);
    return rows.sort((a, b) => b.date.localeCompare(a.date));
  }, [db]);
}

/** Records a weigh-in; a second one on the same day replaces the first. */
export async function saveBodyWeight(store: UserStore, date: string, kg: number): Promise<void> {
  const existing = (await store.db.bodyWeights.where('date').equals(date).toArray()).find(
    (r) => r.deletedAt === null,
  );
  await store.save('bodyWeights', [{ id: existing?.id ?? newId(), date, kg }]);
  await checkAwardsAndAnnounce(store);
}

export const deleteBodyWeight = (store: UserStore, row: BodyWeight) =>
  store.remove('bodyWeights', [row.id]);

export function useMeasurements(): Measurement[] | undefined {
  const { db } = useStore();
  return useLiveQuery(async () => {
    const rows = (await db.measurements.toArray()).filter((r) => r.deletedAt === null);
    return rows.sort((a, b) => b.date.localeCompare(a.date));
  }, [db]);
}

/** Saves several measurements for one day (one live row per date and kind). */
export async function saveMeasurements(
  store: UserStore,
  date: string,
  values: Partial<Record<MeasurementKind, number>>,
): Promise<void> {
  const existing = (await store.db.measurements.where('date').equals(date).toArray()).filter(
    (r) => r.deletedAt === null,
  );
  const rows = (Object.entries(values) as [MeasurementKind, number][]).map(([kind, cm]) => ({
    id: existing.find((r) => r.kind === kind)?.id ?? newId(),
    date,
    kind,
    cm,
  }));
  if (rows.length) await store.save('measurements', rows);
}
