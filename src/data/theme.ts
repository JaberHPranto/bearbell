import { useLiveQuery } from 'dexie-react-hooks';
import type { UserStore } from './store';
import { useStore } from './store-context';
import type { RowOf } from './sync/tables';

export type Theme = RowOf<'settings'>['theme'];

/** The saved theme (synced with the rest of Settings); undefined while loading. */
export function useThemeSetting(): Theme | undefined {
  const { db, userId } = useStore();
  return useLiveQuery(async () => (await db.settings.get(userId))?.theme, [db, userId]);
}

export async function saveTheme(store: UserStore, theme: Theme): Promise<void> {
  const current = await store.db.settings.get(store.userId);
  if (current && current.theme !== theme) await store.save('settings', [{ ...current, theme }]);
}
