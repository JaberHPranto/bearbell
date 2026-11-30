import type { RecapFacts } from '@shared/ai/features/recap.ts';
import type { FoodRating, Muscle, ProteinAnswer, RecordKind, SetKind } from '@shared/vocab.ts';
import { countsAsClean } from './food';
import { addDays, type IsoDate, weekday, weekStart } from './time';
import { muscleSplit } from './volume';

/** Which week's recap to show today, and whether it may be written now. */
export type RecapWeek = { weekStart: IsoDate; canWrite: boolean };

/**
 * Saturday and Sunday: this week's recap, written on the first look. Monday: last week's, shown
 * if it exists but never written late. Other days show none, so Today stays quiet midweek.
 */
export function recapWeek(today: IsoDate): RecapWeek | null {
  const day = weekday(today);
  if (day >= 6) return { weekStart: weekStart(today), canWrite: true };
  if (day === 1) return { weekStart: addDays(weekStart(today), -7), canWrite: false };
  return null;
}

export type RecapSet = {
  kind: SetKind;
  weightKg: number;
  reps: number;
  muscle: Muscle;
  exerciseId: string;
};

export type RecapInput = {
  weekStart: IsoDate;
  goal: number;
  cleanGoal: number;
  streakWeeks: number;
  /** The week's finished workouts, with their sets. */
  sessions: readonly { trainingDate: IsoDate; title: string; sets: readonly RecapSet[] }[];
  /** Volume of the week before; null when nothing was trained then. */
  prevVolumeKg: number | null;
  /** Bests set this week, first-ever numbers already left out. */
  records: readonly { exercise: string; kind: RecordKind; value: number; weightKg: number }[];
  daily: readonly {
    quality: number | null;
    energy: number | null;
    sleep: number | null;
    soreness: number | null;
  }[];
  food: readonly {
    rating: FoodRating;
    protein: ProteinAnswer | null;
    tags: readonly string[];
  }[];
  /** The person's own list of slip tags, which the food summary is limited to. */
  slipTags: readonly string[];
};

const DAYS = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'] as const;
const round1 = (n: number) => Math.round(n * 10) / 10;
const volume = (sets: readonly RecapSet[]) =>
  sets.reduce((sum, s) => (s.kind === 'working' ? sum + s.weightKg * s.reps : sum), 0);
const average = (values: readonly (number | null)[]): number | null => {
  const known = values.filter((v): v is number => v !== null);
  return known.length === 0 ? null : round1(known.reduce((a, b) => a + b, 0) / known.length);
};

/** The week boiled down to the numbers the model may talk about. */
export function buildRecapFacts(input: RecapInput): RecapFacts {
  const workouts = input.sessions.map((s) => ({
    day: DAYS[weekday(s.trainingDate) - 1] ?? 'Mon',
    title: s.title,
    sets: s.sets.filter((x) => x.kind === 'working').length,
    volumeKg: Math.round(volume(s.sets)),
  }));
  const everySet = input.sessions.flatMap((s) =>
    s.sets.map((x) => ({ ...x, trainingDate: s.trainingDate })),
  );
  const weekEnd = addDays(input.weekStart, 6);

  const slips = new Map<string, { label: string; count: number }>();
  const known = new Map(input.slipTags.map((t) => [t.toLowerCase(), t]));
  for (const entry of input.food)
    for (const tag of entry.tags) {
      const label = known.get(tag.toLowerCase());
      if (label) slips.set(label, { label, count: (slips.get(label)?.count ?? 0) + 1 });
    }

  const answeredDaily = input.daily.filter(
    (d) => d.quality !== null || d.energy !== null || d.sleep !== null || d.soreness !== null,
  );
  const answeredProtein = input.food.filter((f) => f.protein !== null);

  return {
    weekStart: input.weekStart,
    goal: input.goal,
    trainedDays: new Set(input.sessions.map((s) => s.trainingDate)).size,
    streakWeeks: input.streakWeeks,
    workouts: workouts.slice(0, 14),
    volumeKg: Math.round(volume(everySet)),
    prevVolumeKg: input.prevVolumeKg === null ? null : Math.round(input.prevVolumeKg),
    records: input.records.slice(0, 6).map((r) => ({ ...r })),
    muscles: muscleSplit(everySet, weekEnd, 7)
      .filter((g) => g.sets > 0)
      .slice(0, 8)
      .map((g) => ({ group: g.group, sets: g.sets })),
    feel:
      answeredDaily.length === 0
        ? null
        : {
            quality: average(answeredDaily.map((d) => d.quality)),
            energy: average(answeredDaily.map((d) => d.energy)),
            sleep: average(answeredDaily.map((d) => d.sleep)),
            soreDays: answeredDaily.filter((d) => d.soreness === 3).length,
          },
    food: {
      answeredDays: input.food.length,
      cleanDays: input.food.filter((f) => countsAsClean(f.rating)).length,
      cleanGoal: input.cleanGoal,
      topSlips: [...slips.values()]
        .sort((a, b) => b.count - a.count || a.label.localeCompare(b.label))
        .slice(0, 3)
        .map((s) => s.label),
      proteinYesDays: answeredProtein.filter((f) => f.protein === 'yes').length,
      proteinAnsweredDays: answeredProtein.length,
    },
  };
}
