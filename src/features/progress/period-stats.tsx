import { Popover } from '@base-ui/react/popover';
import { Select } from '@base-ui/react/select';
import { ArrowDown01Icon, ArrowRight01Icon, Tick02Icon } from '@hugeicons/core-free-icons';
import type { Muscle } from '@shared/vocab.ts';
import { Link } from '@tanstack/react-router';
import { type CSSProperties, useRef } from 'react';
import { useSessionList } from '@/data/history';
import {
  comparisonPeriod,
  groupOfMuscle,
  type MuscleStatus,
  muscleWeeks,
  PERIOD_KINDS,
  type Period,
  type PeriodKind,
  PREVIOUS_NAME,
  percentChange,
  periodAt,
  periodDates,
  periodTotals,
  type VolumeBucket,
  volumeBuckets,
  WEEKLY_SET_TARGET,
} from '@/domain/periods';
import { addDays, type IsoDate } from '@/domain/time';
import { compactVolume, formatVolume, type LoggedSet } from '@/domain/volume';
import { Card } from '@/ui/card';
import { cn } from '@/ui/cn';
import { Icon } from '@/ui/icon';
import { GROUP_LABEL } from '../exercises/labels';
import { BodyHeat, type HeatLevel } from '../workout/body-map';
import { shortDate } from './charts';

const KIND_LABEL: Record<PeriodKind, string> = {
  week: 'Week',
  fortnight: '2 weeks',
  month: 'Month',
  quarter: '3 months',
};

const OPTION_LABEL: Record<PeriodKind, string> = {
  week: 'This week',
  fortnight: 'Last 2 weeks',
  month: 'This month',
  quarter: 'Last 3 months',
};

/** A dropdown for the window the cards below show; each option carries its dates. */
export function PeriodPicker({
  kind: current,
  today,
  onKind,
}: {
  kind: PeriodKind;
  today: IsoDate;
  onKind: (kind: PeriodKind) => void;
}) {
  return (
    <Select.Root
      value={current}
      onValueChange={(v) => v && onKind(v as PeriodKind)}
      items={PERIOD_KINDS.map((k) => ({ value: k, label: OPTION_LABEL[k] }))}
    >
      <div className="flex items-center justify-between gap-3">
        <Select.Label className="text-sm font-extrabold text-muted">Showing</Select.Label>
        <Select.Trigger className="flex h-11 items-center gap-1.5 rounded-full border-[1.5px] border-line bg-surface pr-3 pl-4 text-sm font-extrabold text-ink outline-offset-2 focus-visible:outline-2 focus-visible:outline-ember active:bg-sub data-[popup-open]:border-ember">
          <Select.Value />
          <span className="font-bold text-muted">· {periodDates(periodAt(current, today, 0))}</span>
          <Select.Icon className="text-muted transition-transform duration-200 data-[popup-open]:rotate-180">
            <Icon icon={ArrowDown01Icon} size={16} />
          </Select.Icon>
        </Select.Trigger>
      </div>
      <Select.Portal>
        <Select.Positioner alignItemWithTrigger={false} side="bottom" align="end" sideOffset={6}>
          <Select.Popup className="min-w-[var(--anchor-width)] origin-[var(--transform-origin)] rounded-tile border border-line bg-surface p-1.5 shadow-card transition-[transform,opacity] duration-150 data-[ending-style]:scale-95 data-[ending-style]:opacity-0 data-[starting-style]:scale-95 data-[starting-style]:opacity-0">
            {PERIOD_KINDS.map((k) => (
              <Select.Item
                key={k}
                value={k}
                className="flex min-h-11 cursor-default items-center gap-3 rounded-xl px-3 outline-none select-none data-[highlighted]:bg-sub data-[selected]:text-ember-ink"
              >
                <span className="flex flex-1 flex-col">
                  <Select.ItemText className="text-sm font-extrabold">
                    {OPTION_LABEL[k]}
                  </Select.ItemText>
                  <span className="text-xs font-bold text-muted">
                    {periodDates(periodAt(k, today, 0))}
                  </span>
                </span>
                <Select.ItemIndicator>
                  <Icon icon={Tick02Icon} size={18} strokeWidth={3} />
                </Select.ItemIndicator>
              </Select.Item>
            ))}
          </Select.Popup>
        </Select.Positioner>
      </Select.Portal>
    </Select.Root>
  );
}

/** Total volume for the window, how it compares with the one before, and tappable bars. */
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
        <VolumeBars buckets={buckets} weekly={period.kind === 'quarter'} />
      ) : (
        <p className="py-6 text-center text-sm font-bold text-muted">
          No working sets in this {KIND_LABEL[period.kind].toLowerCase()}.
        </p>
      )}
      <p className="text-xs font-bold text-muted">
        Working sets, weight × reps. Tap a bar for its workouts.
      </p>
    </Card>
  );
}

const CHART_H = 120;
const longDay = new Intl.DateTimeFormat('en-GB', {
  weekday: 'short',
  day: 'numeric',
  month: 'short',
  timeZone: 'UTC',
});
const fullDay = (d: IsoDate) => longDay.format(new Date(`${d}T00:00:00Z`));

/**
 * One bar per bucket. Each trained bucket is a button whose tap area stretches halfway to its
 * trained neighbours, so thin month bars are still easy to hit; it opens a popover listing the
 * workouts behind the bar.
 */
function VolumeBars({ buckets, weekly }: { buckets: VolumeBucket[]; weekly: boolean }) {
  const top = Math.max(1, ...buckets.map((b) => b.volumeKg));
  const n = buckets.length;
  const slot = 100 / n;
  const trained = buckets.flatMap((b, i) => (b.volumeKg > 0 ? [i] : []));
  // Seven bars have room for every total; denser charts label only the biggest.
  const labelAll = n <= 7;
  const bars = useRef(new Map<number, HTMLDivElement>());

  return (
    <div className="flex flex-col gap-1.5">
      <div className="relative" style={{ height: CHART_H + 18 }}>
        <div className="absolute inset-x-0 bottom-0 h-0.5 rounded-full bg-line" />
        {buckets.map((b, i) => {
          if (b.volumeKg <= 0) return null;
          const h = Math.max(4, (b.volumeKg / top) * CHART_H);
          return (
            <div
              key={b.date}
              className="pointer-events-none absolute bottom-0 flex flex-col items-center gap-1"
              style={{ left: `${i * slot}%`, width: `${slot}%` }}
            >
              {(labelAll || b.volumeKg === top) && (
                <span className="text-[10.5px] font-extrabold whitespace-nowrap text-ink">
                  {compactVolume(b.volumeKg)}
                </span>
              )}
              <div
                ref={(el) => {
                  if (el) bars.current.set(i, el);
                  else bars.current.delete(i);
                }}
                className="w-[64%] max-w-7 rounded-t-md rounded-b-sm bg-ember"
                style={{ height: h }}
              />
            </div>
          );
        })}
        {trained.map((i, k) => {
          const b = buckets[i] as VolumeBucket;
          const prev = trained[k - 1];
          const next = trained[k + 1];
          const from = prev === undefined ? 0 : ((prev + i + 1) / 2) * slot;
          const to = next === undefined ? 100 : ((i + next + 1) / 2) * slot;
          return (
            <BarPopover
              key={b.date}
              bucket={b}
              weekly={weekly}
              style={{ left: `${from}%`, width: `${to - from}%` }}
              anchor={() => bars.current.get(i) ?? null}
            />
          );
        })}
      </div>
      <div className="relative h-6" aria-hidden>
        {buckets.map((b, i) =>
          b.label || b.today ? (
            <span
              key={b.date}
              className="absolute top-0 flex flex-col items-center text-[11px] font-bold text-muted"
              style={{ left: `${i * slot}%`, width: `${slot}%` }}
            >
              <span className="h-4 leading-4">{b.label}</span>
              {b.today && !weekly && <span className="size-1.5 rounded-full bg-honey" />}
            </span>
          ) : null,
        )}
      </div>
    </div>
  );
}

function BarPopover({
  bucket,
  weekly,
  style,
  anchor,
}: {
  bucket: VolumeBucket;
  weekly: boolean;
  style: CSSProperties;
  anchor: () => Element | null;
}) {
  const end = weekly ? addDays(bucket.date, 6) : bucket.date;
  const title = weekly ? `Week of ${shortDate(bucket.date)}` : fullDay(bucket.date);
  return (
    <Popover.Root>
      <Popover.Trigger
        render={<button type="button" />}
        aria-label={`${title}: ${formatVolume(bucket.volumeKg)} kg. Show workouts`}
        className="absolute inset-y-0 rounded-xl outline-offset-2 focus-visible:outline-2 focus-visible:outline-ember"
        style={style}
      />
      <Popover.Portal>
        <Popover.Positioner anchor={anchor} side="top" sideOffset={8} collisionPadding={12}>
          <Popover.Popup className="w-64 origin-[var(--transform-origin)] rounded-tile border border-line bg-surface p-3 shadow-card transition-[transform,opacity] duration-150 data-[ending-style]:scale-95 data-[ending-style]:opacity-0 data-[starting-style]:scale-95 data-[starting-style]:opacity-0">
            <Popover.Title className="flex items-baseline justify-between gap-2 text-sm font-extrabold">
              <span>{title}</span>
              <span className="text-muted tabular-nums">{formatVolume(bucket.volumeKg)} kg</span>
            </Popover.Title>
            <BucketSessions from={bucket.date} to={end} />
          </Popover.Popup>
        </Popover.Positioner>
      </Popover.Portal>
    </Popover.Root>
  );
}

/** The finished workouts between two dates, each linking to its page. */
function BucketSessions({ from, to }: { from: IsoDate; to: IsoDate }) {
  const sessions = useSessionList();
  const mine = (sessions ?? [])
    .filter((s) => s.session.trainingDate >= from && s.session.trainingDate <= to)
    .reverse();
  if (!sessions) return null;
  return (
    <ul className="mt-2 flex flex-col gap-1">
      {mine.map(({ session, title, exerciseIds, sets, volumeKg }) => (
        <li key={session.id}>
          <Link
            to="/sessions/$sessionId"
            params={{ sessionId: session.id }}
            className="flex min-h-11 items-center gap-2 rounded-xl bg-sub px-3 py-2 active:bg-line"
          >
            <span className="flex min-w-0 flex-1 flex-col">
              <span className="truncate text-sm font-extrabold">{title}</span>
              <span className="text-xs font-bold text-muted">
                {from !== to
                  ? `${shortDate(session.trainingDate)} · `
                  : `${exerciseIds.length} exercise${exerciseIds.length === 1 ? '' : 's'} · `}
                {sets} set{sets === 1 ? '' : 's'} · {formatVolume(volumeKg)} kg
              </span>
            </span>
            <Icon icon={ArrowRight01Icon} size={16} className="shrink-0 text-muted" />
          </Link>
        </li>
      ))}
    </ul>
  );
}

const STATUS_TEXT: Record<MuscleStatus, string> = {
  none: 'Not trained',
  low: 'Below target',
  on: 'On target',
  high: 'Above target',
};

const formatSets = (n: number) => (Number.isInteger(n) ? String(n) : n.toFixed(1));

const HEAT_KEY: { level: HeatLevel; label: string }[] = [
  { level: 'none', label: 'None' },
  { level: 'low', label: `Under ${WEEKLY_SET_TARGET.low}` },
  { level: 'on', label: `${WEEKLY_SET_TARGET.low}–${WEEKLY_SET_TARGET.high}` },
  { level: 'high', label: `Over ${WEEKLY_SET_TARGET.high}` },
];

const KEY_SWATCH: Record<HeatLevel, string> = {
  none: 'bg-[color-mix(in_oklab,var(--line)_80%,var(--muted))]',
  low: 'bg-[color-mix(in_oklab,var(--ember)_40%,var(--surface))]',
  on: 'bg-ember',
  high: 'bg-ember ring-[1.5px] ring-ink ring-inset',
};

/**
 * Working sets a week per muscle group (main muscle only), shown on the body figure against
 * the 10–20 target, with the exact numbers in tiles underneath.
 */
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
  const statusOf = new Map(groups.map((g) => [g.group, g.status]));
  const levelOf = (muscle: Muscle): HeatLevel => {
    const group = groupOfMuscle(muscle);
    return (group && statusOf.get(group)) || 'none';
  };

  return (
    <Card className="flex flex-col gap-3">
      <div className="flex items-baseline justify-between gap-2">
        <h2 className="font-display text-lg font-semibold">Sets per muscle</h2>
        <span className="text-xs font-bold text-muted">
          {single ? 'this week' : 'average a week'}
        </span>
      </div>
      <BodyHeat levelOf={levelOf} />
      <ul className="flex flex-wrap justify-center gap-x-3 gap-y-1 text-xs font-bold text-muted">
        {HEAT_KEY.map((k) => (
          <li key={k.level} className="flex items-center gap-1.5">
            <span aria-hidden className={cn('size-3 rounded-[4px]', KEY_SWATCH[k.level])} />
            {k.label}
          </li>
        ))}
      </ul>
      <ul className="grid grid-cols-3 gap-1.5">
        {groups.map((g) => (
          <li key={g.group} className="flex flex-col gap-0.5 rounded-tile bg-sub px-2.5 py-2">
            <span className="text-xs font-extrabold text-muted">{GROUP_LABEL[g.group]}</span>
            <span className="font-display text-lg leading-tight font-semibold tabular-nums">
              {single ? g.sets : formatSets(g.perWeek)}
              <span className="font-sans text-[11px] font-bold text-muted">
                {single ? ` set${g.sets === 1 ? '' : 's'}` : ' /wk'}
              </span>
            </span>
            <span
              className={cn(
                'text-[11px] font-extrabold',
                g.status === 'on' ? 'text-ember-ink' : 'text-muted',
              )}
            >
              {STATUS_TEXT[g.status]}
            </span>
          </li>
        ))}
      </ul>
      <p className="text-xs font-bold text-muted">
        Working sets by each exercise’s main muscle. {WEEKLY_SET_TARGET.low}–
        {WEEKLY_SET_TARGET.high} a week is what most lifters aim for.
      </p>
    </Card>
  );
}
