import { describe, expect, it } from 'vitest';
import { runFeature } from '../pipeline.ts';
import { missedDayInput, missedDaySpec } from './missed-day.ts';

const input = { routine: 'Legs', daysAgo: 8, plannedToday: 'Arms', goalLeft: 3, weekdaysLeft: 2 };
const reply = (text: string) => async () => ({ text, tokensIn: 1, tokensOut: 1, costUsd: 0 });

describe('missed-day feature', () => {
  it('returns the line', async () => {
    const r = await runFeature(
      missedDaySpec,
      input,
      reply('{"line": "Legs was 8 days ago, so I\'d go with Legs today."}'),
    );
    expect(r).toMatchObject({ ok: true, data: { line: expect.stringContaining('Legs') } });
  });
  it('rejects a line that is too long or empty', async () => {
    expect(
      (await runFeature(missedDaySpec, input, reply(JSON.stringify({ line: 'x'.repeat(141) })))).ok,
    ).toBe(false);
    expect((await runFeature(missedDaySpec, input, reply('{"line": "  "}'))).ok).toBe(false);
  });
  it('accepts no record of the last time', () => {
    expect(missedDayInput.safeParse({ ...input, daysAgo: null, plannedToday: null }).success).toBe(
      true,
    );
  });
  it('rejects values the rules could never produce', () => {
    expect(missedDayInput.safeParse({ ...input, goalLeft: 9 }).success).toBe(false);
    expect(missedDayInput.safeParse({ ...input, routine: '' }).success).toBe(false);
  });
  it('sends only the facts, as data', () => {
    expect(JSON.parse(missedDaySpec.user(input))).toEqual(input);
  });
});
