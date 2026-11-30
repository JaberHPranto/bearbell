import { useLiveQuery } from 'dexie-react-hooks';
import { useCallback, useEffect, useState } from 'react';
import { env } from '@/app/env';
import type { UserStore } from './store';
import { useStore } from './store-context';
import { supabase } from './supabase';

export type PushSupport = 'ready' | 'unsupported' | 'not-configured';

/** Whether this browser can do Web Push and the app has its public key. */
export function pushSupport(): PushSupport {
  const capable =
    'serviceWorker' in navigator && 'PushManager' in window && 'Notification' in window;
  if (!capable) return 'unsupported';
  return env.VITE_VAPID_PUBLIC_KEY ? 'ready' : 'not-configured';
}

/** The key as bytes, the form `pushManager.subscribe` wants. */
function keyBytes(base64Url: string): Uint8Array<ArrayBuffer> {
  const padded = base64Url.padEnd(base64Url.length + ((4 - (base64Url.length % 4)) % 4), '=');
  const raw = atob(padded.replace(/-/g, '+').replace(/_/g, '/'));
  return Uint8Array.from(raw, (c) => c.charCodeAt(0));
}

export type PushState = {
  support: PushSupport;
  /** The browser's permission: asked for, granted or blocked. */
  permission: NotificationPermission;
  /** This browser has an active subscription. */
  subscribed: boolean;
  busy: boolean;
  error: string | null;
  enable: () => Promise<void>;
  disable: () => Promise<void>;
};

/** Switching reminders on and off for this browser. */
export function usePush(): PushState {
  const support = pushSupport();
  const [permission, setPermission] = useState<NotificationPermission>(
    'Notification' in window ? Notification.permission : 'denied',
  );
  const [subscribed, setSubscribed] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (support !== 'ready') return;
    let alive = true;
    navigator.serviceWorker.ready
      .then((reg) => reg.pushManager.getSubscription())
      .then((sub) => alive && setSubscribed(!!sub))
      .catch(() => {});
    return () => {
      alive = false;
    };
  }, [support]);

  const enable = useCallback(async () => {
    const key = env.VITE_VAPID_PUBLIC_KEY;
    if (!key) return;
    setBusy(true);
    setError(null);
    try {
      const result = await Notification.requestPermission();
      setPermission(result);
      if (result !== 'granted') return;
      const reg = await navigator.serviceWorker.ready;
      const sub =
        (await reg.pushManager.getSubscription()) ??
        (await reg.pushManager.subscribe({
          userVisibleOnly: true,
          applicationServerKey: keyBytes(key),
        }));
      const json = sub.toJSON();
      const { p256dh, auth } = json.keys ?? {};
      if (!json.endpoint || !p256dh || !auth) throw new Error('Incomplete subscription');
      const { error: saveError } = await supabase
        .from('push_subscriptions')
        .upsert({ endpoint: json.endpoint, p256dh, auth }, { onConflict: 'endpoint' });
      if (saveError) throw saveError;
      setSubscribed(true);
    } catch {
      setError('Could not switch reminders on. Check your connection and try again.');
    } finally {
      setBusy(false);
    }
  }, []);

  const disable = useCallback(async () => {
    setBusy(true);
    setError(null);
    try {
      const reg = await navigator.serviceWorker.ready;
      const sub = await reg.pushManager.getSubscription();
      if (sub) {
        await supabase.from('push_subscriptions').delete().eq('endpoint', sub.endpoint);
        await sub.unsubscribe();
      }
      setSubscribed(false);
    } catch {
      setError('Could not switch reminders off. Check your connection and try again.');
    } finally {
      setBusy(false);
    }
  }, []);

  return { support, permission, subscribed, busy, error, enable, disable };
}

// ── Which reminders ──────────────────────────────────────────────────────────────────────

export type ReminderSettings = {
  /** "HH:MM" */
  reminderTime: string;
  remindTraining: boolean;
  remindStreak: boolean;
  remindFood: boolean;
};

const hhmm = (time: string) => time.slice(0, 5);

/** The reminder switches and time from settings (a pre-M5 row has none, so defaults apply). */
export function useReminderSettings(): ReminderSettings | undefined {
  const { db, userId } = useStore();
  return useLiveQuery(async () => {
    const s = await db.settings.get(userId);
    if (!s) return undefined;
    return {
      reminderTime: hhmm(s.reminderTime),
      remindTraining: s.remindTraining ?? true,
      remindStreak: s.remindStreak ?? true,
      remindFood: s.remindFood ?? true,
    };
  }, [db, userId]);
}

export async function updateReminderSettings(
  store: UserStore,
  changes: Partial<ReminderSettings>,
): Promise<void> {
  const current = await store.db.settings.get(store.userId);
  if (current) await store.save('settings', [{ ...current, ...changes }]);
}
