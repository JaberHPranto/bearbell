import { Add01Icon, ArrowRight01Icon, ArrowUpDownIcon } from '@hugeicons/core-free-icons';
import { Link, useNavigate } from '@tanstack/react-router';
import { useState } from 'react';
import { usePrograms } from '@/data/programs';
import { createRoutine, type RoutineSummary, useRoutines } from '@/data/routines';
import { useStore } from '@/data/store-context';
import { KIND_LABEL } from '@/domain/programs';
import { rangeLabel, WEEKDAY_SHORT } from '@/domain/routines';
import { Button } from '@/ui/button';
import { Card } from '@/ui/card';
import { EmptyState } from '@/ui/empty-state';
import { TextField } from '@/ui/field';
import { Icon } from '@/ui/icon';
import { Sheet } from '@/ui/sheet';
import { MUSCLE_LABEL } from '../exercises/labels';
import { ProgramsSheet } from '../plan/programs-sheet';

/** Plan → Routines: the active program, laid out as the week. */
export function RoutineList() {
  const programs = usePrograms();
  const active = programs?.active;
  const routines = useRoutines(active?.id);
  const addonsRoutines = useRoutines(programs?.addons?.id);
  const [switching, setSwitching] = useState(false);
  const [creating, setCreating] = useState(false);

  if (!programs) return null;
  if (!active) {
    return (
      <EmptyState pose="clipboard" title="No program yet">
        Programs hold your routines and set your weekly goal.
        <div className="mt-3">
          <Button onClick={() => setSwitching(true)}>Create a program</Button>
        </div>
        <ProgramsSheet open={switching} onOpenChange={setSwitching} programs={programs} />
      </EmptyState>
    );
  }

  const scheduled = (weekday: number) =>
    routines?.filter((r) => r.routine.weekday === weekday) ?? [];
  const unscheduled = routines?.filter((r) => r.routine.weekday === null) ?? [];
  const addons = addonsRoutines?.[0];

  return (
    <div className="flex flex-col gap-3">
      <Card className="flex items-center gap-3">
        <div className="flex min-w-0 flex-1 flex-col">
          <span className="text-xs font-extrabold tracking-wide text-muted uppercase">
            Active program
          </span>
          <h2 className="truncate font-display text-xl font-semibold">{active.name}</h2>
          <span className="text-[13px] font-bold text-muted">
            {KIND_LABEL[active.kind === 'addons' ? 'split' : active.kind]} · goal{' '}
            {active.daysPerWeek} a week
          </span>
        </div>
        <Button variant="soft" size="sm" onClick={() => setSwitching(true)}>
          <Icon icon={ArrowUpDownIcon} size={18} />
          Switch
        </Button>
      </Card>

      {routines && routines.length === 0 && (
        <EmptyState pose="clipboard" title="No routines yet">
          A routine is a day's plan: muscle slots, each with a pool of exercises to pick from.
        </EmptyState>
      )}

      <ol className="flex flex-col gap-2">
        {WEEKDAY_SHORT.map((label, i) => {
          const weekday = i + 1;
          const day = scheduled(weekday);
          if (day.length === 0 && weekday > 5) return null; // weekends: home, unless planned
          return (
            <li key={label} className="flex items-stretch gap-2">
              <span className="flex w-11 shrink-0 items-center justify-center rounded-tile bg-sub text-sm font-extrabold">
                {label}
              </span>
              <div className="flex min-w-0 flex-1 flex-col gap-2">
                {day.length === 0 ? (
                  <div className="flex min-h-12 items-center rounded-tile border border-dashed border-line px-3 text-sm font-bold text-muted">
                    Rest
                  </div>
                ) : (
                  day.map((summary) => <RoutineRow key={summary.routine.id} summary={summary} />)
                )}
              </div>
            </li>
          );
        })}
      </ol>

      {unscheduled.length > 0 && (
        <section className="flex flex-col gap-2">
          <h3 className="px-1 text-xs font-extrabold tracking-wide text-muted uppercase">
            Not scheduled
          </h3>
          {unscheduled.map((summary) => (
            <RoutineRow key={summary.routine.id} summary={summary} />
          ))}
        </section>
      )}

      <Button variant="soft" onClick={() => setCreating(true)}>
        <Icon icon={Add01Icon} size={20} strokeWidth={2.4} />
        New routine
      </Button>

      {addons && (
        <section className="flex flex-col gap-2">
          <h3 className="px-1 text-xs font-extrabold tracking-wide text-muted uppercase">
            Add-ons
          </h3>
          <RoutineRow summary={addons} />
          <p className="px-1 text-[13px] font-bold text-muted">
            One tap at the end of any workout. Edit the slots and pools like any routine.
          </p>
        </section>
      )}

      <ProgramsSheet open={switching} onOpenChange={setSwitching} programs={programs} />
      <NewRoutineSheet programId={active.id} open={creating} onOpenChange={setCreating} />
    </div>
  );
}

function RoutineRow({ summary: { routine, slots } }: { summary: RoutineSummary }) {
  const line = slots
    .map((s) => `${s.label || MUSCLE_LABEL[s.muscle]} ${rangeLabel(s)}`)
    .join(' · ');
  return (
    <Card className="p-0">
      <Link
        to="/routines/$routineId"
        params={{ routineId: routine.id }}
        className="flex min-h-16 items-center gap-3 px-3 py-2.5"
      >
        <span className="flex min-w-0 flex-1 flex-col gap-0.5">
          <span className="truncate font-display text-[17px] font-semibold">{routine.name}</span>
          <span className="line-clamp-2 text-[13px] font-bold text-muted">
            {line || 'No slots yet'}
          </span>
        </span>
        <Icon icon={ArrowRight01Icon} className="shrink-0 text-muted" />
      </Link>
    </Card>
  );
}

function NewRoutineSheet({
  programId,
  open,
  onOpenChange,
}: {
  programId: string;
  open: boolean;
  onOpenChange: (open: boolean) => void;
}) {
  const store = useStore();
  const navigate = useNavigate();
  const [name, setName] = useState('');
  const [error, setError] = useState<string | null>(null);

  async function create() {
    const clean = name.trim();
    if (!clean) return setError('Give it a name.');
    const id = await createRoutine(store, programId, clean);
    onOpenChange(false);
    setName('');
    await navigate({ to: '/routines/$routineId', params: { routineId: id } });
  }

  return (
    <Sheet open={open} onOpenChange={onOpenChange} title="New routine">
      <form
        className="flex flex-col gap-4"
        onSubmit={(e) => {
          e.preventDefault();
          void create();
        }}
      >
        <TextField
          label="Name"
          value={name}
          onValueChange={(v) => {
            setName(v);
            setError(null);
          }}
          error={error}
          maxLength={80}
          autoComplete="off"
          placeholder="e.g. Chest & Biceps"
        />
        <Button type="submit" size="lg">
          Create and add slots
        </Button>
      </form>
    </Sheet>
  );
}
