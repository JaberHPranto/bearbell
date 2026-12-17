import { useMemo, useState } from 'react';
import { toFoodEntries, useFoodLogs, useFoodSettings } from '@/data/daily';
import { useExerciseList } from '@/data/exercises';
import { type RecordEntry, useLoggedSets, useRecords } from '@/data/stats';
import { cleanDaysPerWeek, foodCalendar, proteinDays, tagTrends } from '@/domain/food';
import { currentBests } from '@/domain/records';
import { trainingDate } from '@/domain/time';
import {
  compactVolume,
  formatVolume,
  muscleSplit,
  strengthSeries,
  type WeekVolume,
  weeklyVolume,
} from '@/domain/volume';
import { formatKg } from '@/domain/workout';
import { Card } from '@/ui/card';
import { EmptyState } from '@/ui/empty-state';
import { inputClass } from '@/ui/field';
import { GROUP_LABEL } from '../exercises/labels';
import { BarChart, FoodCalendar, LineChart, shortDate } from './charts';
import { RecencyCard } from './recency-card';
import { recordText } from './records-text';

const VOLUME_WEEKS = 8;
const SPLIT_DAYS = 28;

export function StatsScreen() {
  const sets = useLoggedSets();
  const records = useRecords();
  const exercises = useExerciseList();
  const today = useMemo(() => trainingDate(new Date()), []);
  const names = useMemo(() => new Map((exercises ?? []).map((e) => [e.id, e.name])), [exercises]);

  const volume = useMemo(() => weeklyVolume(sets ?? [], today, VOLUME_WEEKS), [sets, today]);
  const split = useMemo(() => muscleSplit(sets ?? [], today, SPLIT_DAYS), [sets, today]);

  if (!sets || !records) return null;
  if (sets.length === 0) {
    return (
      <EmptyState pose="clipboard" title="Nothing to chart yet">
        Finish a workout and your volume, muscle split and strength show up here.
      </EmptyState>
    );
  }

  const splitTotal = split.reduce((n, g) => n + g.sets, 0);
  const splitTop = Math.max(1, ...split.map((g) => g.sets));
  const thisWeek = volume.at(-1);
  const lastWeek = volume.at(-2);

  return (
    <div className="flex flex-col gap-3">
      <Card className="flex flex-col gap-2">
        <h2 className="font-display text-lg font-semibold">Weekly volume</h2>
        <p className="text-[13px] font-bold text-muted">
          Working sets, weight × reps, in kg. Weeks start on Monday.
        </p>
        <BarChart
          bars={volume.map((w) => ({
            label: w.weekStart.slice(8).replace(/^0/, ''),
            value: w.volumeKg,
            valueLabel: compactVolume(w.volumeKg),
          }))}
          summary={`Weekly volume for the last ${VOLUME_WEEKS} weeks: ${volume
            .map((w) => `week of ${shortDate(w.weekStart)} ${formatVolume(w.volumeKg)} kg`)
            .join(', ')}`}
        />
        <dl className="grid grid-cols-2 gap-2">
          <WeekFigure title="This week" week={thisWeek} />
          <WeekFigure title="Last week" week={lastWeek} />
        </dl>
      </Card>

      <RecencyCard />

      <Card className="flex flex-col gap-3">
        <h2 className="font-display text-lg font-semibold">Muscle split</h2>
        <p className="text-[13px] font-bold text-muted">
          Working sets in the last {SPLIT_DAYS / 7} weeks. The % is each group’s share of all{' '}
          {splitTotal} sets; the longest bar is your most-trained group.
        </p>
        <ul className="flex flex-col gap-2.5">
          {split.map((g) => (
            <li key={g.group} className="flex flex-col gap-1">
              <div className="flex items-baseline justify-between text-sm font-extrabold">
                <span>{GROUP_LABEL[g.group]}</span>
                <span className="text-muted tabular-nums">
                  {g.sets} set{g.sets === 1 ? '' : 's'}
                  {splitTotal > 0 ? ` · ${Math.round(g.share * 100)}%` : ''}
                </span>
              </div>
              <div className="h-2 overflow-hidden rounded-full bg-sub">
                <div
                  className="h-full rounded-full bg-ember"
                  style={{ width: `${(g.sets / splitTop) * 100}%` }}
                />
              </div>
            </li>
          ))}
        </ul>
      </Card>

      <Strength sets={sets} records={records} names={names} />
      <FoodStats today={today} />
    </div>
  );
}

function WeekFigure({ title, week }: { title: string; week: WeekVolume | undefined }) {
  const workouts = week?.workouts ?? 0;
  return (
    <div className="flex flex-col gap-0.5 rounded-tile bg-sub px-3 py-2">
      <dt className="text-xs font-extrabold text-muted">{title}</dt>
      <dd className="font-display text-lg font-semibold tabular-nums">
        {formatVolume(week?.volumeKg ?? 0)} kg
      </dd>
      <dd className="text-xs font-bold text-muted">
        {workouts} workout{workouts === 1 ? '' : 's'}
      </dd>
    </div>
  );
}

function Strength({
  sets,
  records,
  names,
}: {
  sets: NonNullable<ReturnType<typeof useLoggedSets>>;
  records: RecordEntry[];
  names: ReadonlyMap<string, string>;
}) {
  // Exercises with at least one estimable set, most trained first.
  const options = useMemo(() => {
    const ids = [...new Set(sets.map((s) => s.exerciseId))];
    return ids
      .map((id) => ({ id, series: strengthSeries(sets, id) }))
      .filter((o) => o.series.length > 0 && names.has(o.id))
      .sort(
        (a, b) =>
          b.series.length - a.series.length ||
          (names.get(a.id) ?? '').localeCompare(names.get(b.id) ?? ''),
      );
  }, [sets, names]);
  const [chosen, setChosen] = useState<string | null>(null);
  const current = options.find((o) => o.id === chosen) ?? options[0];

  if (!current) return null;
  const prDates = new Set(
    records
      .filter((r) => r.exerciseId === current.id && r.kind === 'e1rm' && !r.isBaseline)
      .map((r) => trainingDate(new Date(r.achievedAt))),
  );
  const bests = currentBests(records.filter((r) => r.exerciseId === current.id));
  const order = { heaviest: 0, e1rm: 1, most_reps_at_weight: 2 } as const;
  const shown = [
    ...bests.filter((b) => b.kind !== 'most_reps_at_weight'),
    ...bests
      .filter((b) => b.kind === 'most_reps_at_weight')
      .sort((a, b) => b.weightKg - a.weightKg)
      .slice(0, 1),
  ].sort((a, b) => order[a.kind] - order[b.kind]);
  const points = current.series.map((p) => ({
    label: shortDate(p.date),
    value: p.e1rm,
    pr: prDates.has(p.date),
  }));

  return (
    <Card className="flex flex-col gap-3">
      <h2 className="font-display text-lg font-semibold">Strength</h2>
      <label className="flex flex-col gap-1.5">
        <span className="text-xs font-extrabold tracking-wide text-muted uppercase">Exercise</span>
        <select
          className={inputClass}
          value={current.id}
          onChange={(e) => setChosen(e.target.value)}
        >
          {options.map((o) => (
            <option key={o.id} value={o.id}>
              {names.get(o.id)}
            </option>
          ))}
        </select>
      </label>
      {points.length > 1 ? (
        <>
          <LineChart
            points={points}
            unit="kg"
            summary={`Estimated one-rep max for ${names.get(current.id)}: ${points
              .map((p) => `${p.label} ${formatKg(p.value)} kg`)
              .join(', ')}`}
          />
          <p className="text-[13px] font-bold text-muted">
            Estimated 1RM per workout, kg. <span className="text-ember-ink">Honey dots</span> are
            records.
          </p>
        </>
      ) : (
        <p className="text-sm font-bold text-muted">
          One workout so far ({formatKg(points[0]?.value ?? 0)} kg estimated 1RM). The line starts
          with the next one.
        </p>
      )}
      {shown.length > 0 && (
        <ul className="grid grid-cols-1 gap-1.5">
          {shown.map((r) => (
            <li
              key={`${r.kind}-${r.weightKg}`}
              className="flex items-center justify-between rounded-tile bg-sub px-3 py-2 text-sm font-extrabold"
            >
              <span className="text-muted">Best</span>
              <span>{recordText(r)}</span>
            </li>
          ))}
        </ul>
      )}
    </Card>
  );
}

const FOOD_WEEKS = 12;

function FoodStats({ today }: { today: ReturnType<typeof trainingDate> }) {
  const logs = useFoodLogs();
  const settings = useFoodSettings();
  const entries = useMemo(() => toFoodEntries(logs ?? []), [logs]);
  if (!logs || !settings || logs.length === 0) return null;

  const calendar = foodCalendar(entries, today, FOOD_WEEKS);
  const perWeek = cleanDaysPerWeek(entries, today, 8);
  const tags = tagTrends(entries, today, 30).slice(0, 5);
  const protein = proteinDays(entries, today, 30);

  return (
    <Card className="flex flex-col gap-3">
      <h2 className="font-display text-lg font-semibold">Food</h2>
      <FoodCalendar
        weeks={calendar}
        summary={`Food calendar for the last ${FOOD_WEEKS} weeks: ${logs.length} days answered`}
      />
      <p className="text-[13px] font-bold text-muted">
        Mint is clean, light mint is mostly clean, grey is junk, dashed is a planned treat.
      </p>
      <h3 className="text-xs font-extrabold tracking-wide text-muted uppercase">
        Clean days per week (goal {settings.cleanGoal})
      </h3>
      <BarChart
        bars={perWeek.map((w) => ({
          label: w.weekStart.slice(8).replace(/^0/, ''),
          value: w.cleanDays,
        }))}
        summary={`Clean days per week: ${perWeek.map((w) => `week of ${shortDate(w.weekStart)} ${w.cleanDays}`).join(', ')}`}
      />
      {protein.answered > 0 && (
        <p className="text-sm font-bold">
          Enough protein on {protein.yes} of {protein.answered} answered days (last 30 days).
        </p>
      )}
      {tags.length > 0 && (
        <ul className="flex flex-wrap gap-1.5">
          {tags.map((t) => (
            <li key={t.tag} className="rounded-full bg-sub px-3 py-1 text-[13px] font-extrabold">
              {t.tag} · {t.count}
            </li>
          ))}
        </ul>
      )}
    </Card>
  );
}
