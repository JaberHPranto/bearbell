// Which reminders are due right now. Pure, so the phone's rules (src/domain/kuma.ts) and the
// scheduled Edge Function that sends the pushes (supabase/functions/push) share one answer.
// Only relative imports with the .ts extension are allowed here (Deno bundles this file).

export const REMINDER_KINDS = ['training', 'streak', 'food'] as const;
export type ReminderKind = (typeof REMINDER_KINDS)[number];

/** Training days still ahead this week, today included: Mon–Fri only (weekends are home days). `weekday` is 1 (Mon) to 7 (Sun). */
export const weekdaysLeft = (weekday: number): number => Math.max(0, 6 - weekday);

/** The goal can no longer be reached on weekdays alone (a weekend workout still counts). */
export function goalAtRisk(goal: number, trainedDays: number, weekday: number): boolean {
  const needed = goal - trainedDays;
  return needed > 0 && needed > weekdaysLeft(weekday);
}

const MS_PER_DAY = 86_400_000;
const addDays = (iso: string, days: number): string =>
  new Date(Date.parse(`${iso}T00:00:00Z`) + days * MS_PER_DAY).toISOString().slice(0, 10);

/**
 * Weeks in a row that hit the goal, up to now. `goalWeeks` are Mondays. This week counts once
 * hit; while it is open the streak stands on last week.
 */
export function currentStreak(goalWeeks: readonly string[], thisMonday: string): number {
  const hit = new Set(goalWeeks);
  let cursor = hit.has(thisMonday) ? thisMonday : addDays(thisMonday, -7);
  let streak = 0;
  while (hit.has(cursor)) {
    streak += 1;
    cursor = addDays(cursor, -7);
  }
  return streak;
}

export type ReminderInput = {
  /** Local (Dhaka) clock: weekday 1–7 and minutes since midnight. */
  weekday: number;
  minutes: number;
  /** How long a run of the scheduler covers, e.g. 15 for a job that runs every 15 minutes. */
  windowMinutes: number;
  settings: {
    /** "HH:MM" or "HH:MM:SS". */
    reminderTime: string;
    foodCheckinTime: string;
    remindTraining: boolean;
    remindStreak: boolean;
    remindFood: boolean;
  };
  facts: {
    trainedToday: boolean;
    trainedDays: number;
    goal: number | null;
    streak: number;
    yesterdayFoodAnswered: boolean;
  };
};

export type Reminder = { kind: ReminderKind; title: string; body: string; url: string };

const minutesOf = (time: string): number => {
  const [h = '0', m = '0'] = time.split(':');
  return Number(h) * 60 + Number(m);
};

/** True when the local time falls in the window that starts at `time`. */
export const isDue = (time: string, minutes: number, windowMinutes: number): boolean => {
  const start = minutesOf(time);
  return minutes >= start && minutes < start + windowMinutes;
};

/**
 * What to send in this run. Training and streak reminders share one time and one slot a day,
 * and the streak alert wins when both apply. Nothing is sent for days already trained or weeks
 * already won, and weekends stay quiet.
 */
export function dueReminders(input: ReminderInput): Reminder[] {
  const { weekday, minutes, windowMinutes, settings, facts } = input;
  const out: Reminder[] = [];
  const weekdayToday = weekday <= 5;

  if (
    weekdayToday &&
    isDue(settings.reminderTime, minutes, windowMinutes) &&
    !facts.trainedToday &&
    facts.goal !== null &&
    facts.trainedDays < facts.goal
  ) {
    if (
      settings.remindStreak &&
      facts.streak > 0 &&
      goalAtRisk(facts.goal, facts.trainedDays, weekday)
    ) {
      const weeks = facts.streak === 1 ? '1-week' : `${facts.streak}-week`;
      out.push({
        kind: 'streak',
        title: 'Almost there!',
        body: `Your ${weeks} streak needs a workout today. A weekend one counts too.`,
        url: '/',
      });
    } else if (settings.remindTraining) {
      out.push({
        kind: 'training',
        title: 'Time to train',
        body: 'Kuma has your workout ready.',
        url: '/',
      });
    }
  }

  if (
    settings.remindFood &&
    !facts.yesterdayFoodAnswered &&
    isDue(settings.foodCheckinTime, minutes, windowMinutes)
  ) {
    out.push({
      kind: 'food',
      title: 'How did you eat yesterday?',
      body: 'Five seconds, no counting.',
      url: '/',
    });
  }
  return out;
}
