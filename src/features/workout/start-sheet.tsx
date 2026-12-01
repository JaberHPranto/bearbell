import { ArrowDown01Icon, PlayIcon, Target02Icon, TaskAdd01Icon } from '@hugeicons/core-free-icons';
import type { Muscle } from '@shared/vocab.ts';
import { AnimatePresence, motion } from 'motion/react';
import { useMemo, useState } from 'react';
import { planFocus, useFocusData } from '@/data/focus';
import { type RoutineSummary, useRoutineLibrary } from '@/data/routines';
import { useStore } from '@/data/store-context';
import { skipDay, useWeek } from '@/data/week';
import { MUSCLE_GROUPS } from '@/domain/exercises';
import { NEGLECTED_DAYS } from '@/domain/focus';
import { WEEKDAY_SHORT } from '@/domain/routines';
import { Button } from '@/ui/button';
import { cn } from '@/ui/cn';
import { Icon, type IconSvgElement } from '@/ui/icon';
import { riseItem, spring, staggerList } from '@/ui/motion';
import { Sheet } from '@/ui/sheet';
import { Stepper } from '@/ui/stepper';
import { GROUP_LABEL, MUSCLE_LABEL } from '../exercises/labels';
import { slotLine } from '../routines/routine-row';
import { useStartWorkout } from './use-start-routine';

/** The centre button: a sheet over whatever page you're on. */
export function StartSheet({
  open,
  onOpenChange,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
}) {
  return (
    <Sheet open={open} onOpenChange={onOpenChange} title="Start a workout">
      <StartOptions onStarted={() => onOpenChange(false)} />
    </Sheet>
  );
}

type Row = {
  summary: RoutineSummary;
  badge: string | null;
  tone: 'today' | 'missed' | 'plain';
  weekday?: number;
};

/**
 * What to train: today's planned routine, missed days (with Skip), the rest of the week, then
 * every routine in the library; or start from Pick exercises or Choose a focus.
 */
export function StartOptions({ onStarted }: { onStarted?: () => void }) {
  const store = useStore();
  const week = useWeek();
  const library = useRoutineLibrary();
  const { begin, pickExercises, beginPlan, busy } = useStartWorkout();
  const [showAll, setShowAll] = useState(false);
  const [focusing, setFocusing] = useState(false);

  const sections = useMemo(() => {
    if (!library) return null;
    const byId = new Map(library.map((s) => [s.routine.id, s]));
    const shown = new Set<string>();
    const row = (id: string, badge: string | null, tone: Row['tone'], weekday?: number) => {
      const summary = byId.get(id);
      if (!summary) return [];
      shown.add(id);
      return [{ summary, badge, tone, weekday }];
    };
    const plan = week?.plan;
    const today = plan?.today.planned ? row(plan.today.planned.routine.id, 'Today', 'today') : [];
    const missed = (plan?.today.options ?? [])
      .filter((o) => o.kind === 'missed')
      .flatMap((o) =>
        row(
          o.day.routine.id,
          `Missed · ${WEEKDAY_SHORT[o.day.weekday - 1]}`,
          'missed',
          o.day.weekday,
        ),
      );
    const later = (plan?.today.options ?? [])
      .filter((o) => o.kind === 'early' && !shown.has(o.day.routine.id))
      .flatMap((o) =>
        row(o.day.routine.id, `Planned · ${WEEKDAY_SHORT[o.day.weekday - 1]}`, 'plain'),
      );
    const rest = library
      .filter((s) => !shown.has(s.routine.id))
      .map((summary): Row => ({ summary, badge: null, tone: 'plain' }));
    return { first: [...today, ...missed, ...later], rest };
  }, [library, week]);

  if (!sections) return null;
  const started = (p: Promise<void>) => void p.then(() => onStarted?.());

  return (
    <div className="flex flex-col gap-3">
      {sections.first.length > 0 && (
        <motion.ul
          variants={staggerList}
          initial="hidden"
          animate="show"
          className="flex flex-col gap-2"
        >
          {sections.first.map((r) => (
            <motion.li key={`${r.summary.routine.id}${r.weekday ?? ''}`} variants={riseItem}>
              <RoutineChoice
                row={r}
                busy={busy}
                onStart={() => started(begin(r.summary.routine.id))}
                onSkip={
                  r.weekday && week
                    ? () => skipDay(store, r.weekday as number, week.plan.weekStart)
                    : undefined
                }
              />
            </motion.li>
          ))}
        </motion.ul>
      )}

      {sections.rest.length > 0 && (
        <div className="flex flex-col gap-2">
          <button
            type="button"
            aria-expanded={showAll}
            onClick={() => setShowAll((v) => !v)}
            className="flex min-h-11 items-center justify-between rounded-xl px-1 text-xs font-extrabold tracking-wide text-muted uppercase"
          >
            {sections.first.length ? 'All routines' : 'Your routines'} ({sections.rest.length})
            <motion.span
              animate={{ rotate: showAll || !sections.first.length ? 180 : 0 }}
              transition={spring.snappy}
            >
              <Icon icon={ArrowDown01Icon} size={18} />
            </motion.span>
          </button>
          <AnimatePresence initial={false}>
            {(showAll || sections.first.length === 0) && (
              <motion.ul
                initial={{ height: 0, opacity: 0 }}
                animate={{ height: 'auto', opacity: 1 }}
                exit={{ height: 0, opacity: 0 }}
                transition={{ duration: 0.22 }}
                className="flex flex-col gap-2 overflow-hidden"
              >
                {sections.rest.map((r) => (
                  <li key={r.summary.routine.id}>
                    <RoutineChoice
                      row={r}
                      busy={busy}
                      onStart={() => started(begin(r.summary.routine.id))}
                    />
                  </li>
                ))}
              </motion.ul>
            )}
          </AnimatePresence>
        </div>
      )}

      <h3 className="mt-1 px-1 text-xs font-extrabold tracking-wide text-muted uppercase">
        Or start from
      </h3>
      <OtherChoice
        icon={TaskAdd01Icon}
        title="Pick exercises"
        detail="An empty workout; choose what to do."
        disabled={busy}
        onClick={() => started(pickExercises())}
      />
      <OtherChoice
        icon={Target02Icon}
        title="Choose a focus"
        detail="Pick muscles; Bearbell builds it from your exercises."
        disabled={busy}
        onClick={() => setFocusing(true)}
      />

      <FocusSheet
        open={focusing}
        onOpenChange={setFocusing}
        busy={busy}
        onStart={(picks, labels) => {
          setFocusing(false);
          started(beginPlan(() => planFocus(store, picks, labels)));
        }}
      />
    </div>
  );
}

function RoutineChoice({
  row: { summary, badge, tone },
  busy,
  onStart,
  onSkip,
}: {
  row: Row;
  busy: boolean;
  onStart: () => void;
  onSkip?: () => void;
}) {
  return (
    <div className="flex items-stretch gap-1.5">
      <motion.button
        type="button"
        disabled={busy}
        onClick={onStart}
        whileTap={{ scale: 0.98 }}
        transition={spring.snappy}
        className={cn(
          'flex min-h-16 min-w-0 flex-1 items-center gap-3 rounded-tile border px-3 py-2 text-left disabled:opacity-60',
          tone === 'today' ? 'border-ember bg-ember-soft' : 'border-line bg-surface',
        )}
      >
        <span className="flex min-w-0 flex-1 flex-col gap-0.5">
          <span className="flex items-center gap-2">
            <span className="truncate font-display text-[17px] font-semibold">
              {summary.routine.name}
            </span>
            {badge && (
              <span
                className={cn(
                  'shrink-0 rounded-full px-2 py-0.5 text-[11px] font-extrabold',
                  tone === 'today'
                    ? 'bg-honey-soft text-ink'
                    : tone === 'missed'
                      ? 'bg-ember-soft text-ember-ink'
                      : 'bg-sub text-muted',
                )}
              >
                {badge}
              </span>
            )}
          </span>
          <span className="truncate text-[12px] font-bold text-muted">
            {slotLine(summary.slots) || 'No slots yet'}
          </span>
        </span>
        <span
          className={cn(
            'flex size-10 shrink-0 items-center justify-center rounded-full',
            tone === 'today' ? 'bg-ember text-[#2e211b]' : 'bg-sub text-ink',
          )}
        >
          <Icon icon={PlayIcon} size={18} />
        </span>
      </motion.button>
      {onSkip && (
        <Button
          variant="ghost"
          size="sm"
          className="h-auto"
          onClick={onSkip}
          aria-label={`Skip ${summary.routine.name} this week`}
        >
          Skip
        </Button>
      )}
    </div>
  );
}

function OtherChoice({
  icon,
  title,
  detail,
  disabled,
  onClick,
}: {
  icon: IconSvgElement;
  title: string;
  detail: string;
  disabled: boolean;
  onClick: () => void;
}) {
  return (
    <motion.button
      type="button"
      disabled={disabled}
      onClick={onClick}
      whileTap={{ scale: 0.98 }}
      transition={spring.snappy}
      className="flex min-h-16 items-center gap-3 rounded-tile border border-line bg-surface px-3 py-2 text-left disabled:opacity-60"
    >
      <span className="flex size-10 shrink-0 items-center justify-center rounded-xl bg-sub">
        <Icon icon={icon} size={20} />
      </span>
      <span className="flex min-w-0 flex-col">
        <span className="font-extrabold">{title}</span>
        <span className="text-[13px] font-bold text-muted">{detail}</span>
      </span>
    </motion.button>
  );
}

// ── Choose a focus ───────────────────────────────────────────────────────────────────────

const sinceText = (days: number | null) =>
  days === null ? 'not yet' : days === 0 ? 'today' : `${days}d`;

/** Pick muscles (several), adjust how many exercises each, and start. */
function FocusSheet({
  open,
  onOpenChange,
  busy,
  onStart,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  busy: boolean;
  onStart: (picks: { muscle: Muscle; count: number }[], labels: string[]) => void;
}) {
  const data = useFocusData();
  const [chosen, setChosen] = useState<Muscle[]>([]);
  const [counts, setCounts] = useState<Partial<Record<Muscle, number>>>({});
  if (!data) return null;

  const info = new Map(data.muscles.map((m) => [m.muscle, m]));
  const countOf = (m: Muscle) => counts[m] ?? info.get(m)?.count ?? 1;
  const toggle = (m: Muscle) =>
    setChosen((list) => (list.includes(m) ? list.filter((x) => x !== m) : [...list, m]));
  const total = chosen.reduce((n, m) => n + countOf(m), 0);

  return (
    <Sheet
      open={open}
      onOpenChange={(o) => {
        onOpenChange(o);
        if (!o) {
          setChosen([]);
          setCounts({});
        }
      }}
      title="Choose a focus"
      description={`Pick one or more muscles. Highlighted ones haven't been trained for ${NEGLECTED_DAYS}+ days.`}
    >
      <div className="flex flex-col gap-3">
        {(Object.keys(MUSCLE_GROUPS) as (keyof typeof MUSCLE_GROUPS)[]).map((group) => {
          const muscles = (MUSCLE_GROUPS[group] as readonly Muscle[]).filter((m) => info.has(m));
          if (!muscles.length) return null;
          return (
            <fieldset key={group} className="flex min-w-0 flex-col gap-1.5">
              <legend className="mb-1 px-1 text-xs font-extrabold tracking-wide text-muted uppercase">
                {GROUP_LABEL[group]}
              </legend>
              <div className="flex flex-wrap gap-1.5">
                {muscles.map((m) => {
                  const on = chosen.includes(m);
                  const days = info.get(m)?.daysSince ?? null;
                  const neglected = days === null || days >= NEGLECTED_DAYS;
                  return (
                    <motion.button
                      key={m}
                      type="button"
                      aria-pressed={on}
                      whileTap={{ scale: 0.92 }}
                      transition={spring.snappy}
                      onClick={() => toggle(m)}
                      className={cn(
                        'flex min-h-11 items-center gap-1.5 rounded-full border px-3.5 text-[13px] font-extrabold',
                        on
                          ? 'border-ember bg-ember text-[#2e211b]'
                          : neglected
                            ? 'border-ember/50 bg-ember-soft text-ember-ink'
                            : 'border-line bg-surface text-ink',
                      )}
                    >
                      {MUSCLE_LABEL[m]}
                      <span
                        className={cn('text-[11px] font-bold', on ? 'opacity-70' : 'opacity-60')}
                      >
                        {sinceText(days)}
                      </span>
                    </motion.button>
                  );
                })}
              </div>
            </fieldset>
          );
        })}

        <AnimatePresence initial={false}>
          {chosen.length > 0 && (
            <motion.div
              initial={{ opacity: 0, y: 8 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: 8 }}
              className="flex flex-col gap-2 rounded-tile border border-line p-3"
            >
              <span className="text-xs font-extrabold tracking-wide text-muted uppercase">
                Exercises each
              </span>
              {chosen.map((m) => (
                <Stepper
                  key={m}
                  label={MUSCLE_LABEL[m]}
                  value={countOf(m)}
                  canDecrement={countOf(m) > 1}
                  canIncrement={countOf(m) < 4}
                  onStep={(by) => setCounts((c) => ({ ...c, [m]: countOf(m) + by }))}
                />
              ))}
            </motion.div>
          )}
        </AnimatePresence>

        <Button
          size="lg"
          disabled={busy || chosen.length === 0}
          onClick={() =>
            onStart(
              chosen.map((muscle) => ({ muscle, count: countOf(muscle) })),
              chosen.map((m) => MUSCLE_LABEL[m]),
            )
          }
        >
          {chosen.length ? `Start · ${total} exercise${total === 1 ? '' : 's'}` : 'Pick a muscle'}
        </Button>
      </div>
    </Sheet>
  );
}
