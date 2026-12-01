import { describe, expect, it } from 'vitest';
import { buildFocus, daysSinceByMuscle, type FocusCandidate, focusCount, rankFocus } from './focus';
import { isoDate } from './time';

const today = isoDate('2026-12-04');
const c = (
  exerciseId: string,
  muscle: FocusCandidate['muscle'],
  over: Partial<FocusCandidate> = {},
): FocusCandidate => ({
  exerciseId,
  muscle,
  name: exerciseId,
  inPool: false,
  isUsual: false,
  lastDone: null,
  ...over,
});

describe('focusCount', () => {
  it('follows your routines, else 2 for big muscles and 1 for small ones, within 1–4', () => {
    expect(focusCount('chest', [{ muscle: 'chest', minCount: 3 }])).toBe(3);
    expect(focusCount('chest', [])).toBe(2);
    expect(focusCount('triceps', [])).toBe(1);
    expect(focusCount('quads', [{ muscle: 'quads', minCount: 9 }])).toBe(4);
  });
});

describe('buildFocus', () => {
  const candidates = [
    c('cable-fly', 'chest', { inPool: true, lastDone: isoDate('2026-11-30') }),
    c('bench', 'chest', { inPool: true, isUsual: true, lastDone: isoDate('2026-12-02') }),
    c('incline', 'chest', { inPool: true, isUsual: true, lastDone: isoDate('2026-11-20') }),
    c('pec-deck', 'chest'),
    c('pushdown', 'triceps', { inPool: true, isUsual: true }),
    c('skull', 'triceps', { lastDone: isoDate('2026-10-01') }),
    c('crunch', 'abs'),
  ];

  it('takes usual pool picks first, the longest-waiting first, then other pool ones', () => {
    const picked = buildFocus([{ muscle: 'chest', count: 3 }], candidates, today);
    expect(picked.map((p) => p.exerciseId)).toEqual(['incline', 'bench', 'cable-fly']);
  });

  it('falls back to the library, and keeps the muscles in the order picked', () => {
    const picked = buildFocus(
      [
        { muscle: 'triceps', count: 2 },
        { muscle: 'abs', count: 1 },
        { muscle: 'chest', count: 1 },
      ],
      candidates,
      today,
    );
    expect(picked.map((p) => p.exerciseId)).toEqual(['pushdown', 'skull', 'crunch', 'incline']);
  });

  it('lists every option for a muscle, best first, for the review step', () => {
    expect(rankFocus('chest', candidates, today).map((c) => c.exerciseId)).toEqual([
      'incline',
      'bench',
      'cable-fly',
      'pec-deck',
    ]);
  });

  it('gives fewer when there aren’t enough exercises, never one twice', () => {
    const picked = buildFocus([{ muscle: 'abs', count: 3 }], candidates, today);
    expect(picked.map((p) => p.exerciseId)).toEqual(['crunch']);
  });
});

describe('daysSinceByMuscle', () => {
  it('uses the latest day per muscle and ignores the future', () => {
    const days = daysSinceByMuscle(
      [
        { trainingDate: '2026-11-28', muscle: 'chest' },
        { trainingDate: '2026-12-01', muscle: 'chest' },
        { trainingDate: '2026-12-04', muscle: 'triceps' },
        { trainingDate: '2026-12-09', muscle: 'abs' },
      ],
      today,
    );
    expect(days.get('chest')).toBe(3);
    expect(days.get('triceps')).toBe(0);
    expect(days.has('abs')).toBe(false);
  });
});
