import { ArrowRight01Icon } from '@hugeicons/core-free-icons';
import { Link, useNavigate } from '@tanstack/react-router';
import { useState } from 'react';
import { createRoutine, type RoutineSummary, type RoutineUse } from '@/data/routines';
import { useStore } from '@/data/store-context';
import { rangeLabel, WEEKDAY_SHORT } from '@/domain/routines';
import { Button } from '@/ui/button';
import { Card } from '@/ui/card';
import { TextField } from '@/ui/field';
import { Icon } from '@/ui/icon';
import { Sheet } from '@/ui/sheet';
import { MUSCLE_LABEL } from '../exercises/labels';

export const slotLine = (slots: RoutineSummary['slots']) =>
  slots.map((s) => `${s.label || MUSCLE_LABEL[s.muscle]} ${rangeLabel(s)}`).join(' · ');

/** "5-day split · Mon, Thu · Upper/Lower · Tue", or "Not planned". */
export function usageLine(uses: readonly RoutineUse[] | undefined): string {
  if (!uses?.length) return 'Not planned on any day';
  const byProgram = new Map<string, { name: string; days: string[]; active: boolean }>();
  for (const u of uses) {
    const entry = byProgram.get(u.programId) ?? { name: u.programName, days: [], active: u.active };
    entry.days.push(WEEKDAY_SHORT[u.weekday - 1] ?? '');
    byProgram.set(u.programId, entry);
  }
  return [...byProgram.values()]
    .sort((a, b) => Number(b.active) - Number(a.active))
    .map((p) => `${p.name} · ${p.days.join(', ')}`)
    .join('  ·  ');
}

/** A routine in a list: name and its slots, opening the editor. */
export function RoutineRow({
  summary: { routine, slots },
  detail,
}: {
  summary: RoutineSummary;
  /** An extra line under the slots, e.g. where it is planned. */
  detail?: string;
}) {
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
            {slotLine(slots) || 'No slots yet'}
          </span>
          {detail && <span className="truncate text-xs font-bold text-muted/80">{detail}</span>}
        </span>
        <Icon icon={ArrowRight01Icon} className="shrink-0 text-muted" />
      </Link>
    </Card>
  );
}

/** Names a new routine; by default opens it to add slots. */
export function NewRoutineSheet({
  open,
  onOpenChange,
  title = 'New routine',
  onCreated,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  title?: string;
  /** Called with the new id before the editor opens (e.g. to place it on a day). */
  onCreated?: (routineId: string) => Promise<void>;
}) {
  const store = useStore();
  const navigate = useNavigate();
  const [name, setName] = useState('');
  const [error, setError] = useState<string | null>(null);

  async function create() {
    const clean = name.trim();
    if (!clean) return setError('Give it a name.');
    const id = await createRoutine(store, clean);
    await onCreated?.(id);
    onOpenChange(false);
    setName('');
    await navigate({ to: '/routines/$routineId', params: { routineId: id } });
  }

  return (
    <Sheet open={open} onOpenChange={onOpenChange} title={title}>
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
