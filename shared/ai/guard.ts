// The AI function's gatekeeping rules, kept pure so they can be tested without a server.
// Imported by the `ai` Edge Function and by the phone (to explain why a feature is unavailable).

/** Every AI feature. The phone sends one of these names; the server decides model and prompt. */
export const AI_FEATURES = ['quick_log', 'swap', 'missed_day', 'recap'] as const;
export type AiFeature = (typeof AI_FEATURES)[number];

export const AI_FEATURE_LABELS: Record<AiFeature, string> = {
  quick_log: 'Quick log',
  swap: 'Smart swap',
  missed_day: 'Missed-day helper',
  recap: 'Weekly recap',
};

/** Hard limits on the route (the OpenRouter key's own credit limit is the last line of defence). */
export const AI_LIMITS = {
  perMinute: 10,
  perDay: 150,
  /** Warn in the app from this share of the monthly budget. */
  warnAt: 0.8,
  defaultBudgetUsd: 5,
  /** Longest text the phone may send for parsing. */
  maxInputChars: 1000,
} as const;

/** Why a request was refused before any model was called. */
export const BLOCK_CODES = [
  'disabled',
  'feature_off',
  'rate_minute',
  'rate_day',
  'budget',
] as const;
export type BlockCode = (typeof BLOCK_CODES)[number];

export type LimitState = {
  /** The server-wide kill switch (AI_ENABLED env). */
  enabled: boolean;
  /** This feature's switch in Settings. */
  featureOn: boolean;
  callsLastMinute: number;
  callsToday: number;
  monthCostUsd: number;
  budgetUsd: number;
};

export type Budget = 'ok' | 'warn';

export function checkLimits(
  s: LimitState,
): { ok: true; budget: Budget } | { ok: false; code: BlockCode } {
  if (!s.enabled) return { ok: false, code: 'disabled' };
  if (!s.featureOn) return { ok: false, code: 'feature_off' };
  if (s.monthCostUsd >= s.budgetUsd) return { ok: false, code: 'budget' };
  if (s.callsLastMinute >= AI_LIMITS.perMinute) return { ok: false, code: 'rate_minute' };
  if (s.callsToday >= AI_LIMITS.perDay) return { ok: false, code: 'rate_day' };
  return { ok: true, budget: budgetState(s.monthCostUsd, s.budgetUsd) };
}

export function budgetState(monthCostUsd: number, budgetUsd: number): Budget {
  return budgetUsd > 0 && monthCostUsd >= budgetUsd * AI_LIMITS.warnAt ? 'warn' : 'ok';
}

/** Only the one allowed account may use the key. */
export function isAllowedUser(userId: string | undefined, allowedId: string | undefined): boolean {
  return !!userId && !!allowedId && userId === allowedId;
}

const DHAKA_OFFSET_MS = 6 * 3_600_000; // Asia/Dhaka has no daylight saving.

/** UTC instant when Dhaka's current calendar month began (budgets reset on Dhaka's 1st). */
export function monthStartUtc(now: Date): Date {
  const local = new Date(now.getTime() + DHAKA_OFFSET_MS);
  return new Date(Date.UTC(local.getUTCFullYear(), local.getUTCMonth(), 1) - DHAKA_OFFSET_MS);
}

/** UTC instant when Dhaka's current day began. */
export function dayStartUtc(now: Date): Date {
  const local = new Date(now.getTime() + DHAKA_OFFSET_MS);
  return new Date(
    Date.UTC(local.getUTCFullYear(), local.getUTCMonth(), local.getUTCDate()) - DHAKA_OFFSET_MS,
  );
}

/** Settings stores per-feature switches; a feature missing from the object is on. */
export function featureEnabled(
  flags: Partial<Record<AiFeature, boolean>> | null | undefined,
  feature: AiFeature,
): boolean {
  return flags?.[feature] !== false;
}
