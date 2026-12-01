import { useLiveQuery } from 'dexie-react-hooks';
import type { DayActivity } from '@/domain/consistency';
import { durationMinutes, totals } from '@/domain/history';
import type { DailyLog, FoodLog } from './daily';
import { useStore } from './store-context';

const live = <T extends { deletedAt: string | null }>(rows: T[]) =>
  rows.filter((r) => r.deletedAt === null);

const answered = (d: DailyLog) =>
  d.quality !== null || d.energy !== null || d.sleep !== null || d.soreness !== null;

/** What was logged on each day the phone knows about (the last 12 weeks). */
export function useActivity(): Map<string, DayActivity> | undefined {
  const { db } = useStore();
  return useLiveQuery(async () => {
    const [sessions, daily, food] = await Promise.all([
      db.sessions.toArray(),
      db.dailyLogs.toArray(),
      db.foodLogs.toArray(),
    ]);
    const map = new Map<string, DayActivity>();
    const day = (date: string) => {
      const known = map.get(date);
      if (known) return known;
      const fresh = { workouts: 0, checkIn: false, food: false };
      map.set(date, fresh);
      return fresh;
    };
    for (const s of live(sessions)) if (s.status === 'finished') day(s.trainingDate).workouts++;
    for (const d of live(daily)) if (answered(d)) day(d.date).checkIn = true;
    for (const f of live(food)) day(f.date).food = true;
    return map;
  }, [db]);
}

export type DayWorkout = {
  id: string;
  title: string;
  minutes: number;
  sets: number;
  volumeKg: number;
  /** Exercises in order, with the heaviest working set of each. */
  exercises: { id: string; name: string; top: { weightKg: number; reps: number } | null }[];
};

export type DayDetail = { workouts: DayWorkout[]; daily: DailyLog | null; food: FoodLog | null };

/** Everything logged on one day, for the day sheet. */
export function useDayDetail(date: string | null): DayDetail | undefined {
  const { db } = useStore();
  return useLiveQuery(async () => {
    if (!date) return undefined;
    const sessions = live(await db.sessions.where('trainingDate').equals(date).toArray())
      .filter((s) => s.status === 'finished')
      .sort((a, b) => a.startedAt.localeCompare(b.startedAt));
    const workouts = await Promise.all(
      sessions.map(async (session): Promise<DayWorkout> => {
        const entries = live(
          await db.sessionExercises.where('sessionId').equals(session.id).toArray(),
        ).sort((a, b) => a.position - b.position);
        const sets = live(
          await db.sets
            .where('sessionExerciseId')
            .anyOf(entries.map((e) => e.id))
            .toArray(),
        );
        const names = new Map(
          (await db.exercises.bulkGet(entries.map((e) => e.exerciseId))).map((e) => [
            e?.id,
            e?.name ?? 'Exercise',
          ]),
        );
        const routine = session.routineId ? await db.routines.get(session.routineId) : undefined;
        return {
          id: session.id,
          title: routine && !routine.deletedAt ? routine.name : 'Workout',
          minutes: durationMinutes(session.startedAt, session.endedAt),
          ...totals(sets),
          exercises: entries.map((e) => {
            const top = sets
              .filter((s) => s.sessionExerciseId === e.id && s.kind === 'working')
              .sort((a, b) => b.weightKg - a.weightKg || b.reps - a.reps)[0];
            return {
              id: e.id,
              name: names.get(e.exerciseId) ?? 'Exercise',
              top: top ? { weightKg: top.weightKg, reps: top.reps } : null,
            };
          }),
        };
      }),
    );
    const [daily] = live(await db.dailyLogs.where('date').equals(date).toArray());
    const [food] = live(await db.foodLogs.where('date').equals(date).toArray());
    return { workouts, daily: daily ?? null, food: food ?? null };
  }, [db, date]);
}
