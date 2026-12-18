// Scheduled every 15 minutes by pg_cron (see the m5_push_jobs migration). Works out which
// reminders are due for each user who switched notifications on, and sends them as Web Push.
// The cron caller proves itself with the CRON_SECRET header, so the gateway's JWT check is off
// for this function (supabase/config.jsonc).
//
// The app calls it too, for one thing only: `{ test: true, endpoint }` with the user's session
// sends a test notification to that user's subscriptions and reports what each push service
// answered, so a broken setup can be found from the phone.
//
// Function secrets: VAPID_PUBLIC_KEY, VAPID_PRIVATE_KEY, VAPID_SUBJECT (mailto:…), CRON_SECRET.
// SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY are provided by the platform.

import { currentStreak, dueReminders } from '@shared/reminders.ts';
import { createClient } from '@supabase/supabase-js';
import webpush from 'web-push';

const WINDOW_MINUTES = 15;
const TIME_ZONE = 'Asia/Dhaka';

const need = (name: string): string => {
  const value = Deno.env.get(name);
  if (!value) throw new Error(`Missing function secret ${name}`);
  return value;
};

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
  'Access-Control-Allow-Methods': 'POST, OPTIONS',
};

const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), {
    status,
    headers: { ...corsHeaders, 'Content-Type': 'application/json' },
  });

type SendResult = {
  host: string;
  thisDevice: boolean;
  ok: boolean;
  status?: number;
  detail?: string;
};

/** Sends one payload to one subscription; `forget` drops one the push service no longer knows. */
async function send(
  forget: (id: string) => Promise<unknown>,
  sub: { id: string; endpoint: string; p256dh: string; auth: string },
  payload: string,
  thisEndpoint?: string,
): Promise<SendResult> {
  const host = new URL(sub.endpoint).host;
  const thisDevice = sub.endpoint === thisEndpoint;
  try {
    await webpush.sendNotification(
      { endpoint: sub.endpoint, keys: { p256dh: sub.p256dh, auth: sub.auth } },
      payload,
      { TTL: 3600 },
    );
    return { host, thisDevice, ok: true };
  } catch (e) {
    const err = e as { statusCode?: number; body?: string; message?: string };
    // 404 and 410 mean the browser dropped the subscription: stop sending to it.
    if (err.statusCode === 404 || err.statusCode === 410) await forget(sub.id);
    return {
      host,
      thisDevice,
      ok: false,
      status: err.statusCode,
      detail: (err.body || err.message || '').slice(0, 200),
    };
  }
}

const addDays = (iso: string, days: number): string =>
  new Date(Date.parse(`${iso}T00:00:00Z`) + days * 86_400_000).toISOString().slice(0, 10);

/** Dhaka's calendar day, weekday (1 = Monday) and minutes since midnight. */
function localClock(now: Date) {
  const parts = Object.fromEntries(
    new Intl.DateTimeFormat('en-CA', {
      timeZone: TIME_ZONE,
      year: 'numeric',
      month: '2-digit',
      day: '2-digit',
      hour: '2-digit',
      minute: '2-digit',
      hourCycle: 'h23',
    })
      .formatToParts(now)
      .map((p) => [p.type, p.value]),
  );
  const date = `${parts.year}-${parts.month}-${parts.day}`;
  const weekday = ((new Date(`${date}T00:00:00Z`).getUTCDay() + 6) % 7) + 1;
  return { date, weekday, minutes: Number(parts.hour) * 60 + Number(parts.minute) };
}

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response(null, { headers: corsHeaders });
  if (req.method !== 'POST') return json({ error: 'method_not_allowed' }, 405);
  try {
    const body = (await req.json().catch(() => null)) as {
      test?: boolean;
      endpoint?: string;
    } | null;
    if (body?.test) return await sendTest(req, body.endpoint);
    if (req.headers.get('x-cron-secret') !== need('CRON_SECRET'))
      return json({ error: 'forbidden' }, 403);
    return await runReminders();
  } catch (e) {
    // Missing secrets and other setup errors, worded for the person reading the response.
    return json({ error: (e as Error).message }, 500);
  }
});

/** The Profile › Reminders "Send a test" button: one notification to the caller's own phones. */
async function sendTest(req: Request, endpoint: string | undefined): Promise<Response> {
  const jwt = (req.headers.get('Authorization') ?? '').replace(/^Bearer\s+/i, '');
  const db = createClient(need('SUPABASE_URL'), need('SUPABASE_SERVICE_ROLE_KEY'), {
    auth: { persistSession: false },
  });
  const { data: auth } = await db.auth.getUser(jwt);
  const userId = auth.user?.id;
  if (!userId) return json({ error: 'not_signed_in' }, 401);
  const forget = async (id: string) => {
    await db.from('push_subscriptions').delete().eq('id', id);
  };
  webpush.setVapidDetails(
    need('VAPID_SUBJECT'),
    need('VAPID_PUBLIC_KEY'),
    need('VAPID_PRIVATE_KEY'),
  );
  const { data: subs, error } = await db
    .from('push_subscriptions')
    .select('*')
    .eq('user_id', userId);
  if (error) return json({ error: error.message }, 500);
  const payload = JSON.stringify({
    title: 'Kuma here',
    body: 'Test reminder: notifications work on this phone.',
    tag: 'test',
    url: '/profile',
  });
  const results: SendResult[] = [];
  for (const sub of subs ?? []) results.push(await send(forget, sub, payload, endpoint));
  return json({ results });
}

async function runReminders(): Promise<Response> {
  webpush.setVapidDetails(
    need('VAPID_SUBJECT'),
    need('VAPID_PUBLIC_KEY'),
    need('VAPID_PRIVATE_KEY'),
  );
  const db = createClient(need('SUPABASE_URL'), need('SUPABASE_SERVICE_ROLE_KEY'), {
    auth: { persistSession: false },
  });

  const forget = async (id: string) => {
    await db.from('push_subscriptions').delete().eq('id', id);
  };
  const clock = localClock(new Date());
  const monday = addDays(clock.date, -(clock.weekday - 1));
  const sunday = addDays(monday, 6);
  const yesterday = addDays(clock.date, -1);

  const { data: subs, error } = await db.from('push_subscriptions').select('*');
  if (error) return json({ error: error.message }, 500);
  const userIds = [...new Set((subs ?? []).map((s) => s.user_id as string))];
  if (userIds.length === 0) return json({ sent: 0 });

  const [settings, weeks, programs, sessions, goalEvents, food] = await Promise.all([
    db.from('settings').select('*').in('user_id', userIds).is('deleted_at', null),
    db
      .from('program_weeks')
      .select('user_id, goal, client_updated_at')
      .in('user_id', userIds)
      .eq('week_start', monday)
      .is('deleted_at', null),
    db
      .from('programs')
      .select('user_id, days_per_week')
      .in('user_id', userIds)
      .eq('is_active', true)
      .is('deleted_at', null),
    db
      .from('sessions')
      .select('user_id, training_date')
      .in('user_id', userIds)
      .eq('status', 'finished')
      .gte('training_date', monday)
      .lte('training_date', sunday)
      .is('deleted_at', null),
    db
      .from('xp_events')
      .select('user_id, ref_id')
      .in('user_id', userIds)
      .eq('source', 'goal_week')
      .is('deleted_at', null),
    db
      .from('food_logs')
      .select('user_id')
      .in('user_id', userIds)
      .eq('date', yesterday)
      .is('deleted_at', null),
  ]);

  let sent = 0;
  const failed: SendResult[] = [];
  for (const userId of userIds) {
    const mine = <T extends { user_id: string }>(rows: T[] | null) =>
      (rows ?? []).filter((r) => r.user_id === userId);
    const s = mine(settings.data)[0];
    if (!s) continue;
    const week = mine(weeks.data).sort((a, b) =>
      b.client_updated_at.localeCompare(a.client_updated_at),
    )[0];
    const goal = week?.goal ?? mine(programs.data)[0]?.days_per_week ?? null;
    const trainedDates = new Set(mine(sessions.data).map((x) => x.training_date as string));

    const due = dueReminders({
      weekday: clock.weekday,
      minutes: clock.minutes,
      windowMinutes: WINDOW_MINUTES,
      settings: {
        reminderTime: s.reminder_time,
        foodCheckinTime: s.food_checkin_time,
        remindTraining: s.remind_training,
        remindStreak: s.remind_streak,
        remindFood: s.remind_food,
      },
      facts: {
        trainedToday: trainedDates.has(clock.date),
        trainedDays: trainedDates.size,
        goal,
        streak: currentStreak(
          mine(goalEvents.data).map((e) => e.ref_id as string),
          monday,
        ),
        yesterdayFoodAnswered: mine(food.data).length > 0,
      },
    });

    for (const reminder of due) {
      // One per kind per day: if the log row already exists, a run already sent it.
      const { error: logError } = await db
        .from('push_log')
        .insert({ user_id: userId, kind: reminder.kind, day: clock.date });
      if (logError) continue;
      const payload = JSON.stringify({
        title: reminder.title,
        body: reminder.body,
        tag: reminder.kind,
        url: reminder.url,
      });
      const results: SendResult[] = [];
      for (const sub of (subs ?? []).filter((x) => x.user_id === userId))
        results.push(await send(forget, sub, payload));
      sent += results.filter((r) => r.ok).length;
      failed.push(...results.filter((r) => !r.ok));
    }
  }
  // pg_net keeps this response (net._http_response), so failures can be read from SQL.
  return json({ sent, failed });
}
