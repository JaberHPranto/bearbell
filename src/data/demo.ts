import { useLiveQuery } from 'dexie-react-hooks';
import { demoReps, demoWeight, seededRandom } from '@/domain/demo';
import { addDays, daysBetween, type IsoDate, trainingDate, weekStart } from '@/domain/time';
import { newDraft, type WorkoutDraft } from '@/domain/workout';
import { checkAwards } from './awards';
import { deleteSession, loadSessionDetail } from './history';
import { newId } from './ids';
import type { UserStore } from './store';
import { useStore } from './store-context';
import { type NewRow, removeOp, saveOp } from './sync/local-writes';
import { finishWorkout, planFromRoutine } from './workouts';

/**
 * Demo history: a believable eight weeks for a fresh account, so Progress, History and the
 * consistency map have something to show. Workouts go through `finishWorkout` (oldest first),
 * so records, XP, goal weeks and awards are earned exactly as if they had been logged.
 * Everything it writes is remembered, so it can be taken out again.
 */
export const DEMO_NOTE = 'Demo data';
const DEMO_KEY = 'demo:rows';
const WEEKS = 8;

type DemoRows = { dailyLogs: string[]; foodLogs: string[]; bodyWeights: string[] };

export type DemoState = 'unavailable' | 'can-load' | 'loaded';

/** Demo data can be loaded only before any real workout, and removed once loaded. */
export function useDemoState(): DemoState | undefined {
  const { db } = useStore();
  return useLiveQuery(async () => {
    if (await db.meta.get(DEMO_KEY)) return 'loaded';
    const finished = (await db.sessions.toArray()).some(
      (s) => s.deletedAt === null && s.status === 'finished',
    );
    return finished ? 'unavailable' : 'can-load';
  }, [db]);
}

export async function loadDemoHistory(store: UserStore, now = new Date()): Promise<number> {
  const { db } = store;
  if (await db.draft.get('active')) throw new Error('Finish or discard the current workout first.');
  const program = (await db.programs.toArray()).find((p) => p.deletedAt === null && p.isActive);
  if (!program) throw new Error('Pick a program first.');
  const routines = (await db.routines.where('programId').equals(program.id).toArray()).filter(
    (r) => r.deletedAt === null && r.weekday !== null,
  );
  if (routines.length === 0) throw new Error('The active program has no planned days.');

  const random = seededRandom(20261201);
  const today = trainingDate(now);
  const firstWeek = addDays(weekStart(today), -7 * WEEKS);
  const exercises = new Map((await db.exercises.toArray()).map((e) => [e.id, e]));

  const trainingDays: IsoDate[] = [];
  let workouts = 0;
  for (let week = 0; week <= WEEKS; week++) {
    for (const routine of routines) {
      const date = addDays(firstWeek, week * 7 + (routine.weekday ?? 1) - 1);
      if (daysBetween(date, today) <= 0) continue; // only days before today
      if (random() < 0.12) continue; // a missed day now and then
      const plan = await planFromRoutine(store, routine.id);
      const startedAt = new Date(
        `${date}T12:${String(10 + Math.floor(random() * 40)).padStart(2, '0')}:00.000Z`,
      );
      let clock = startedAt.getTime() + 4 * 60_000;
      const draft = newDraft(
        {
          sessionId: newId(),
          routineId: routine.id,
          title: plan.title,
          startedAt: startedAt.toISOString(),
          restSeconds: 90,
          exercises: plan.exercises,
        },
        newId,
      );
      const filled: WorkoutDraft = {
        ...draft,
        note: DEMO_NOTE,
        exercises: draft.exercises.map((ex) => {
          const lift = exercises.get(ex.exerciseId);
          const weight = lift ? demoWeight(lift, week) : 20;
          let working = 0;
          return {
            ...ex,
            sets: ex.sets.map((set) => {
              clock += (90 + Math.floor(random() * 60)) * 1000;
              const warm = set.kind === 'warmup';
              const reps = warm ? 12 : demoReps(working++, random);
              return {
                ...set,
                weightKg: warm ? Math.round(weight / 2) : weight,
                reps,
                doneAt: new Date(clock).toISOString(),
              };
            }),
          };
        }),
      };
      await finishWorkout(store, filled, new Date(clock + 3 * 60_000));
      trainingDays.push(date);
      workouts++;
    }
  }
  // The finished screen is for real workouts; demo ones go straight into history.
  await db.draft.delete('finished');

  const rows: DemoRows = { dailyLogs: [], foodLogs: [], bodyWeights: [] };
  const daily = trainingDays.map((date) => {
    const id = newId();
    rows.dailyLogs.push(id);
    const pick = (n: number) => 1 + Math.floor(random() * n);
    return {
      id,
      date,
      quality: 2 + pick(3),
      energy: pick(3),
      sleep: pick(3),
      soreness: pick(3),
      note: null,
    };
  });
  const food: NewRow<'foodLogs'>[] = [];
  const weights: NewRow<'bodyWeights'>[] = [];
  for (let d = daysBetween(firstWeek, today) - 1; d >= 1; d--) {
    const date = addDays(today, -d);
    if (random() < 0.85) {
      const id = newId();
      rows.foodLogs.push(id);
      const r = random();
      food.push({
        id,
        date,
        rating: r < 0.45 ? 'clean' : r < 0.75 ? 'mostly' : r < 0.9 ? 'junk' : 'treat',
        protein: random() < 0.7 ? 'yes' : 'unsure',
        tags: [],
        note: null,
      });
    }
    if (d % 3 === 0) {
      const id = newId();
      rows.bodyWeights.push(id);
      // A slow cut: about 78.5 kg down towards 76.5, with day-to-day noise.
      const kg = 78.5 - (2 * (WEEKS * 7 - d)) / (WEEKS * 7) + (random() - 0.5) * 0.6;
      weights.push({ id, date, kg: Math.round(kg * 10) / 10 });
    }
  }
  await store.commit([
    saveOp('dailyLogs', daily),
    saveOp('foodLogs', food),
    saveOp('bodyWeights', weights),
  ]);
  await db.meta.put({ key: DEMO_KEY, value: rows });
  await checkAwards(store);
  return workouts;
}

/** Takes the demo history back out: its workouts (with their records and XP) and logs. */
export async function removeDemoHistory(store: UserStore): Promise<void> {
  const { db } = store;
  const sessions = (await db.sessions.toArray()).filter(
    (s) => s.deletedAt === null && s.note === DEMO_NOTE,
  );
  for (const s of sessions) {
    const detail = await loadSessionDetail(db, s.id);
    if (detail) await deleteSession(store, detail);
  }
  const rows = (await db.meta.get(DEMO_KEY))?.value as DemoRows | undefined;
  if (rows) {
    await store.commit([
      removeOp('dailyLogs', rows.dailyLogs),
      removeOp('foodLogs', rows.foodLogs),
      removeOp('bodyWeights', rows.bodyWeights),
    ]);
  }
  await db.meta.delete(DEMO_KEY);
}
