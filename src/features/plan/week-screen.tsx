import {
  Add01Icon,
  ArrowRight01Icon,
  ArrowUpDownIcon,
  Edit02Icon,
  Tick02Icon,
} from '@hugeicons/core-free-icons';
import { Link } from '@tanstack/react-router';
import { motion } from 'motion/react';
import { useState } from 'react';
import { type Program, setProgramDay, useProgramDays, usePrograms } from '@/data/programs';
import { type RoutineSummary, useRoutineLibrary } from '@/data/routines';
import { useStore } from '@/data/store-context';
import { WEEKDAY_LONG, WEEKDAY_SHORT } from '@/domain/routines';
import { trainingDate, weekday as weekdayOf } from '@/domain/time';
import { Button, buttonVariants } from '@/ui/button';
import { Card } from '@/ui/card';
import { cn } from '@/ui/cn';
import { EmptyState } from '@/ui/empty-state';
import { Icon } from '@/ui/icon';
import { riseItem, spring, staggerList } from '@/ui/motion';
import { Sheet } from '@/ui/sheet';
import { NewRoutineSheet, slotLine } from '../routines/routine-row';
import { ProgramsSheet } from './programs-sheet';

/** Plan › Week: the active program as seven days. Tap a day to place a routine or rest. */
export function WeekScreen() {
  const programs = usePrograms();
  const active = programs?.active;
  const days = useProgramDays(active?.id);
  const library = useRoutineLibrary();
  const [switching, setSwitching] = useState(false);
  const [editing, setEditing] = useState<number | null>(null);

  if (!programs) return null;
  if (!active) {
    return (
      <EmptyState pose="clipboard" title="No program yet">
        A program is your week: which routine on which day, and a weekly goal.
        <div className="mt-3">
          <Button onClick={() => setSwitching(true)}>Create a program</Button>
        </div>
        <ProgramsSheet open={switching} onOpenChange={setSwitching} programs={programs} />
      </EmptyState>
    );
  }
  if (!days || !library) return null;

  const routines = new Map(library.map((r) => [r.routine.id, r]));
  const today = weekdayOf(trainingDate(new Date()));
  const planned = days.length;

  return (
    <div className="flex flex-col gap-3">
      <Card className="flex items-center gap-3">
        <div className="flex min-w-0 flex-1 flex-col">
          <span className="text-xs font-extrabold tracking-wide text-muted uppercase">
            Active program
          </span>
          <h2 className="truncate font-display text-xl font-semibold">{active.name}</h2>
          <span className="text-[13px] font-bold text-muted">
            {planned} day{planned === 1 ? '' : 's'} planned · goal {active.daysPerWeek} a week
          </span>
        </div>
        <Button variant="soft" size="sm" onClick={() => setSwitching(true)}>
          <Icon icon={ArrowUpDownIcon} size={18} />
          Switch
        </Button>
      </Card>

      <GoalHint program={active} planned={planned} />

      <motion.ol
        variants={staggerList}
        initial="hidden"
        animate="show"
        className="flex flex-col gap-2"
      >
        {WEEKDAY_SHORT.map((label, i) => {
          const weekday = i + 1;
          const day = days.find((d) => d.weekday === weekday);
          const summary = day ? routines.get(day.routineId) : undefined;
          return (
            <motion.li key={label} variants={riseItem}>
              <DayRow
                label={label}
                isToday={weekday === today}
                summary={summary}
                onOpen={() => setEditing(weekday)}
              />
            </motion.li>
          );
        })}
      </motion.ol>

      <DaySheet
        program={active}
        weekday={editing}
        current={days.find((d) => d.weekday === editing)?.routineId ?? null}
        library={library}
        onClose={() => setEditing(null)}
      />
      <ProgramsSheet open={switching} onOpenChange={setSwitching} programs={programs} />
    </div>
  );
}

/** Says so when the planned days and the weekly goal don't match. */
function GoalHint({ program, planned }: { program: Program; planned: number }) {
  if (planned === program.daysPerWeek) return null;
  const text =
    planned < program.daysPerWeek
      ? `${planned} day${planned === 1 ? '' : 's'} planned, goal is ${program.daysPerWeek}. Plan ${program.daysPerWeek - planned} more, or lower the goal in Switch › Edit.`
      : `${planned} days planned, goal is ${program.daysPerWeek}. Extra days are fine; any workout counts.`;
  return <p className="rounded-tile bg-honey-soft/60 px-3 py-2 text-[13px] font-bold">{text}</p>;
}

function DayRow({
  label,
  isToday,
  summary,
  onOpen,
}: {
  label: string;
  isToday: boolean;
  summary: RoutineSummary | undefined;
  onOpen: () => void;
}) {
  return (
    <motion.button
      type="button"
      onClick={onOpen}
      whileTap={{ scale: 0.98 }}
      transition={spring.snappy}
      aria-label={`${label}: ${summary ? summary.routine.name : 'rest'}. Change`}
      className="flex w-full items-stretch gap-2 text-left"
    >
      <span
        className={cn(
          'flex w-12 shrink-0 items-center justify-center rounded-tile bg-sub text-sm font-extrabold',
          isToday && 'ring-2 ring-honey',
        )}
      >
        {label}
      </span>
      {summary ? (
        <span className="flex min-h-14 min-w-0 flex-1 items-center gap-2 rounded-tile border border-line bg-surface px-3 py-2 shadow-card">
          <span className="flex min-w-0 flex-1 flex-col">
            <span className="truncate font-display text-[16px] font-semibold">
              {summary.routine.name}
            </span>
            <span className="truncate text-[12px] font-bold text-muted">
              {slotLine(summary.slots) || 'No slots yet'}
            </span>
          </span>
          <Icon icon={ArrowRight01Icon} size={18} className="shrink-0 text-muted" />
        </span>
      ) : (
        <span className="flex min-h-14 flex-1 items-center justify-between rounded-tile border border-dashed border-line px-3 text-sm font-bold text-muted">
          Rest
          <Icon icon={Add01Icon} size={18} />
        </span>
      )}
    </motion.button>
  );
}

/** One day: which routine goes on it (from the library), or rest. */
function DaySheet({
  program,
  weekday,
  current,
  library,
  onClose,
}: {
  program: Program;
  weekday: number | null;
  current: string | null;
  library: RoutineSummary[];
  onClose: () => void;
}) {
  const store = useStore();
  const [creating, setCreating] = useState(false);
  const dayName = weekday ? (WEEKDAY_LONG[weekday - 1] ?? '') : '';
  const place = async (routineId: string | null) => {
    if (weekday === null) return;
    await setProgramDay(store, program.id, weekday, routineId);
    onClose();
  };

  return (
    <>
      <Sheet
        open={weekday !== null}
        onOpenChange={(open) => !open && onClose()}
        title={dayName}
        description={`What to train on ${dayName} in ${program.name}.`}
      >
        <div className="flex flex-col gap-2">
          {current && (
            <div className="flex gap-2">
              <Link
                to="/routines/$routineId"
                params={{ routineId: current }}
                className={buttonVariants({
                  variant: 'secondary',
                  size: 'sm',
                  className: 'flex-1',
                })}
              >
                <Icon icon={Edit02Icon} size={18} />
                Edit this routine
              </Link>
              <Button variant="ghost" size="sm" onClick={() => place(null)}>
                Make it rest
              </Button>
            </div>
          )}
          <h3 className="mt-1 px-1 text-xs font-extrabold tracking-wide text-muted uppercase">
            {current ? 'Or put another routine here' : 'Put a routine here'}
          </h3>
          <ul className="flex flex-col gap-1.5">
            {library.map(({ routine, slots }) => {
              const on = routine.id === current;
              return (
                <li key={routine.id}>
                  <button
                    type="button"
                    aria-pressed={on}
                    onClick={() => (on ? onClose() : place(routine.id))}
                    className={cn(
                      'flex min-h-14 w-full items-center gap-3 rounded-tile border px-3 py-2 text-left active:scale-[0.99]',
                      on ? 'border-ember bg-ember-soft' : 'border-line bg-surface',
                    )}
                  >
                    <span className="flex min-w-0 flex-1 flex-col">
                      <span className="truncate font-display text-[16px] font-semibold">
                        {routine.name}
                      </span>
                      <span className="truncate text-[12px] font-bold text-muted">
                        {slotLine(slots) || 'No slots yet'}
                      </span>
                    </span>
                    {on && <Icon icon={Tick02Icon} size={20} className="text-ember-ink" />}
                  </button>
                </li>
              );
            })}
          </ul>
          <Button variant="soft" onClick={() => setCreating(true)}>
            <Icon icon={Add01Icon} size={20} strokeWidth={2.4} />
            New routine for {dayName}
          </Button>
        </div>
      </Sheet>
      <NewRoutineSheet
        open={creating}
        onOpenChange={setCreating}
        title={`New routine for ${dayName}`}
        onCreated={async (id) => {
          if (weekday !== null) await setProgramDay(store, program.id, weekday, id);
          onClose();
        }}
      />
    </>
  );
}
