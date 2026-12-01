import { createContext, type ReactNode, use, useEffect, useState } from 'react';
import { useStore as useZustand } from 'zustand';
import { createStore, type StoreApi } from 'zustand/vanilla';
import { newId } from '@/data/ids';
import type { UserStore } from '@/data/store';
import { useStore } from '@/data/store-context';
import type { FinishResult } from '@/data/workouts';
import {
  clearFinishedIfSynced,
  finishWorkout,
  loadDraft,
  restDefaultSeconds,
  saveDraft,
  type WorkoutPlan,
} from '@/data/workouts';
import type { NewRecord } from '@/domain/records';
import { trainingDate } from '@/domain/time';
import { newDraft, summarise, type WorkoutDraft, type WorkoutSummary } from '@/domain/workout';

export type FinishedInfo = {
  title: string;
  summary: WorkoutSummary;
  durationSec: number;
  /** The Dhaka day the workout started on (where its check-in is saved). */
  trainingDate: string;
  prs: NewRecord[];
  xp: Extract<FinishResult, { outcome: 'saved' }>['xp'];
  awards: Extract<FinishResult, { outcome: 'saved' }>['awards'];
};

type WorkoutState = {
  status: 'loading' | 'ready';
  draft: WorkoutDraft | null;
  /** Shown on the "saved" screen right after finishing. */
  justFinished: FinishedInfo | null;
  /** True right after starting, while the 5-second "ready" countdown shows (not persisted). */
  countingDown: boolean;
  /** `countdown: false` for Pick exercises: it counts down after the exercises are picked. */
  start(plan: WorkoutPlan, options?: { countdown?: boolean }): Promise<void>;
  /** Shows the countdown now (Pick exercises, once something is picked). */
  startCountdown(): void;
  /** Ends the countdown; the workout's clock starts now, not when Start was tapped. */
  beginNow(): void;
  /** Every edit goes through here as a pure domain function; the result is persisted. */
  update(fn: (draft: WorkoutDraft) => WorkoutDraft): void;
  discard(): Promise<void>;
  finish(): Promise<'saved' | 'empty'>;
  dismissFinished(): void;
};

/**
 * The active workout in memory (Zustand), mirrored to the phone's database on every change so
 * a reload, a crash or a killed tab loses nothing. Writes run one at a time, in order, so a
 * late save can never bring back a workout that was just finished or discarded.
 */
function createWorkoutStore(store: UserStore): StoreApi<WorkoutState> {
  let chain: Promise<unknown> = Promise.resolve();
  const queue = <T,>(fn: () => Promise<T>): Promise<T> => {
    const next = chain.then(fn);
    chain = next.catch(() => {});
    return next;
  };

  const api = createStore<WorkoutState>()((set, get) => ({
    status: 'loading',
    draft: null,
    justFinished: null,
    countingDown: false,

    async start(plan, options) {
      const restSeconds = await restDefaultSeconds(store);
      const draft = newDraft(
        {
          sessionId: newId(),
          routineId: plan.routineId,
          title: plan.title,
          startedAt: new Date().toISOString(),
          restSeconds,
          exercises: plan.exercises,
        },
        newId,
      );
      set({ draft, justFinished: null, countingDown: options?.countdown ?? true });
    },

    startCountdown() {
      if (get().draft) set({ countingDown: true });
    },

    beginNow() {
      const draft = get().draft;
      set({
        countingDown: false,
        draft: draft ? { ...draft, startedAt: new Date().toISOString() } : null,
      });
    },

    update(fn) {
      const draft = get().draft;
      if (draft) set({ draft: fn(draft) });
    },

    async discard() {
      set({ draft: null, countingDown: false });
      await chain;
    },

    async finish() {
      const draft = get().draft;
      if (!draft) return 'empty';
      const endedAt = new Date();
      const result = await queue(() => finishWorkout(store, draft, endedAt));
      if (result.outcome === 'saved') {
        set({
          draft: null,
          justFinished: {
            title: draft.title,
            summary: summarise(draft),
            durationSec: Math.round((endedAt.getTime() - Date.parse(draft.startedAt)) / 1000),
            trainingDate: trainingDate(new Date(draft.startedAt)),
            prs: result.prs,
            xp: result.xp,
            awards: result.awards,
          },
        });
      }
      return result.outcome;
    },

    dismissFinished() {
      set({ justFinished: null });
    },
  }));

  api.subscribe((state, prev) => {
    if (state.status === 'ready' && state.draft !== prev.draft) {
      void queue(() => saveDraft(store.db, state.draft));
    }
  });

  return api;
}

const WorkoutContext = createContext<StoreApi<WorkoutState> | null>(null);

export function WorkoutProvider({ children }: { children: ReactNode }) {
  const store = useStore();
  const [api] = useState(() => createWorkoutStore(store));

  useEffect(() => {
    let alive = true;
    loadDraft(store.db).then((draft) => {
      if (alive) api.setState({ status: 'ready', draft });
    });
    // The finished safety copy goes once its rows have reached the server.
    const tidy = () => {
      if (store.sync.getStatus().state === 'idle') void clearFinishedIfSynced(store.db);
    };
    tidy();
    const unsubscribe = store.sync.subscribe(tidy);
    return () => {
      alive = false;
      unsubscribe();
    };
  }, [api, store]);

  return <WorkoutContext value={api}>{children}</WorkoutContext>;
}

export function useWorkout<T>(selector: (state: WorkoutState) => T): T {
  const api = use(WorkoutContext);
  if (!api) throw new Error('useWorkout must be used inside <WorkoutProvider>');
  return useZustand(api, selector);
}
