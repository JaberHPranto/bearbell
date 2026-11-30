import type { Equipment, Muscle } from '@shared/vocab.ts';
import { addDays, type IsoDate } from './time';

/** Filter groups shown in the library; each covers several muscles. */
export const MUSCLE_GROUPS = {
  chest: ['chest'],
  back: ['upper_back', 'lats', 'traps'],
  shoulders: ['front_delts', 'side_delts', 'rear_delts'],
  arms: ['biceps', 'triceps', 'forearms'],
  legs: ['quads', 'hamstrings', 'glutes', 'calves'],
  core: ['abs'],
} as const satisfies Record<string, readonly Muscle[]>;

export type MuscleGroup = keyof typeof MUSCLE_GROUPS;

export type ExerciseLike = {
  id: string;
  name: string;
  equipment: Equipment;
  primaryMuscle: Muscle;
  isFavourite: boolean;
  archivedAt: string | null;
  deletedAt: string | null;
};

export type LibraryFilter = {
  query?: string;
  group?: MuscleGroup | 'all' | 'favourites';
  includeArchived?: boolean;
};

const normalise = (s: string) =>
  s
    .toLowerCase()
    .normalize('NFKD')
    .replace(/[^a-z0-9]+/g, ' ')
    .trim();

/**
 * Library search: every word typed must appear in the name (any order), so "inc db" finds
 * "Incline Dumbbell Press" via the "db" → "dumbbell" alias. Results are sorted by name.
 */
export function filterExercises<E extends ExerciseLike>(
  list: readonly E[],
  filter: LibraryFilter,
): E[] {
  const words = normalise(filter.query ?? '')
    .split(' ')
    .filter(Boolean)
    .map((w) => ALIASES[w] ?? w);
  const group = filter.group ?? 'all';

  return list
    .filter((e) => e.deletedAt === null)
    .filter((e) => filter.includeArchived || e.archivedAt === null)
    .filter((e) => {
      if (group === 'all') return true;
      if (group === 'favourites') return e.isFavourite;
      return (MUSCLE_GROUPS[group] as readonly Muscle[]).includes(e.primaryMuscle);
    })
    .filter((e) => {
      const name = normalise(e.name);
      return words.every((w) => name.includes(w));
    })
    .sort((a, b) => a.name.localeCompare(b.name));
}

/** Gym shorthand → the word used in exercise names. */
const ALIASES: Record<string, string> = {
  db: 'dumbbell',
  bb: 'barbell',
  ohp: 'overhead press',
  rdl: 'romanian deadlift',
  ez: 'ez bar',
};

/**
 * What "delete" does to an exercise.
 *
 * Deleted rows are purged from the server after 90 days, and purging cascades to anything that
 * references them. So an exercise is only really deleted when it certainly has no history:
 * nothing on this phone refers to it, and it was created recently enough that any session using
 * it would still be inside the phone's window. Otherwise it is archived: hidden, history kept.
 */
export function removalMode(input: {
  createdAt: string;
  referencedLocally: boolean;
  today: IsoDate;
  windowWeeks?: number;
}): 'delete' | 'archive' {
  if (input.referencedLocally) return 'archive';
  const windowStart = addDays(input.today, -7 * (input.windowWeeks ?? 12));
  return input.createdAt.slice(0, 10) >= windowStart ? 'delete' : 'archive';
}

/** Names must be unique among live exercises, ignoring case and spacing. */
export function isNameTaken(
  name: string,
  list: readonly ExerciseLike[],
  ignoreId?: string,
): boolean {
  const wanted = normalise(name);
  return list.some(
    (e) =>
      e.id !== ignoreId &&
      e.deletedAt === null &&
      e.archivedAt === null &&
      normalise(e.name) === wanted,
  );
}
