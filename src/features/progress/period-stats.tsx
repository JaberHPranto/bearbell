import { ArrowLeft01Icon, ArrowRight01Icon } from '@hugeicons/core-free-icons';
import { motion } from 'motion/react';
import {
  comparisonPeriod,
  type MuscleStatus,
  type MuscleWeek,
  muscleWeeks,
  PERIOD_KINDS,
  type Period,
  type PeriodKind,
  PREVIOUS_NAME,
  percentChange,
  periodDates,
  periodTitle,
  periodTotals,
  volumeBuckets,
  WEEKLY_SET_TARGET,
} from '@/domain/periods';
import type { IsoDate } from '@/domain/time';
import { compactVolume, formatVolume, type LoggedSet } from '@/domain/volume';
import { Card } from '@/ui/card';
import { cn } from '@/ui/cn';
import { Icon } from '@/ui/icon';
import { spring } from '@/ui/motion';
import { GROUP_LABEL } from '../exercises/labels';
import { BarChart } from './charts';

const KIND_LABEL: Record<PeriodKind, string> = {
  week: 'Week',
  fortnight: '2 weeks',
  month: 'Month',
  quarter: '3 months',
};

/** Week | 2 weeks | Month | 3 months, and ‹ › to step through windows of that size. */
export function PeriodPicker({
  period,
  canGoBack,
  onKind,
  onStep,
}: {
  period: Period;
  canGoBack: boolean;
  onKind: (kind: PeriodKind) => void;
  onStep: (by: -1 | 1) => void;
}) {
  return (
    <div className="flex flex-col gap-2">
      <fieldset className="flex gap-1 rounded-2xl bg-sub p-1">
        <legend className="sr-only">Show stats for</legend>
        {PERIOD_KINDS.map((kind) => {
          const active = kind === period.kind;
          return (
            <button
              key={kind}
              type="button"
              aria-pressed={active}
              onClick={() => onKind(kind)}
              className={cn(
                'relative flex min-h-11 flex-1 items-center justify-center rounded-xl text-[13px] font-extrabold transition-colors duration-200',
                active ? 'text-ink' : 'text-muted',
              )}
            >
              {active && (
                <motion.span
                  layoutId="stats-period"
                  transition={spring.snappy}
                  aria-hidden
                  className="absolute inset-0 rounded-xl bg-surface shadow-card"
                />
              )}
              <span className="relative">{KIND_LABEL[kind]}</span>
            </button>
          );
        })}
      </fieldset>
      <div className="flex items-center gap-2">
        <StepButton
          label={`Previous ${KIND_LABEL[period.kind].toLowerCase()}`}
          icon={ArrowLeft01Icon}
          disabled={!canGoBack}
          onClick={() => onStep(-1)}
        />
        <div className="flex flex-1 flex-col items-center" aria-live="polite">
          <span className="font-display text-base font-semibold">{periodTitle(period)}</span>
          <span className="text-xs font-bold text-muted">{periodDates(period)}</span>
        </div>
        <StepButton
          label={`Next ${KIND_LABEL[period.kind].toLowerCase()}`}
          icon={ArrowRight01Icon}
          disabled={period.offset >= 0}
          onClick={() => onStep(1)}
        />
      </div>
    </div>
  );
}

function StepButton({
  label,
  icon,
  disabled,
  onClick,
}: {
  label: string;
  icon: typeof ArrowLeft01Icon;
  disabled: boolean;
  onClick: () => void;
}) {
  return (
    <button
      type="button"
      aria-label={label}
      disabled={disabled}
      onClick={onClick}
      className="flex size-11 items-center justify-center rounded-full bg-sub text-ink transition-opacity active:bg-line disabled:opacity-35"
    >
      <Icon icon={icon} size={18} />
    </button>
  );
}

/** Total volume for the window, how it compares with the one before, and the bars. */
export function VolumeCard({
  sets,
  period,
  today,
}: {
  sets: readonly LoggedSet[];
  period: Period;
  today: IsoDate;
}) {
  const totals = periodTotals(sets, period);
  const against = comparisonPeriod(period, today);
  const before = periodTotals(sets, against.period);
  const change = percentChange(totals.volumeKg, before.volumeKg);
  const buckets = volumeBuckets(sets, period, today);
  const top = Math.max(...buckets.map((b) => b.volumeKg));
  // Seven bars have room for every total; denser charts label only the biggest.
  const labelAll = buckets.length <= 7;

  return (
    <Card className="flex flex-col gap-2">
      <div className="flex items-baseline justify-between gap-2">
        <h2 className="font-display text-lg font-semibold">Volume</h2>
        <span className="text-xs font-bold text-muted">
          {period.kind === 'quarter' ? 'per week' : 'per day'}
        </span>
      </div>
      <p className="font-display text-3xl font-semibold tabular-nums">
        {formatVolume(totals.volumeKg)} <span className="text-base text-muted">kg</span>
      </p>
      <p className="text-[13px] font-bold text-muted">
        {totals.workouts} workout{totals.workouts === 1 ? '' : 's'} · {totals.sets} working set
        {totals.sets === 1 ? '' : 's'}
        {change !== null && (
          <>
            {' · '}
            <span className={change >= 0 ? 'text-ember-ink' : undefined}>
              {change >= 0 ? '+' : '−'}
              {Math.abs(change)}%
            </span>{' '}
            vs {PREVIOUS_NAME[period.kind][against.soFar ? 'soFar' : 'whole']}
          </>
        )}
      </p>
      {totals.volumeKg > 0 ? (
        <BarChart
          bars={buckets.map((b) => ({
            key: b.date,
            label: b.label,
            value: b.volumeKg,
            valueLabel:
              b.volumeKg > 0 && (labelAll || b.volumeKg === top)
                ? compactVolume(b.volumeKg)
                : undefined,
            strong: true,
            marker: b.today && period.kind !== 'quarter',
          }))}
          summary={`Volume by ${period.kind === 'quarter' ? 'week' : 'day'}, ${periodTitle(period)}: ${buckets
            .filter((b) => b.volumeKg > 0)
            .map((b) => `${b.date} ${formatVolume(b.volumeKg)} kg`)
            .join(', ')}`}
        />
      ) : (
        <p className="py-6 text-center text-sm font-bold text-muted">
          No working sets in this {KIND_LABEL[period.kind].toLowerCase()}.
        </p>
      )}
      <p className="text-xs font-bold text-muted">Working sets, weight × reps.</p>
    </Card>
  );
}

const STATUS_TEXT: Record<MuscleStatus, string> = {
  none: 'Not trained',
  low: 'Below target',
  on: 'On target',
  high: 'Above target',
};

const formatSets = (n: number) => (Number.isInteger(n) ? String(n) : n.toFixed(1));

/** Working sets a week per muscle group, each against the 10–20 target band. */
export function MuscleCard({
  sets,
  period,
  today,
  firstWorkout,
}: {
  sets: readonly LoggedSet[];
  period: Period;
  today: IsoDate;
  firstWorkout: IsoDate | null;
}) {
  const groups = muscleWeeks(sets, period, today, firstWorkout);
  const single = period.kind === 'week';
  // The axis reaches past the band so "above target" has room to show.
  const axis = Math.max(WEEKLY_SET_TARGET.high + 5, ...groups.map((g) => g.perWeek));
  const pct = (n: number) => `${(n / axis) * 100}%`;

  return (
    <Card className="flex flex-col gap-3">
      <h2 className="font-display text-lg font-semibold">Sets per muscle</h2>
      <p className="text-[13px] font-bold text-muted">
        {single
          ? 'Working sets this week, by each exercise’s main muscle.'
          : 'Average working sets a week, by each exercise’s main muscle.'}{' '}
        The shaded band is the {WEEKLY_SET_TARGET.low}–{WEEKLY_SET_TARGET.high} a week most lifters
        aim for.
      </p>
      <ul className="flex flex-col gap-3">
        {groups.map((g) => (
          <MuscleRow key={g.group} group={g} single={single} pct={pct} />
        ))}
      </ul>
    </Card>
  );
}

function MuscleRow({
  group: g,
  single,
  pct,
}: {
  group: MuscleWeek;
  single: boolean;
  pct: (n: number) => string;
}) {
  const value = single
    ? `${g.sets} set${g.sets === 1 ? '' : 's'}`
    : `${formatSets(g.perWeek)} a week`;
  return (
    <li className="flex flex-col gap-1.5">
      <div className="flex items-baseline justify-between gap-2 text-sm font-extrabold">
        <span>{GROUP_LABEL[g.group]}</span>
        <span className="flex items-baseline gap-2 tabular-nums">
          <span>{value}</span>
          <span className={cn('text-xs', g.status === 'on' ? 'text-ember-ink' : 'text-muted')}>
            {STATUS_TEXT[g.status]}
          </span>
        </span>
      </div>
      <div className="relative h-2.5 overflow-hidden rounded-full bg-sub">
        <div
          aria-hidden
          className="absolute inset-y-0 bg-ember-soft"
          style={{
            left: pct(WEEKLY_SET_TARGET.low),
            width: pct(WEEKLY_SET_TARGET.high - WEEKLY_SET_TARGET.low),
          }}
        />
        <div
          className={cn('relative h-full rounded-full', 'bg-ember')}
          style={{ width: pct(g.perWeek) }}
        />
      </div>
    </li>
  );
}
