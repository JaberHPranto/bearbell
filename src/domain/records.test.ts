import { describe, expect, it } from 'vitest';
import {
  celebrated,
  currentBests,
  type DoneSet,
  detectRecords,
  estimateOneRepMax,
  type RecordRow,
} from './records';

let n = 0;
const set = (weightKg: number, reps: number, extra: Partial<DoneSet> = {}): DoneSet => ({
  setId: `s${++n}`,
  exerciseId: 'bench',
  kind: 'working',
  weightKg,
  reps,
  completedAt: `2026-11-30T12:${String(n).padStart(2, '0')}:00Z`,
  ...extra,
});

const rec = (
  kind: RecordRow['kind'],
  value: number,
  weightKg: number,
  reps: number,
): RecordRow => ({
  exerciseId: 'bench',
  kind,
  value,
  weightKg,
  reps,
});

// Last month: 60 × 8 (e1rm 76) was the best on file.
const HISTORY: RecordRow[] = [
  rec('heaviest', 60, 60, 8),
  rec('e1rm', 76, 60, 8),
  rec('most_reps_at_weight', 8, 60, 8),
];

describe('estimateOneRepMax', () => {
  it('uses Epley for 1–12 reps and nothing else', () => {
    expect(estimateOneRepMax(60, 8)).toBe(76);
    expect(estimateOneRepMax(100, 1)).toBe(103.33);
    expect(estimateOneRepMax(60, 13)).toBeNull();
    expect(estimateOneRepMax(0, 10)).toBeNull();
    expect(estimateOneRepMax(60, 0)).toBeNull();
  });
});

describe('detectRecords', () => {
  it('flags a heavier set and its better estimate, not the reps at a new weight', () => {
    const found = detectRecords(HISTORY, [set(65, 6)]);
    expect(found.map((r) => [r.kind, r.value, r.isBaseline])).toEqual([
      ['most_reps_at_weight', 6, true],
      ['heaviest', 65, false],
      ['e1rm', 78, false],
    ]);
  });

  it('flags more reps at the same weight', () => {
    const found = detectRecords(HISTORY, [set(60, 9)]);
    expect(found.map((r) => [r.kind, r.value, r.isBaseline])).toEqual([
      ['most_reps_at_weight', 9, false],
      ['e1rm', 78, false],
    ]);
  });

  it('does not count ties, lighter sets or warm-ups', () => {
    const found = detectRecords(HISTORY, [
      set(60, 8),
      set(50, 10),
      set(100, 5, { kind: 'warmup' }),
    ]);
    // The lighter set is a first time at 50 kg: a silent baseline, never a PR.
    expect(celebrated(found)).toEqual([]);
    expect(found.map((r) => [r.kind, r.weightKg])).toEqual([['most_reps_at_weight', 50]]);
  });

  it('only keeps real improvements within one workout', () => {
    const found = detectRecords(HISTORY, [set(62.5, 6), set(62.5, 6), set(65, 5)]);
    const heaviest = found.filter((r) => r.kind === 'heaviest').map((r) => r.value);
    expect(heaviest).toEqual([62.5, 65]);
  });

  it('treats the first session of an exercise as a baseline, not PRs', () => {
    const found = detectRecords([], [set(50, 10), set(55, 8)]);
    expect(found.length).toBeGreaterThan(0);
    expect(found.every((r) => r.isBaseline)).toBe(true);
    expect(celebrated(found)).toEqual([]);
  });

  it('judges each exercise on its own', () => {
    const found = detectRecords(HISTORY, [set(30, 12, { exerciseId: 'curl' })]);
    expect(found.every((r) => r.exerciseId === 'curl' && r.isBaseline)).toBe(true);
  });

  it('bodyweight only records reps', () => {
    const found = detectRecords(
      [{ exerciseId: 'dips', kind: 'most_reps_at_weight', value: 10, weightKg: 0, reps: 10 }],
      [set(0, 12, { exerciseId: 'dips' })],
    );
    expect(found.map((r) => [r.kind, r.value, r.isBaseline])).toEqual([
      ['most_reps_at_weight', 12, false],
    ]);
  });

  it('keeps the set that earned it', () => {
    const s = set(70, 3);
    const [first] = detectRecords(HISTORY, [s]);
    expect(first?.setId).toBe(s.setId);
    expect(first?.achievedAt).toBe(s.completedAt);
  });
});

describe('currentBests', () => {
  it('takes the highest per kind, and one reps record per weight', () => {
    const rows = [
      ...HISTORY,
      rec('heaviest', 65, 65, 6),
      rec('most_reps_at_weight', 6, 65, 6),
      rec('most_reps_at_weight', 7, 60, 7),
    ];
    const bests = currentBests(rows);
    expect(bests.find((r) => r.kind === 'heaviest')?.value).toBe(65);
    const reps = bests.filter((r) => r.kind === 'most_reps_at_weight');
    expect(reps.map((r) => [r.weightKg, r.value]).sort()).toEqual([
      [60, 8],
      [65, 6],
    ]);
  });
});
