import type { MeasurementKind } from '@shared/vocab.ts';
import { addDays, type IsoDate } from './time';

export const WEIGHT_MIN_KG = 20;
export const WEIGHT_MAX_KG = 500;
export const CM_MIN = 5;
export const CM_MAX = 300;

/** What was typed: blank → null, outside the range or not a number → undefined (rejected). */
function parseRanged(
  text: string,
  min: number,
  max: number,
  decimals: number,
): number | null | undefined {
  const t = text.trim().replace(',', '.');
  if (t === '') return null;
  const n = Number(t);
  if (!Number.isFinite(n) || n < min || n > max) return undefined;
  const f = 10 ** decimals;
  return Math.round(n * f) / f;
}

export const parseBodyKg = (text: string) => parseRanged(text, WEIGHT_MIN_KG, WEIGHT_MAX_KG, 2);
export const parseCm = (text: string) => parseRanged(text, CM_MIN, CM_MAX, 1);

export type WeightEntry = { date: string; kg: number };

export type WeightTrend = {
  /** One point per weigh-in in the window, oldest first. */
  points: { date: string; kg: number }[];
  latest: WeightEntry | null;
  /** Latest minus the first weigh-in in the window, in kg; null with fewer than two. */
  change: number | null;
  /** Average of the weigh-ins in the last 7 days up to the latest one; smooths day-to-day noise. */
  weekAverage: number | null;
};

const round1 = (n: number) => Math.round(n * 10) / 10;

/** Weigh-ins over the last `days` days (counting from `today`). */
export function weightTrend(
  entries: readonly WeightEntry[],
  today: IsoDate,
  days: number,
): WeightTrend {
  const from = addDays(today, -(days - 1));
  const points = entries
    .filter((e) => e.date >= from && e.date <= today)
    .sort((a, b) => a.date.localeCompare(b.date));
  const first = points[0];
  const latest = points.at(-1) ?? null;
  const weekFrom = latest ? addDays(latest.date as IsoDate, -6) : null;
  const week = weekFrom ? points.filter((p) => p.date >= weekFrom) : [];
  return {
    points,
    latest,
    change: first && latest && first !== latest ? round1(latest.kg - first.kg) : null,
    weekAverage: week.length ? round1(week.reduce((n, p) => n + p.kg, 0) / week.length) : null,
  };
}

export type MeasurementEntry = { date: string; kind: MeasurementKind; cm: number };
export type LatestMeasurement = {
  kind: MeasurementKind;
  cm: number;
  date: string;
  delta: number | null;
};

/** The newest value of each measurement and how much it moved since the one before. */
export function latestMeasurements(entries: readonly MeasurementEntry[]): LatestMeasurement[] {
  const byKind = new Map<MeasurementKind, MeasurementEntry[]>();
  for (const e of entries) byKind.set(e.kind, [...(byKind.get(e.kind) ?? []), e]);
  return [...byKind.entries()].map(([kind, list]) => {
    const sorted = [...list].sort((a, b) => b.date.localeCompare(a.date));
    const [now, before] = sorted;
    return {
      kind,
      cm: now?.cm ?? 0,
      date: now?.date ?? '',
      delta: now && before ? round1(now.cm - before.cm) : null,
    };
  });
}

/** Where a photo's file lives in the private bucket (the database checks the same rule). */
export const photoPath = (userId: string, photoId: string) => `${userId}/${photoId}.jpg`;

export type PhotoLike = { id: string; date: string; pose: string };

/** "Before vs now": the oldest and newest photo of one pose; null with fewer than two. */
export function beforeAndNow<P extends PhotoLike>(
  photos: readonly P[],
  pose: string,
): { before: P; now: P } | null {
  const sorted = photos.filter((p) => p.pose === pose).sort((a, b) => a.date.localeCompare(b.date));
  const [before] = sorted;
  const now = sorted.at(-1);
  return before && now && before.id !== now.id ? { before, now } : null;
}
