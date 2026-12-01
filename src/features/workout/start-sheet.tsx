import {
  ArrowDown01Icon,
  Cancel01Icon,
  MinusSignIcon,
  PlayIcon,
  PlusSignIcon,
  Target02Icon,
  TaskAdd01Icon,
  Tick02Icon,
} from '@hugeicons/core-free-icons';
import type { Muscle } from '@shared/vocab.ts';
import { AnimatePresence, motion } from 'motion/react';
import { useMemo, useState } from 'react';
import { type FocusOptions, loadFocusOptions, planFromExercises, useFocusData } from '@/data/focus';
import { type RoutineSummary, useRoutineLibrary } from '@/data/routines';
import { useStore } from '@/data/store-context';
import { skipDay, useWeek } from '@/data/week';
import { type FocusCandidate, NEGLECTED_DAYS } from '@/domain/focus';
import { WEEKDAY_SHORT } from '@/domain/routines';
import { daysBetween, type IsoDate, trainingDate } from '@/domain/time';
import { Button } from '@/ui/button';
import { cn } from '@/ui/cn';
import { Icon, type IconSvgElement } from '@/ui/icon';
import { riseItem, spring, staggerList } from '@/ui/motion';
import { Sheet } from '@/ui/sheet';
import { MUSCLE_LABEL } from '../exercises/labels';
import { slotLine } from '../routines/routine-row';
import { BodyMap, type MuscleState } from './body-map';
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
        onStart={(exerciseIds, labels) => {
          setFocusing(false);
          started(beginPlan(() => planFromExercises(store, exerciseIds, labels)));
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
  days === null
    ? 'not trained yet'
    : days === 0
      ? 'trained today'
      : `${days} day${days === 1 ? '' : 's'} ago`;

/** Tap muscles on the body (several), adjust how many exercises each, and start. */
function FocusSheet({
  open,
  onOpenChange,
  busy,
  onStart,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  busy: boolean;
  onStart: (exerciseIds: string[], labels: string[]) => void;
}) {
  const store = useStore();
  const data = useFocusData();
  const [chosen, setChosen] = useState<Muscle[]>([]);
  const [counts, setCounts] = useState<Partial<Record<Muscle, number>>>({});
  const [review, setReview] = useState<FocusOptions[] | null>(null);
  const [ticked, setTicked] = useState<string[]>([]);
  if (!data) return null;

  const info = new Map(data.muscles.map((m) => [m.muscle, m]));
  const countOf = (m: Muscle) => counts[m] ?? info.get(m)?.count ?? 1;
  const toggle = (m: Muscle) =>
    setChosen((list) => (list.includes(m) ? list.filter((x) => x !== m) : [...list, m]));
  const total = chosen.reduce((n, m) => n + countOf(m), 0);
  const stateOf = (m: Muscle): MuscleState => {
    const known = info.get(m);
    if (!known) return 'unavailable';
    if (chosen.includes(m)) return 'selected';
    return known.daysSince === null || known.daysSince >= NEGLECTED_DAYS ? 'neglected' : 'idle';
  };

  return (
    <Sheet
      open={open}
      onOpenChange={(o) => {
        onOpenChange(o);
        if (!o) {
          setChosen([]);
          setCounts({});
          setReview(null);
        }
      }}
      title={review ? 'Pick the exercises' : 'Choose a focus'}
      description={
        review
          ? 'Suggestions are ticked: your usual picks, the ones waiting longest first. Change any.'
          : 'Tap the muscles to train, then pick the exercises.'
      }
    >
      {review ? (
        <FocusReview
          review={review}
          ticked={ticked}
          onTicked={setTicked}
          busy={busy}
          onBack={() => setReview(null)}
          onStart={() => {
            // In muscle order, and within a muscle in the list's order.
            const order = review.flatMap((r) => r.options.map((o) => o.exerciseId));
            onStart(
              order.filter((id) => ticked.includes(id)),
              review.map((r) => MUSCLE_LABEL[r.muscle]),
            );
          }}
        />
      ) : (
        <div className="flex flex-col gap-3">
          <BodyMap stateOf={stateOf} onToggle={toggle} />
          <div
            aria-hidden
            className="flex flex-wrap justify-center gap-x-4 gap-y-1 text-[11px] font-bold text-muted"
          >
            <Legend className="bg-ember">Picked</Legend>
            <Legend className="border border-ember/60 bg-ember-soft">
              {`Due (${NEGLECTED_DAYS}+ days)`}
            </Legend>
            <Legend className="bg-[color-mix(in_oklab,var(--line)_70%,var(--muted))]">
              Trained recently
            </Legend>
          </div>

          <motion.ul layout className="flex flex-col gap-1.5">
            <AnimatePresence initial={false}>
              {chosen.map((m) => (
                <motion.li
                  key={m}
                  layout
                  initial={{ opacity: 0, y: 8 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0, x: -16 }}
                  transition={spring.soft}
                  className="flex items-center gap-2 rounded-tile bg-sub py-1.5 pr-1.5 pl-3"
                >
                  <span className="flex min-w-0 flex-1 flex-col">
                    <span className="font-extrabold">{MUSCLE_LABEL[m]}</span>
                    <span className="text-xs font-bold text-muted">
                      {sinceText(info.get(m)?.daysSince ?? null)}
                    </span>
                  </span>
                  <CountStepper
                    label={MUSCLE_LABEL[m]}
                    value={countOf(m)}
                    onChange={(n) => setCounts((c) => ({ ...c, [m]: n }))}
                  />
                  <button
                    type="button"
                    aria-label={`Remove ${MUSCLE_LABEL[m]}`}
                    onClick={() => toggle(m)}
                    className="flex size-11 items-center justify-center rounded-xl text-muted active:bg-surface"
                  >
                    <Icon icon={Cancel01Icon} size={18} />
                  </button>
                </motion.li>
              ))}
            </AnimatePresence>
          </motion.ul>
          {chosen.length === 0 && (
            <p className="text-center text-sm font-bold text-muted">Nothing picked yet.</p>
          )}

          <Button
            size="lg"
            disabled={busy || chosen.length === 0}
            onClick={async () => {
              const options = await loadFocusOptions(
                store,
                chosen.map((muscle) => ({ muscle, count: countOf(muscle) })),
              );
              setTicked(options.flatMap((o) => o.suggested));
              setReview(options);
            }}
          >
            {chosen.length
              ? `Next · choose ${total} exercise${total === 1 ? '' : 's'}`
              : 'Pick a muscle'}
          </Button>
        </div>
      )}
    </Sheet>
  );
}

const lastDoneText = (c: FocusCandidate, today: IsoDate) =>
  c.lastDone === null
    ? 'not done yet'
    : c.lastDone === today
      ? 'done today'
      : `${daysBetween(c.lastDone, today)} days ago`;

/** Step two: each muscle's exercises, suggestions ticked; tick or untick any, then start. */
function FocusReview({
  review,
  ticked,
  onTicked,
  busy,
  onBack,
  onStart,
}: {
  review: FocusOptions[];
  ticked: string[];
  onTicked: (ids: string[]) => void;
  busy: boolean;
  onBack: () => void;
  onStart: () => void;
}) {
  const today = trainingDate(new Date());
  const [expanded, setExpanded] = useState<Muscle[]>([]);
  const toggle = (id: string) =>
    onTicked(ticked.includes(id) ? ticked.filter((x) => x !== id) : [...ticked, id]);
  const SHOWN = 5;

  return (
    <motion.div
      initial={{ opacity: 0, x: 24 }}
      animate={{ opacity: 1, x: 0 }}
      transition={spring.soft}
      className="flex flex-col gap-4"
    >
      {review.map(({ muscle, options }) => {
        const count = options.filter((o) => ticked.includes(o.exerciseId)).length;
        const open = expanded.includes(muscle);
        // Always show what's ticked, even if it sits below the fold.
        const visible = open
          ? options
          : options.filter((o, i) => i < SHOWN || ticked.includes(o.exerciseId));
        return (
          <section key={muscle} className="flex flex-col gap-1.5">
            <h3 className="flex items-baseline justify-between px-1">
              <span className="font-display text-lg font-semibold">{MUSCLE_LABEL[muscle]}</span>
              <span className="text-xs font-extrabold text-muted">{count} ticked</span>
            </h3>
            {options.length === 0 && (
              <p className="px-1 text-sm font-bold text-muted">No exercises for this muscle yet.</p>
            )}
            <ul className="flex flex-col gap-1.5">
              {visible.map((o) => {
                const on = ticked.includes(o.exerciseId);
                return (
                  <li key={o.exerciseId}>
                    <motion.button
                      type="button"
                      aria-pressed={on}
                      onClick={() => toggle(o.exerciseId)}
                      whileTap={{ scale: 0.98 }}
                      transition={spring.snappy}
                      className={cn(
                        'flex min-h-14 w-full items-center gap-3 rounded-tile border px-3 py-2 text-left transition-colors',
                        on ? 'border-ember bg-ember-soft' : 'border-line bg-surface',
                      )}
                    >
                      <span
                        aria-hidden
                        className={cn(
                          'flex size-6 shrink-0 items-center justify-center rounded-full border-2 transition-colors',
                          on ? 'border-ember bg-ember text-[#2e211b]' : 'border-line',
                        )}
                      >
                        {on && <Icon icon={Tick02Icon} size={14} strokeWidth={3} />}
                      </span>
                      <span className="flex min-w-0 flex-1 flex-col">
                        <span className="truncate font-extrabold">{o.name}</span>
                        <span className="truncate text-xs font-bold text-muted">
                          {[
                            o.isUsual ? 'Usual pick' : o.inPool ? 'In your routines' : null,
                            lastDoneText(o, today),
                          ]
                            .filter(Boolean)
                            .join(' · ')}
                        </span>
                      </span>
                    </motion.button>
                  </li>
                );
              })}
            </ul>
            {options.length > visible.length && (
              <button
                type="button"
                onClick={() => setExpanded((list) => [...list, muscle])}
                className="min-h-11 self-start rounded-xl px-2 text-sm font-extrabold text-ember-ink"
              >
                Show all {options.length}
              </button>
            )}
          </section>
        );
      })}

      <div className="flex gap-2">
        <Button variant="secondary" onClick={onBack}>
          Back
        </Button>
        <Button
          size="lg"
          className="flex-1"
          disabled={busy || ticked.length === 0}
          onClick={onStart}
        >
          {ticked.length
            ? `Start · ${ticked.length} exercise${ticked.length === 1 ? '' : 's'}`
            : 'Tick an exercise'}
        </Button>
      </div>
    </motion.div>
  );
}

function Legend({ className, children }: { className: string; children: string }) {
  return (
    <span className="flex items-center gap-1.5">
      <span className={cn('size-3 rounded-full', className)} />
      {children}
    </span>
  );
}

/** − n + for exercises per muscle (1–4), sized for a row. */
function CountStepper({
  label,
  value,
  onChange,
}: {
  label: string;
  value: number;
  onChange: (value: number) => void;
}) {
  const button =
    'flex size-11 items-center justify-center rounded-xl bg-surface text-ink active:scale-95 disabled:opacity-35';
  return (
    <div className="flex items-center gap-1">
      <button
        type="button"
        aria-label={`Fewer ${label} exercises`}
        disabled={value <= 1}
        onClick={() => onChange(value - 1)}
        className={button}
      >
        <Icon icon={MinusSignIcon} size={16} strokeWidth={2.4} />
      </button>
      <motion.span
        key={value}
        initial={{ scale: 0.6, opacity: 0 }}
        animate={{ scale: 1, opacity: 1 }}
        transition={spring.snappy}
        aria-live="polite"
        className="w-6 text-center font-display text-lg font-bold tabular-nums"
      >
        {value}
      </motion.span>
      <button
        type="button"
        aria-label={`More ${label} exercises`}
        disabled={value >= 4}
        onClick={() => onChange(value + 1)}
        className={button}
      >
        <Icon icon={PlusSignIcon} size={16} strokeWidth={2.4} />
      </button>
    </div>
  );
}
