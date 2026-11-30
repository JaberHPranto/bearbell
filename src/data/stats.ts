import { useLiveQuery } from 'dexie-react-hooks';
import type { RecordRow } from '@/domain/records';
import type { IsoDate } from '@/domain/time';
import type { LoggedSet } from '@/domain/volume';
import { useStore } from './store-context';

/** Every working and warm-up set of finished workouts on the phone (the last 12 weeks). */
export function useLoggedSets(): LoggedSet[] | undefined {
  const { db } = useStore();
  return useLiveQuery(async () => {
    const sessions = new Map(
      (await db.sessions.toArray())
        .filter((s) => s.deletedAt === null && s.status === 'finished')
        .map((s) => [s.id, s.trainingDate as IsoDate]),
    );
    const entries = (await db.sessionExercises.toArray()).filter(
      (e) => e.deletedAt === null && sessions.has(e.sessionId),
    );
    const muscles = new Map((await db.exercises.toArray()).map((e) => [e.id, e.primaryMuscle]));
    const byEntry = new Map(entries.map((e) => [e.id, e]));
    const sets = await db.sets
      .where('sessionExerciseId')
      .anyOf([...byEntry.keys()])
      .toArray();
    return sets.flatMap((s) => {
      const entry = byEntry.get(s.sessionExerciseId);
      const trainingDate = entry && sessions.get(entry.sessionId);
      const muscle = entry && muscles.get(entry.exerciseId);
      if (s.deletedAt !== null || !entry || !trainingDate || !muscle) return [];
      return [
        {
          trainingDate,
          exerciseId: entry.exerciseId,
          muscle,
          kind: s.kind,
          weightKg: s.weightKg,
          reps: s.reps,
        },
      ];
    });
  }, [db]);
}

export type RecordEntry = RecordRow & { achievedAt: string; isBaseline: boolean };

/** All records on the phone (they are kept for good, not just the last 12 weeks). */
export function useRecords(): RecordEntry[] | undefined {
  const { db } = useStore();
  return useLiveQuery(async () => {
    const rows = await db.personalRecords.toArray();
    return rows.filter((r) => r.deletedAt === null);
  }, [db]);
}
