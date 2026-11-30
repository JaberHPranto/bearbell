import { describe, expect, it } from 'vitest';
import { rankSwapOptions } from './swap';
import { isoDate } from './time';

const today = isoDate('2026-12-02');
const day = (d: string) => isoDate(d);
const opt = (exerciseId: string, isUsual = false) => ({ exerciseId, isUsual });

describe('rankSwapOptions', () => {
  it('puts the exercise left alone the longest first', () => {
    const ranked = rankSwapOptions(
      [opt('a'), opt('b'), opt('c')],
      new Map([
        ['a', day('2026-11-30')],
        ['b', day('2026-11-10')],
        ['c', day('2026-11-20')],
      ]),
      today,
    );
    expect(ranked.map((r) => r.option.exerciseId)).toEqual(['b', 'c', 'a']);
    expect(ranked.map((r) => r.daysAgo)).toEqual([22, 12, 2]);
  });
  it('puts never-logged exercises after ones you have done', () => {
    const ranked = rankSwapOptions(
      [opt('new'), opt('old')],
      new Map([['old', day('2026-11-01')]]),
      today,
    );
    expect(ranked.map((r) => r.option.exerciseId)).toEqual(['old', 'new']);
    expect(ranked[1]?.reason).toBe('Not logged yet');
  });
  it('lets a usual pick win a tie, then keeps the pool order', () => {
    const same = new Map([
      ['a', day('2026-11-20')],
      ['b', day('2026-11-20')],
      ['c', day('2026-11-20')],
    ]);
    expect(
      rankSwapOptions([opt('a'), opt('b', true), opt('c')], same, today).map(
        (r) => r.option.exerciseId,
      ),
    ).toEqual(['b', 'a', 'c']);
    expect(
      rankSwapOptions([opt('a'), opt('b'), opt('c')], same, today).map((r) => r.option.exerciseId),
    ).toEqual(['a', 'b', 'c']);
  });
  it('words the reason', () => {
    const [r1, r2, r3, r4] = rankSwapOptions(
      [opt('a', true), opt('b'), opt('c'), opt('d')],
      new Map([
        ['a', day('2026-11-18')],
        ['b', day('2026-12-01')],
        ['c', day('2026-12-02')],
      ]),
      today,
    );
    expect([r1?.reason, r2?.reason, r3?.reason, r4?.reason]).toEqual([
      'Last done 14 days ago · usual pick',
      'Last done yesterday',
      'Done today',
      'Not logged yet',
    ]);
  });
  it('never mutates or drops options', () => {
    const options = [opt('a'), opt('b')];
    expect(rankSwapOptions(options, new Map(), today)).toHaveLength(2);
    expect(options.map((o) => o.exerciseId)).toEqual(['a', 'b']);
  });
});
