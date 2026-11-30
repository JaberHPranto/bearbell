import { describe, expect, it } from 'vitest';
import {
  AI_LIMITS,
  budgetState,
  checkLimits,
  dayStartUtc,
  featureEnabled,
  isAllowedUser,
  type LimitState,
  monthStartUtc,
} from './guard.ts';

const calm: LimitState = {
  enabled: true,
  featureOn: true,
  callsLastMinute: 0,
  callsToday: 0,
  monthCostUsd: 0,
  budgetUsd: 5,
};

describe('checkLimits', () => {
  it('lets a calm request through', () => {
    expect(checkLimits(calm)).toEqual({ ok: true, budget: 'ok' });
  });
  it('honours the kill switch and the per-feature switch', () => {
    expect(checkLimits({ ...calm, enabled: false })).toEqual({ ok: false, code: 'disabled' });
    expect(checkLimits({ ...calm, featureOn: false })).toEqual({ ok: false, code: 'feature_off' });
  });
  it('stops at the rate limits', () => {
    expect(checkLimits({ ...calm, callsLastMinute: AI_LIMITS.perMinute - 1 }).ok).toBe(true);
    expect(checkLimits({ ...calm, callsLastMinute: AI_LIMITS.perMinute })).toEqual({
      ok: false,
      code: 'rate_minute',
    });
    expect(checkLimits({ ...calm, callsToday: AI_LIMITS.perDay })).toEqual({
      ok: false,
      code: 'rate_day',
    });
  });
  it('warns at 80% of the budget and stops at 100%', () => {
    expect(checkLimits({ ...calm, monthCostUsd: 3.99 })).toEqual({ ok: true, budget: 'ok' });
    expect(checkLimits({ ...calm, monthCostUsd: 4 })).toEqual({ ok: true, budget: 'warn' });
    expect(checkLimits({ ...calm, monthCostUsd: 5 })).toEqual({ ok: false, code: 'budget' });
  });
  it('a zero budget switches AI off', () => {
    expect(checkLimits({ ...calm, budgetUsd: 0 })).toEqual({ ok: false, code: 'budget' });
  });
  it('reports the budget state on its own', () => {
    expect(budgetState(0, 0)).toBe('ok');
    expect(budgetState(4.5, 5)).toBe('warn');
  });
});

describe('access', () => {
  it('allows only the configured account', () => {
    expect(isAllowedUser('a', 'a')).toBe(true);
    expect(isAllowedUser('a', 'b')).toBe(false);
    expect(isAllowedUser(undefined, 'a')).toBe(false);
    expect(isAllowedUser('a', undefined)).toBe(false);
    expect(isAllowedUser('', '')).toBe(false);
  });
  it('treats a feature missing from the switches as on', () => {
    expect(featureEnabled(null, 'recap')).toBe(true);
    expect(featureEnabled({ recap: false }, 'recap')).toBe(false);
    expect(featureEnabled({ recap: false }, 'missed_day')).toBe(true);
  });
});

describe('Dhaka month and day', () => {
  it('starts the month at midnight Dhaka, which is 18:00 UTC the evening before', () => {
    // 2026-11-30 20:00 UTC is already 1 December in Dhaka.
    expect(monthStartUtc(new Date('2026-11-30T20:00:00Z')).toISOString()).toBe(
      '2026-11-30T18:00:00.000Z',
    );
    expect(monthStartUtc(new Date('2026-11-30T17:59:00Z')).toISOString()).toBe(
      '2026-10-31T18:00:00.000Z',
    );
  });
  it('starts the day at midnight Dhaka', () => {
    expect(dayStartUtc(new Date('2026-11-30T10:00:00Z')).toISOString()).toBe(
      '2026-11-29T18:00:00.000Z',
    );
  });
});
