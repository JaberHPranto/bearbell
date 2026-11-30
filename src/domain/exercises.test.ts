import { describe, expect, it } from 'vitest';
import { type ExerciseLike, filterExercises, isNameTaken, removalMode } from './exercises';
import { isoDate } from './time';

const ex = (name: string, overrides: Partial<ExerciseLike> = {}): ExerciseLike => ({
  id: name,
  name,
  equipment: 'barbell',
  primaryMuscle: 'chest',
  isFavourite: false,
  archivedAt: null,
  deletedAt: null,
  ...overrides,
});

const library = [
  ex('Incline Dumbbell Press', { equipment: 'dumbbell' }),
  ex('Bench Press', { isFavourite: true }),
  ex('Lat Pulldown', { primaryMuscle: 'lats', equipment: 'cable' }),
  ex('Dumbbell Shrug', { primaryMuscle: 'traps', equipment: 'dumbbell' }),
  ex('Old Machine', { archivedAt: '2026-01-01T00:00:00Z' }),
  ex('Gone', { deletedAt: '2026-01-01T00:00:00Z' }),
];
const names = (list: ExerciseLike[]) => list.map((e) => e.name);

describe('filterExercises', () => {
  it('hides deleted and archived exercises and sorts by name', () => {
    expect(names(filterExercises(library, {}))).toEqual([
      'Bench Press',
      'Dumbbell Shrug',
      'Incline Dumbbell Press',
      'Lat Pulldown',
    ]);
  });

  it('can include archived ones, never deleted ones', () => {
    expect(names(filterExercises(library, { includeArchived: true }))).toContain('Old Machine');
    expect(names(filterExercises(library, { includeArchived: true }))).not.toContain('Gone');
  });

  it('matches every word in any order, with gym shorthand', () => {
    expect(names(filterExercises(library, { query: 'press incline' }))).toEqual([
      'Incline Dumbbell Press',
    ]);
    expect(names(filterExercises(library, { query: 'inc db' }))).toEqual([
      'Incline Dumbbell Press',
    ]);
    expect(names(filterExercises(library, { query: '  LAT-pull ' }))).toEqual(['Lat Pulldown']);
  });

  it('filters by muscle group and favourites', () => {
    expect(names(filterExercises(library, { group: 'back' }))).toEqual([
      'Dumbbell Shrug',
      'Lat Pulldown',
    ]);
    expect(names(filterExercises(library, { group: 'favourites' }))).toEqual(['Bench Press']);
  });
});

describe('removalMode', () => {
  const today = isoDate('2026-11-30');

  it('archives anything with local history', () => {
    expect(removalMode({ createdAt: '2026-11-29T10:00:00Z', referencedLocally: true, today })).toBe(
      'archive',
    );
  });

  it('deletes a recent, unused exercise', () => {
    expect(
      removalMode({ createdAt: '2026-11-29T10:00:00Z', referencedLocally: false, today }),
    ).toBe('delete');
  });

  it('archives an old exercise: its history may be older than the phone keeps', () => {
    expect(
      removalMode({ createdAt: '2026-05-01T10:00:00Z', referencedLocally: false, today }),
    ).toBe('archive');
  });
});

describe('isNameTaken', () => {
  it('ignores case, punctuation, itself, and archived exercises', () => {
    expect(isNameTaken('bench  press', library)).toBe(true);
    expect(isNameTaken('Bench Press', library, 'Bench Press')).toBe(false);
    expect(isNameTaken('Old Machine', library)).toBe(false);
  });
});
