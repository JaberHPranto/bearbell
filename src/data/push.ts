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

// ── Test notification ────────────────────────────────────────────────────────────────────

export type PushTestResult = { ok: boolean; message: string };

type TestResponse = {
  results?: { host: string; thisDevice: boolean; ok: boolean; status?: number; detail?: string }[];
  error?: string;
};

/**
 * Asks the push function to send a test notification to every phone this account switched
 * reminders on for, and turns its answer into one sentence about what, if anything, is wrong.
 */
export async function sendPushTest(): Promise<PushTestResult> {
  let endpoint: string | undefined;
  try {
    const reg = await navigator.serviceWorker.ready;
    endpoint = (await reg.pushManager.getSubscription())?.endpoint;
  } catch {
    // Not fatal: the server can still test the other phones.
  }
  const { data, error } = await supabase.functions.invoke<TestResponse>('push', {
    body: { test: true, endpoint },
  });
  if (error) {
    const response = (error as { context?: Response }).context;
    const status = response?.status;
    const body = (await response?.json?.().catch(() => null)) as TestResponse | null;
    if (status === 404)
      return { ok: false, message: 'The push function isn’t deployed on the server.' };
    if (body?.error?.startsWith('Missing function secret'))
      return { ok: false, message: `${body.error}. Set it with supabase secrets set.` };
    if (status === 401)
      return {
        ok: false,
        message:
          'The server refused the request. Redeploy push with --no-verify-jwt, or sign in again.',
      };
    return {
      ok: false,
      message: `The push function failed${body?.error ? `: ${body.error}` : ` (${status ?? 'no answer'})`}.`,
    };
  }
  const results = data?.results ?? [];
  const mine = results.find((r) => r.thisDevice);
  if (!mine) {
    return {
      ok: false,
      message:
        'This phone’s subscription isn’t saved on the server. Turn reminders off on this phone, then on again.',
    };
  }
  if (mine.ok)
    return { ok: true, message: 'Sent. It should pop up on this phone within a few seconds.' };
  if (mine.status === 404 || mine.status === 410)
    return {
      ok: false,
      message: 'This phone’s subscription had expired. Turn reminders on again.',
    };
  if (mine.status === 401 || mine.status === 403)
    return {
      ok: false,
      message:
        'The push service rejected the server’s keys: VAPID_PUBLIC_KEY on the server must match VITE_VAPID_PUBLIC_KEY in the app build.',
    };
  return {
    ok: false,
    message: `${mine.host} answered ${mine.status ?? 'with an error'}${mine.detail ? `: ${mine.detail}` : ''}.`,
  };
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
