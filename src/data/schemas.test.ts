import { describe, expect, it } from 'vitest';
import { exerciseInsert, settingsUpdate } from './schemas';

describe('schemas derived from Drizzle', () => {
  const valid = { name: '  Bench Press ', equipment: 'barbell', primaryMuscle: 'chest' } as const;

  it('accepts a valid exercise and trims its name', () => {
    expect(exerciseInsert.parse(valid).name).toBe('Bench Press');
  });

  it('rejects empty names and unknown enum values', () => {
    expect(exerciseInsert.safeParse({ ...valid, name: '   ' }).success).toBe(false);
    expect(exerciseInsert.safeParse({ ...valid, equipment: 'kettlebell' }).success).toBe(false);
    expect(exerciseInsert.safeParse({ ...valid, primaryMuscle: 'neck' }).success).toBe(false);
  });

  it('keeps the rest timer inside the database range', () => {
    expect(settingsUpdate.safeParse({ restDefaultSeconds: 90 }).success).toBe(true);
    expect(settingsUpdate.safeParse({ restDefaultSeconds: 5 }).success).toBe(false);
    expect(settingsUpdate.safeParse({ restDefaultSeconds: 90.5 }).success).toBe(false);
  });
});
