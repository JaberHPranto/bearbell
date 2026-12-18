import { useMemo, useState } from 'react';
import { toFoodEntries, useFoodLogs, useFoodSettings } from '@/data/daily';
import { useExerciseList } from '@/data/exercises';
import { type RecordEntry, useLoggedSets, useRecords } from '@/data/stats';
import { cleanDaysPerWeek, foodCalendar, proteinDays, tagTrends } from '@/domain/food';
import { firstTrainingDate, type PeriodKind, periodAt } from '@/domain/periods';
import { currentBests } from '@/domain/records';
import { trainingDate } from '@/domain/time';
import { strengthSeries } from '@/domain/volume';
import { formatKg } from '@/domain/workout';
import { Card } from '@/ui/card';
import { EmptyState } from '@/ui/empty-state';
import { inputClass } from '@/ui/field';
import { BarChart, FoodCalendar, LineChart, shortDate } from './charts';
import { MuscleCard, PeriodPicker, VolumeCard } from './period-stats';
import { RecencyCard } from './recency-card';
import { recordText } from './records-text';

export function StatsScreen() {
  const sets = useLoggedSets();
  const records = useRecords();
  const exercises = useExerciseList();
  const today = useMemo(() => trainingDate(new Date()), []);
  const names = useMemo(() => new Map((exercises ?? []).map((e) => [e.id, e.name])), [exercises]);
  const [kind, setKind] = useState<PeriodKind>('week');
  const [offset, setOffset] = useState(0);
  const period = useMemo(() => periodAt(kind, today, offset), [kind, today, offset]);
  const firstWorkout = useMemo(() => firstTrainingDate(sets ?? []), [sets]);

  if (!sets || !records) return null;
  if (sets.length === 0) {
    return (
      <EmptyState pose="clipboard" title="Nothing to chart yet">
        Finish a workout and your volume, muscle split and strength show up here.
      </EmptyState>
    );
  }

  const earlier = periodAt(kind, today, offset - 1);
  const canGoBack = firstWorkout !== null && earlier.end >= firstWorkout;

  return (
    <div className="flex flex-col gap-3">
      <PeriodPicker
        period={period}
        canGoBack={canGoBack}
        onKind={(k) => {
          setKind(k);
          setOffset(0);
        }}
        onStep={(by) => setOffset((o) => Math.min(0, o + by))}
      />
      <VolumeCard sets={sets} period={period} today={today} />
      <MuscleCard sets={sets} period={period} today={today} firstWorkout={firstWorkout} />
      <RecencyCard />
      <Strength sets={sets} records={records} names={names} />
      <FoodStats today={today} />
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
        bars={perWeek.map((w, i) => ({
          label: w.weekStart.slice(8).replace(/^0/, ''),
          value: w.cleanDays,
          strong: i === perWeek.length - 1,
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
