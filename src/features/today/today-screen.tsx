import { Fire02Icon } from '@hugeicons/core-free-icons';
import { Link } from '@tanstack/react-router';
import { useMemo } from 'react';
import { useMissedDay } from '@/data/missed-day';
import { usePrograms } from '@/data/programs';
import { type RoutineSummary, useRoutines } from '@/data/routines';
import { useStore } from '@/data/store-context';
import { skipRoutine, unskipRoutine, useWeek, type WeekView } from '@/data/week';
import { useXp } from '@/data/xp';
import { heroMood } from '@/domain/kuma';
import { rangeLabel, weekdayShort } from '@/domain/routines';
import type { Option } from '@/domain/week';
import { summarise } from '@/domain/workout';
import { Button, buttonVariants } from '@/ui/button';
import { Card } from '@/ui/card';
import { cn } from '@/ui/cn';
import { Icon } from '@/ui/icon';
import { Kuma, type KumaPose } from '@/ui/kuma';
import { Sticker } from '@/ui/sticker';
import { Wordmark } from '@/ui/wordmark';
import { DailyCheckIn } from '../checkin/daily-check-in';
import { FoodCard } from '../checkin/food-card';
import { MUSCLE_LABEL } from '../exercises/labels';
import { useStartWorkout } from '../workout/use-start-routine';
import { useWorkout } from '../workout/workout-store';
import { RecapCard } from './recap-card';
import { streakText } from './streak-text';
import { WeekStrip } from './week-strip';

/** Today: where the week stands and the one-tap way into a workout. */
export function TodayScreen() {
  const draft = useWorkout((s) => s.draft);
  const programs = usePrograms();
  const week = useWeek();
  const routines = useRoutines(programs?.active?.id);
  const lines = useMemo(() => slotLines(routines ?? []), [routines]);
  const { begin, busy } = useStartWorkout();

  return (
    <div className="flex flex-col gap-3">
      <header className="flex items-center px-1">
        <Wordmark className="text-[25px]" />
      </header>

      {draft ? (
        <ResumeCard title={draft.title} doneSets={summarise(draft).doneSets} />
      ) : week ? (
        <Hero week={week} lines={lines} busy={busy} onStart={begin} />
      ) : programs && !programs.active ? (
        <NoProgram />
      ) : null}

      {!draft && <RecapCard />}

      {week && !draft && <MissedDayCard week={week} busy={busy} onStart={begin} />}

      {week && !draft && (week.plan.today.trainedToday || !week.plan.today.planned) && (
        <Card className="flex flex-col gap-3">
          <h2 className="font-display text-lg font-semibold">
            {week.plan.today.trainedToday ? 'How did training feel?' : 'How are you today?'}
          </h2>
          <DailyCheckIn date={week.plan.days.find((d) => d.isToday)?.date ?? ''} />
        </Card>
      )}

      <FoodCard />

      {week && (
        <>
          <WeekCard week={week} />
          {!draft && <Options week={week} lines={lines} busy={busy} onStart={begin} />}
          <SkippedList week={week} />
          <Recency week={week} />
        </>
      )}

      {!draft && (
        <Button variant="ghost" disabled={busy} onClick={() => begin(null)}>
          Start an empty workout
        </Button>
      )}
    </div>
  );
}

const slotLines = (routines: RoutineSummary[]) =>
  new Map(
    routines.map(({ routine, slots }) => [
      routine.id,
      slots.map((s) => `${s.label || MUSCLE_LABEL[s.muscle]} ${rangeLabel(s)}`).join(' · '),
    ]),
  );

// ── Hero ─────────────────────────────────────────────────────────────────────────────────

function ResumeCard({ title, doneSets }: { title: string; doneSets: number }) {
  return (
    <Card className="flex flex-col items-center gap-2 text-center">
      <Kuma pose="working-out" size={170} priority alt="Kuma mid-workout" />
      <h1 className="font-display text-2xl font-semibold">{title} in progress</h1>
      <p className="text-sm font-bold text-muted">
        {doneSets} set{doneSets === 1 ? '' : 's'} ticked so far
      </p>
      <Link to="/workout" className={buttonVariants({ size: 'lg', className: 'mt-2 w-full' })}>
        Resume workout
      </Link>
    </Card>
  );
}

function NoProgram() {
  return (
    <Card className="flex flex-col items-center gap-2 text-center">
      <Kuma pose="clipboard" size={170} priority />
      <h1 className="font-display text-2xl font-semibold">Pick a program</h1>
      <p className="text-sm font-bold text-muted">It sets your week and your weekly goal.</p>
      <Link to="/plan" className={buttonVariants({ size: 'lg', className: 'mt-2 w-full' })}>
        Open Plan
      </Link>
    </Card>
  );
}

type StartProps = { busy: boolean; onStart: (routineId: string | null) => void };

function Hero({
  week,
  lines,
  busy,
  onStart,
}: { week: WeekView; lines: Map<string, string> } & StartProps) {
  const { plan } = week;
  const planned = plan.today.planned;
  const weekend = plan.days.find((d) => d.isToday)?.weekday ?? 1;

  const xp = useXp();
  const mood = heroMood({
    today: week.today,
    goal: plan.goal,
    trainedDays: plan.trainedDays,
    trainedToday: plan.today.trainedToday,
    workoutPlanned: !!planned,
    lastWeekMissed: xp?.lastWeekMissed ?? false,
  });
  const pose: KumaPose = mood.pose;
  let title = weekend >= 6 ? 'Home day' : 'Rest day';
  let line: string | null = 'Rest up. Kuma is guarding the couch.';
  if (planned) {
    title = planned.routine.name;
    line = lines.get(planned.routine.id) ?? null;
  } else if (plan.goalMet) {
    title = 'Weekly goal hit!';
    line = `${plan.trainedDays} of ${plan.goal} workouts done.`;
  } else if (plan.today.trainedToday) {
    title = 'Trained today';
    line = 'Nice work. Rest up, or pick another workout below.';
  } else if (mood.pose === 'sad') {
    title = 'Fresh week';
    line = "Last week's goal slipped by. One workout and Kuma is smiling again.";
  } else if (mood.pose === 'worried') {
    line = `${plan.goal - plan.trainedDays} more to hit this week's goal. A weekend workout counts.`;
  }

  return (
    <Card className="flex flex-col items-center gap-2 text-center">
      <div className="relative">
        <Kuma pose={pose} size={170} priority />
        {mood.sticker && <Sticker className="absolute -top-1 -right-6">{mood.sticker}</Sticker>}
      </div>
      {planned && (
        <span className="text-xs font-extrabold tracking-wide text-muted uppercase">Today</span>
      )}
      <h1 className="font-display text-2xl font-semibold">{title}</h1>
      {line && <p className="text-sm font-bold text-muted">{line}</p>}
      {planned && (
        <Button
          size="lg"
          className="mt-2 w-full"
          disabled={busy}
          onClick={() => onStart(planned.routine.id)}
        >
          Start {planned.routine.name}
        </Button>
      )}
    </Card>
  );
}

/** One line when a missed workout would be a better choice than today's. The choice stays yours. */
function MissedDayCard({ week, busy, onStart }: { week: WeekView } & StartProps) {
  const suggestion = useMissedDay(week);
  if (!suggestion) return null;
  const { pick, line } = suggestion;
  return (
    <Card className="flex flex-col gap-2 p-3">
      <p className="px-1 text-sm font-extrabold">{line}</p>
      <Button variant="secondary" size="sm" disabled={busy} onClick={() => onStart(pick.routineId)}>
        Do {pick.name}
      </Button>
    </Card>
  );
}

// ── The week ─────────────────────────────────────────────────────────────────────────────

function WeekCard({ week }: { week: WeekView }) {
  const { plan } = week;
  const xp = useXp();
  const pct = Math.min(100, Math.round((plan.trainedDays / Math.max(1, plan.goal)) * 100));
  return (
    <Card className="flex flex-col gap-3">
      <div className="flex items-baseline justify-between">
        <h2 className="font-display text-lg font-semibold">This week</h2>
        <span className="text-sm font-extrabold tabular-nums">
          {plan.trainedDays} of {plan.goal}
        </span>
      </div>
      <WeekStrip days={plan.days} />
      <div
        role="progressbar"
        aria-label="Weekly goal"
        aria-valuemin={0}
        aria-valuemax={plan.goal}
        aria-valuenow={Math.min(plan.trainedDays, plan.goal)}
        className="h-2 overflow-hidden rounded-full bg-sub"
      >
        <div
          className="h-full rounded-full bg-ember transition-[width]"
          style={{ width: `${pct}%` }}
        />
      </div>
      {xp && (
        <p className="flex items-center gap-1.5 text-[13px] font-bold text-muted">
          <Icon icon={Fire02Icon} size={16} />
          {streakText(xp.streak)}
        </p>
      )}
    </Card>
  );
}

const KIND_TEXT: Record<Option['kind'], string> = {
  missed: 'Missed',
  early: 'Planned',
  extra: 'Extra',
};

function Options({
  week,
  lines,
  busy,
  onStart,
}: { week: WeekView; lines: Map<string, string> } & StartProps) {
  const store = useStore();
  const { plan } = week;
  const options = plan.today.options;
  if (options.length === 0) return null;
  const hasPlanned = plan.today.planned !== null;

  return (
    <section className="flex flex-col gap-2">
      <h2 className="px-1 text-xs font-extrabold tracking-wide text-muted uppercase">
        {hasPlanned ? 'Or do instead' : 'You could do'}
      </h2>
      {options.map(({ state, kind }) => {
        const day = weekdayShort(state.routine.weekday);
        return (
          <Card key={state.routine.id} className="flex flex-col gap-2 p-3">
            <div className="flex flex-col gap-0.5 px-1">
              <span className="truncate font-display text-[17px] font-semibold">
                {state.routine.name}
              </span>
              <span className="text-[13px] font-bold text-muted">
                {KIND_TEXT[kind]}
                {day ? ` · ${day}` : ''}
                {lines.get(state.routine.id) ? ` · ${lines.get(state.routine.id)}` : ''}
              </span>
            </div>
            <div className="flex gap-2">
              <Button
                variant={kind === 'missed' ? 'primary' : 'secondary'}
                size="sm"
                className="flex-1"
                disabled={busy}
                onClick={() => onStart(state.routine.id)}
              >
                {kind === 'missed' && hasPlanned ? `Do ${state.routine.name} instead` : 'Start'}
              </Button>
              {kind === 'missed' && (
                <Button
                  variant="ghost"
                  size="sm"
                  aria-label={`Skip ${state.routine.name} this week`}
                  onClick={() => skipRoutine(store, state.routine.id, plan.weekStart)}
                >
                  Skip
                </Button>
              )}
            </div>
          </Card>
        );
      })}
      <p className="px-1 text-[13px] font-bold text-muted">
        Missed workouts stay available until the week ends. Any workout counts toward your goal of{' '}
        {plan.goal}.
      </p>
    </section>
  );
}

function SkippedList({ week }: { week: WeekView }) {
  const store = useStore();
  const skipped = week.plan.routines.filter((r) => r.status === 'skipped');
  if (skipped.length === 0) return null;
  return (
    <section className="flex flex-wrap items-center gap-2 px-1">
      <span className="text-[13px] font-bold text-muted">Skipped:</span>
      {skipped.map(({ routine }) => (
        <span
          key={routine.id}
          className="flex items-center gap-1 rounded-full border border-line bg-surface pl-3 text-[13px] font-extrabold"
        >
          {routine.name}
          <button
            type="button"
            aria-label={`Bring back ${routine.name}`}
            onClick={() => unskipRoutine(store, routine.id, week.plan.weekStart)}
            className="min-h-11 px-3 text-ember-ink"
          >
            Bring back
          </button>
        </span>
      ))}
    </section>
  );
}

// ── Last trained ─────────────────────────────────────────────────────────────────────────

const GROUP_NAME = {
  chest: 'Chest',
  back: 'Back',
  shoulders: 'Shoulders',
  arms: 'Arms',
  legs: 'Legs',
  core: 'Core',
} as const;

function Recency({ week }: { week: WeekView }) {
  const { recency } = week;
  if (recency.every((r) => r.daysAgo === null)) return null;
  const stalest = Math.max(...recency.map((r) => r.daysAgo ?? -1));
  return (
    <Card className="flex flex-col gap-2">
      <h2 className="font-display text-lg font-semibold">Last trained</h2>
      <ul className="grid grid-cols-3 gap-2">
        {recency.map(({ group, daysAgo }) => {
          const text =
            daysAgo === null
              ? 'not yet'
              : daysAgo === 0
                ? 'today'
                : `${daysAgo} day${daysAgo === 1 ? '' : 's'} ago`;
          const stale = daysAgo !== null && daysAgo === stalest && daysAgo >= 5;
          return (
            <li
              key={group}
              className={cn(
                'flex flex-col rounded-tile bg-sub px-2.5 py-2',
                stale && 'bg-ember-soft',
              )}
            >
              <span className="text-[13px] font-extrabold">{GROUP_NAME[group]}</span>
              <span className={cn('text-xs font-bold text-muted', stale && 'text-ember-ink')}>
                {text}
              </span>
            </li>
          );
        })}
      </ul>
    </Card>
  );
}
