import {
  createContext,
  type ReactNode,
  use,
  useEffect,
  useState,
  useSyncExternalStore,
} from 'react';
import { openUserStore, type UserStore } from '@/data/store';
import type { SyncStatus } from '@/data/sync/engine';
import { Splash } from '@/ui/splash';

const StoreContext = createContext<UserStore | null>(null);

/** Opens the signed-in user's local database and sync for everything below it. */
export function StoreProvider({ userId, children }: { userId: string; children: ReactNode }) {
  const [store, setStore] = useState<UserStore | null>(null);

  useEffect(() => {
    let active = true;
    let opened: UserStore | null = null;
    openUserStore(userId).then((s) => {
      if (active) {
        opened = s;
        setStore(s);
      } else {
        s.close();
      }
    });
    return () => {
      active = false;
      opened?.close();
      setStore(null);
    };
  }, [userId]);

  if (!store) return <Splash />;
  return <StoreContext value={store}>{children}</StoreContext>;
}

export function useStore(): UserStore {
  const store = use(StoreContext);
  if (!store) throw new Error('useStore must be used inside <StoreProvider>');
  return store;
}

export function useSyncStatus(): SyncStatus {
  const { sync } = useStore();
  return useSyncExternalStore(
    (onChange) => sync.subscribe(onChange),
    () => sync.getStatus(),
  );
}
