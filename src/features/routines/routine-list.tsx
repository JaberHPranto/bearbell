import { Add01Icon, ArrowRight01Icon } from '@hugeicons/core-free-icons';
import { Link, useNavigate } from '@tanstack/react-router';
import { useState } from 'react';
import { usePrograms } from '@/data/programs';
import { createRoutine, type RoutineSummary, useRoutines } from '@/data/routines';
import { useStore } from '@/data/store-context';
import { rangeLabel, weekdayShort } from '@/domain/routines';
import { Button } from '@/ui/button';
import { Card } from '@/ui/card';
import { EmptyState } from '@/ui/empty-state';
import { TextField } from '@/ui/field';
import { Icon } from '@/ui/icon';
import { Sheet } from '@/ui/sheet';
import { MUSCLE_LABEL } from '../exercises/labels';

export function RoutineList() {
  const programs = usePrograms();
  const programId = programs?.active?.id;
  const routines = useRoutines(programId);
  const [creating, setCreating] = useState(false);

  return (
    <div className="flex flex-col gap-3">
      {routines && routines.length === 0 ? (
        <EmptyState pose="clipboard" title="No routines yet">
          A routine is a day's plan: muscle slots, each with a pool of exercises to pick from.
        </EmptyState>
      ) : (
        <ul className="flex flex-col gap-2.5">
          {routines?.map((summary) => (
            <li key={summary.routine.id}>
              <RoutineCard summary={summary} />
            </li>
          ))}
        </ul>
      )}

      <Button variant="soft" onClick={() => setCreating(true)}>
        <Icon icon={Add01Icon} size={20} strokeWidth={2.4} />
        New routine
      </Button>

      <NewRoutineSheet programId={programId} open={creating} onOpenChange={setCreating} />
    </div>
  );
}

function RoutineCard({ summary: { routine, slots } }: { summary: RoutineSummary }) {
  const day = weekdayShort(routine.weekday);
  const line = slots
    .map((s) => `${s.label || MUSCLE_LABEL[s.muscle]} ${rangeLabel(s)}`)
    .join(' · ');
  return (
    <Card className="p-0">
      <Link
        to="/routines/$routineId"
        params={{ routineId: routine.id }}
        className="flex min-h-18 items-center gap-3 px-4 py-3"
      >
        <span className="flex min-w-0 flex-1 flex-col gap-0.5">
          <span className="flex items-center gap-2">
            <span className="truncate font-display text-lg font-semibold">{routine.name}</span>
            {day && (
              <span className="shrink-0 rounded-full bg-ember-soft px-2 py-0.5 text-xs font-extrabold text-ember-ink">
                {day}
              </span>
            )}
          </span>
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
  programId: string | undefined;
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
    if (!programId) return;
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
