import { addDays, daysBetween, type IsoDate, weekStart } from './time';
import { XP } from './xp';

export const TIERS = ['bronze', 'silver', 'gold', 'gem'] as const;
export type Tier = (typeof TIERS)[number];

/** Everything the awards are judged on, gathered from the phone by src/data/awards.ts. */
export type Facts = {
  workouts: number;
  sets: number;
  volumeKg: number;
  seconds: number;
  /** Records beaten (first-ever numbers don't count). */
  records: number;
  cleanDays: number;
  /** Longest run of weeks that hit the goal. */
  bestGoalStreak: number;
  maxSessionVolumeKg: number;
  /** Trained again after two or more weeks off. */
  comeback: boolean;
  /** A week with five workouts against a goal of five. */
  perfectWeek: boolean;
  benchKg: number;
  /** Latest weigh-in, null if none. */
  bodyweightKg: number | null;
  /** Heaviest single working weight on any lift. */
  maxLiftKg: number;
  /** Most clean or mostly-clean days in any one week. */
  bestCleanWeek: number;
  /** Longest run of weeks with five or more clean days. */
  cleanWeekRun: number;
  /** Most protein days in any one calendar month. */
  proteinMonth: number;
  setups: number;
  voiceSets: number;
  /** The pool closest to being tried in full: exercises tried and pool size. */
  pool: { done: number; total: number };
};

export type Progress = { value: number; target: number };

export type AwardDef = {
  kind: 'medal' | 'badge';
  /** Stable key stored with the award. */
  code: string;
  title: string;
  /** What earns it, in a few words. */
  how: string;
  /** Ladder (medals) or category (badges), for grouping. */
  group: string;
  tier: Tier | null;
  progress: (f: Facts) => Progress;
};

// ── Medals: 25 in 7 ladders ──────────────────────────────────────────────────────────────

type Ladder = {
  group: string;
  targets: readonly number[];
  value: (f: Facts) => number;
  title: (target: number) => string;
  how: (target: number) => string;
};

const plural = (n: number, word: string) =>
  `${n.toLocaleString('en-US')} ${word}${n === 1 ? '' : 's'}`;

const LADDERS: readonly Ladder[] = [
  {
    group: 'workouts',
    targets: [1, 10, 50, 100, 250],
    value: (f) => f.workouts,
    title: (n) => (n === 1 ? 'First workout' : `${n} workouts`),
    how: (n) => `Finish ${plural(n, 'workout')}`,
  },
  {
    group: 'streak',
    targets: [3, 12, 26, 52],
    value: (f) => f.bestGoalStreak,
    title: (n) => `${n}-week streak`,
    how: (n) => `Hit the weekly goal ${n} weeks in a row`,
  },
  {
    group: 'lifted',
    targets: [1_000, 10_000, 100_000, 1_000_000],
    value: (f) => f.volumeKg,
    title: (n) => `${(n / 1000).toLocaleString('en-US')} t lifted`,
    how: (n) => `Lift ${plural(n / 1000, 'tonne')} in total`,
  },
  {
    group: 'records',
    targets: [1, 25, 100],
    value: (f) => f.records,
    title: (n) => (n === 1 ? 'First record' : `${n} records`),
    how: (n) => `Beat ${plural(n, 'personal record')}`,
  },
  {
    group: 'sets',
    targets: [100, 1_000, 5_000],
    value: (f) => f.sets,
    title: (n) => `${n.toLocaleString('en-US')} sets`,
    how: (n) => `Log ${n.toLocaleString('en-US')} sets`,
  },
  {
    group: 'time',
    targets: [36_000, 180_000, 360_000],
    value: (f) => f.seconds,
    title: (n) => `${n / 3600} hours`,
    how: (n) => `Train for ${n / 3600} hours in total`,
  },
  {
    group: 'clean',
    targets: [7, 30, 100],
    value: (f) => f.cleanDays,
    title: (n) => `${n} clean days`,
    how: (n) => `Log ${n} clean or mostly-clean days`,
  },
];

/** Bronze for getting started, silver for habit, gold for serious, gem for legend (the top of a ladder of four or five). */
function tiersFor(count: number): Tier[] {
  if (count >= 5) return ['bronze', 'bronze', 'silver', 'gold', 'gem'];
  if (count === 4) return ['bronze', 'silver', 'gold', 'gem'];
  return ['bronze', 'silver', 'gold'];
}

export const MEDALS: readonly AwardDef[] = LADDERS.flatMap((ladder) => {
  const tiers = tiersFor(ladder.targets.length);
  return ladder.targets.map(
    (target, i): AwardDef => ({
      kind: 'medal',
      code: `${ladder.group}-${target}`,
      title: ladder.title(target),
      how: ladder.how(target),
      group: ladder.group,
      tier: tiers[i] ?? 'bronze',
      progress: (f) => ({ value: ladder.value(f), target }),
    }),
  );
});

// ── Kuma badges: 12 special moments ──────────────────────────────────────────────────────

const flag = (on: boolean): Progress => ({ value: on ? 1 : 0, target: 1 });

const BADGE_LIST: Omit<AwardDef, 'kind' | 'tier'>[] = [
  {
    code: 'first-rep',
    title: 'First Rep',
    how: 'Finish your first workout',
    group: 'moments',
    progress: (f) => ({ value: f.workouts, target: 1 }),
  },
  {
    code: 'perfect-week',
    title: 'Perfect Week',
    how: 'Train 5 of 5 days in a week',
    group: 'moments',
    progress: (f) => flag(f.perfectWeek),
  },
  {
    code: 'ten-tonne-day',
    title: '10-Tonne Day',
    how: 'Lift 10 tonnes in one workout',
    group: 'moments',
    progress: (f) => ({ value: f.maxSessionVolumeKg, target: 10_000 }),
  },
  {
    code: 'comeback-kuma',
    title: 'Comeback Kuma',
    how: 'Train again after 2 or more weeks off',
    group: 'moments',
    progress: (f) => flag(f.comeback),
  },
  {
    code: 'bodyweight-bench',
    title: 'Bodyweight Bench',
    how: 'Bench press your own bodyweight',
    group: 'strength',
    progress: (f) => ({ value: f.benchKg, target: f.bodyweightKg ?? Number.POSITIVE_INFINITY }),
  },
  {
    code: 'plate-club',
    title: 'Plate Club',
    how: 'Lift 100 kg on any exercise',
    group: 'strength',
    progress: (f) => ({ value: f.maxLiftKg, target: 100 }),
  },
  {
    code: 'clean-week',
    title: 'Clean Week',
    how: '5 clean days in one week',
    group: 'food',
    progress: (f) => ({ value: f.bestCleanWeek, target: 5 }),
  },
  {
    code: 'clean-month',
    title: 'Clean Month',
    how: '4 clean weeks in a row',
    group: 'food',
    progress: (f) => ({ value: f.cleanWeekRun, target: 4 }),
  },
  {
    code: 'protein-pro',
    title: 'Protein Pro',
    how: '25 protein days in a month',
    group: 'food',
    progress: (f) => ({ value: f.proteinMonth, target: 25 }),
  },
  {
    code: 'setup-master',
    title: 'Setup Master',
    how: 'Save 10 machine setups',
    group: 'habits',
    progress: (f) => ({ value: f.setups, target: 10 }),
  },
  {
    code: 'voice-logger',
    title: 'Voice Logger',
    how: 'Log 50 sets by voice',
    group: 'habits',
    progress: (f) => ({ value: f.voiceSets, target: 50 }),
  },
  {
    code: 'pool-explorer',
    title: 'Pool Explorer',
    how: 'Try every exercise in one slot pool',
    group: 'habits',
    progress: (f) => ({ value: f.pool.done, target: Math.max(2, f.pool.total) }),
  },
];

export const BADGES: readonly AwardDef[] = BADGE_LIST.map((b) => ({
  ...b,
  kind: 'badge' as const,
  tier: null,
}));

export const AWARDS: readonly AwardDef[] = [...MEDALS, ...BADGES];

export type AwardStatus = AwardDef & Progress & { earned: boolean; fraction: number };

/** Every award with its progress; earned means the target is met. */
export function statuses(facts: Facts): AwardStatus[] {
  return AWARDS.map((def) => {
    const { value, target } = def.progress(facts);
    const earned = target > 0 && Number.isFinite(target) && value >= target;
    const fraction = Number.isFinite(target) && target > 0 ? Math.min(1, value / target) : 0;
    return { ...def, value, target, earned, fraction };
  });
}

/** What these facts earn that isn't on file yet. */
export const newlyEarned = (
  all: readonly AwardStatus[],
  onFile: ReadonlySet<string>,
): AwardStatus[] => all.filter((a) => a.earned && !onFile.has(a.code));

export const awardXp = (a: Pick<AwardDef, 'kind' | 'tier'>): number =>
  a.kind === 'badge' ? XP.badge : XP.medal[a.tier ?? 'bronze'];

/** The few not-yet-earned awards that are nearest (by share done). */
export const closest = (all: readonly AwardStatus[], count = 3): AwardStatus[] =>
  all
    .filter((a) => !a.earned && a.fraction > 0)
    .sort((a, b) => b.fraction - a.fraction)
    .slice(0, count);

// ── Facts that need a little logic ───────────────────────────────────────────────────────

/** Any two workouts 15 or more days apart (14 full days off). */
export function hasComeback(trainingDates: readonly string[]): boolean {
  const sorted = [...new Set(trainingDates)].sort();
  return sorted.some((d, i) => i > 0 && daysBetween(sorted[i - 1] as IsoDate, d as IsoDate) >= 15);
}

/** A week with at least five training days whose recorded goal was five or more. */
export function hadPerfectWeek(
  trainingDates: readonly string[],
  goalOfWeek: (week: IsoDate) => number | null,
): boolean {
  const perWeek = new Map<IsoDate, Set<string>>();
  for (const d of trainingDates) {
    const w = weekStart(d as IsoDate);
    perWeek.set(w, (perWeek.get(w) ?? new Set()).add(d));
  }
  return [...perWeek].some(([week, days]) => days.size >= 5 && (goalOfWeek(week) ?? 0) >= 5);
}

type FoodDayLike = { date: string; clean: boolean; protein: boolean };

export function bestCleanWeek(days: readonly FoodDayLike[]): number {
  const perWeek = new Map<string, number>();
  for (const d of days) {
    if (d.clean)
      perWeek.set(
        weekStart(d.date as IsoDate),
        (perWeek.get(weekStart(d.date as IsoDate)) ?? 0) + 1,
      );
  }
  return Math.max(0, ...perWeek.values());
}

/** Longest run of consecutive weeks with five or more clean days. */
export function cleanWeekRun(days: readonly FoodDayLike[]): number {
  const perWeek = new Map<string, number>();
  for (const d of days) {
    if (d.clean)
      perWeek.set(
        weekStart(d.date as IsoDate),
        (perWeek.get(weekStart(d.date as IsoDate)) ?? 0) + 1,
      );
  }
  const good = [...perWeek]
    .filter(([, n]) => n >= 5)
    .map(([w]) => w)
    .sort();
  let best = 0;
  let run = 0;
  good.forEach((w, i) => {
    run = i > 0 && addDays(good[i - 1] as IsoDate, 7) === w ? run + 1 : 1;
    best = Math.max(best, run);
  });
  return best;
}

export function proteinMonth(days: readonly FoodDayLike[]): number {
  const perMonth = new Map<string, number>();
  for (const d of days)
    if (d.protein) perMonth.set(d.date.slice(0, 7), (perMonth.get(d.date.slice(0, 7)) ?? 0) + 1);
  return Math.max(0, ...perMonth.values());
}
