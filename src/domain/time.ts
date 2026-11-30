/**
 * Training calendar rules.
 *
 * - All instants are stored in UTC; the training day is the local date in Dhaka.
 * - A session belongs to the day it started, even if it runs past midnight.
 * - Weeks start on Monday.
 */

export const TRAINING_TIME_ZONE = 'Asia/Dhaka';

/** A calendar date in `YYYY-MM-DD` form. Branded so plain strings can't be passed by accident. */
export type IsoDate = string & { readonly __brand: 'IsoDate' };

/** ISO weekday: 1 = Monday … 7 = Sunday. */
export type Weekday = 1 | 2 | 3 | 4 | 5 | 6 | 7;

const ISO_DATE = /^(\d{4})-(\d{2})-(\d{2})$/;

export function isoDate(value: string): IsoDate {
  const match = ISO_DATE.exec(value);
  if (!match) throw new RangeError(`Not a YYYY-MM-DD date: ${value}`);
  const [, y, m, d] = match.map(Number) as [number, number, number, number];
  const probe = new Date(Date.UTC(y, m - 1, d));
  if (probe.getUTCFullYear() !== y || probe.getUTCMonth() !== m - 1 || probe.getUTCDate() !== d) {
    throw new RangeError(`Not a real calendar date: ${value}`);
  }
  return value as IsoDate;
}

const formatters = new Map<string, Intl.DateTimeFormat>();

function formatterFor(timeZone: string): Intl.DateTimeFormat {
  let formatter = formatters.get(timeZone);
  if (!formatter) {
    // en-CA formats as YYYY-MM-DD.
    formatter = new Intl.DateTimeFormat('en-CA', {
      timeZone,
      year: 'numeric',
      month: '2-digit',
      day: '2-digit',
    });
    formatters.set(timeZone, formatter);
  }
  return formatter;
}

/** The training day an instant falls on, in the training time zone. */
export function trainingDate(instant: Date, timeZone: string = TRAINING_TIME_ZONE): IsoDate {
  return isoDate(formatterFor(timeZone).format(instant));
}

function toUtcNoon(date: IsoDate): Date {
  const [y, m, d] = date.split('-').map(Number) as [number, number, number];
  // Noon UTC keeps day arithmetic away from any midnight edge.
  return new Date(Date.UTC(y, m - 1, d, 12));
}

function fromUtc(date: Date): IsoDate {
  return date.toISOString().slice(0, 10) as IsoDate;
}

export function addDays(date: IsoDate, days: number): IsoDate {
  const next = toUtcNoon(date);
  next.setUTCDate(next.getUTCDate() + days);
  return fromUtc(next);
}

export function weekday(date: IsoDate): Weekday {
  const jsDay = toUtcNoon(date).getUTCDay(); // 0 = Sunday
  return (jsDay === 0 ? 7 : jsDay) as Weekday;
}

/** Monday of the week containing `date`. */
export function weekStart(date: IsoDate): IsoDate {
  return addDays(date, 1 - weekday(date));
}

/** The seven dates of the week containing `date`, Monday first. */
export function weekDates(date: IsoDate): IsoDate[] {
  const monday = weekStart(date);
  return Array.from({ length: 7 }, (_, i) => addDays(monday, i));
}

export function isWeekend(date: IsoDate): boolean {
  return weekday(date) >= 6;
}

/** Whole days from `from` to `to` (negative if `to` is earlier). */
export function daysBetween(from: IsoDate, to: IsoDate): number {
  return Math.round((toUtcNoon(to).getTime() - toUtcNoon(from).getTime()) / 86_400_000);
}
