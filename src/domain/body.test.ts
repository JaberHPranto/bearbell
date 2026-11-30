import { describe, expect, it } from 'vitest';
import {
  beforeAndNow,
  latestMeasurements,
  parseBodyKg,
  parseCm,
  photoPath,
  weightTrend,
} from './body';
import { isoDate } from './time';

const TODAY = isoDate('2026-11-30');

describe('parsing', () => {
  it('accepts decimals with a comma, blank is null, out of range is rejected', () => {
    expect(parseBodyKg('78,4')).toBe(78.4);
    expect(parseBodyKg(' ')).toBeNull();
    expect(parseBodyKg('19.9')).toBeUndefined();
    expect(parseBodyKg('501')).toBeUndefined();
    expect(parseBodyKg('abc')).toBeUndefined();
    expect(parseCm('82.55')).toBe(82.6);
    expect(parseCm('4')).toBeUndefined();
    expect(parseCm('301')).toBeUndefined();
  });
});

describe('weightTrend', () => {
  const entries = [
    { date: '2026-11-30', kg: 77.6 },
    { date: '2026-11-23', kg: 78.4 },
    { date: '2026-11-27', kg: 78.0 },
    { date: '2026-09-01', kg: 85 }, // outside the window
  ];

  it('lists weigh-ins in the window oldest first, with the change since the first', () => {
    const t = weightTrend(entries, TODAY, 30);
    expect(t.points.map((p) => p.date)).toEqual(['2026-11-23', '2026-11-27', '2026-11-30']);
    expect(t.latest).toEqual({ date: '2026-11-30', kg: 77.6 });
    expect(t.change).toBe(-0.8);
  });

  it('averages the week ending at the latest weigh-in', () => {
    expect(weightTrend(entries, TODAY, 30).weekAverage).toBe(77.8); // 78.0 and 77.6
  });

  it('has no change with a single weigh-in, and nothing with none', () => {
    expect(weightTrend([{ date: '2026-11-30', kg: 77 }], TODAY, 30).change).toBeNull();
    expect(weightTrend([], TODAY, 30)).toEqual({
      points: [],
      latest: null,
      change: null,
      weekAverage: null,
    });
  });
});

describe('latestMeasurements', () => {
  it('gives the newest value of each kind and its change since the one before', () => {
    const result = latestMeasurements([
      { date: '2026-11-02', kind: 'waist', cm: 84 },
      { date: '2026-11-30', kind: 'waist', cm: 82.5 },
      { date: '2026-11-30', kind: 'chest', cm: 101 },
    ]);
    expect(result).toContainEqual({ kind: 'waist', cm: 82.5, date: '2026-11-30', delta: -1.5 });
    expect(result).toContainEqual({ kind: 'chest', cm: 101, date: '2026-11-30', delta: null });
  });
});

describe('photos', () => {
  it('builds the bucket path from user and photo id', () => {
    expect(photoPath('u1', 'p1')).toBe('u1/p1.jpg');
  });

  it('picks the oldest and newest photo of one pose', () => {
    const photos = [
      { id: 'a', date: '2026-09-01', pose: 'front' },
      { id: 'b', date: '2026-11-30', pose: 'front' },
      { id: 'c', date: '2026-10-15', pose: 'front' },
      { id: 'd', date: '2026-11-30', pose: 'side' },
    ];
    expect(beforeAndNow(photos, 'front')).toEqual({ before: photos[0], now: photos[1] });
    expect(beforeAndNow(photos, 'side')).toBeNull();
    expect(beforeAndNow(photos, 'back')).toBeNull();
  });
});
