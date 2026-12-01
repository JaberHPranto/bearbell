import { PROGRAM_TEMPLATES, type ProgramTemplate } from '@db/seed/templates';
import { Add01Icon, PencilEdit02Icon, Tick02Icon } from '@hugeicons/core-free-icons';
import { useEffect, useState } from 'react';
import {
  activateProgram,
  createProgram,
  deleteProgram,
  duplicateProgram,
  type Program,
  type Programs,
  updateProgram,
} from '@/data/programs';
import { useStore } from '@/data/store-context';
import { Button } from '@/ui/button';
import { cn } from '@/ui/cn';
import { TextField } from '@/ui/field';
import { Icon } from '@/ui/icon';
import { Sheet } from '@/ui/sheet';
import { Stepper } from '@/ui/stepper';

const goalText = (days: number) => `${days} workout${days === 1 ? '' : 's'} a week`;

/** Switch between programs (one tap), and open the sheets to add or edit one. */
export function ProgramsSheet({
  open,
  onOpenChange,
  programs,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  programs: Programs;
}) {
  const store = useStore();
  const [creating, setCreating] = useState(false);
  const [editing, setEditing] = useState<Program | null>(null);

  return (
    <>
      <Sheet
        open={open}
        onOpenChange={onOpenChange}
        title="Programs"
        description="The active program sets your week and your weekly goal."
      >
        <ul className="flex flex-col gap-2">
          {programs.listed.map((program) => (
            <li key={program.id} className="flex items-stretch gap-1.5">
              <button
                type="button"
                aria-pressed={program.isActive}
                onClick={async () => {
                  await activateProgram(store, program.id);
                  onOpenChange(false);
                }}
                className={cn(
                  'flex min-h-14 min-w-0 flex-1 items-center gap-3 rounded-tile border px-3 text-left active:bg-sub',
                  program.isActive ? 'border-ember bg-ember-soft' : 'border-line bg-surface',
                )}
              >
                <span
                  aria-hidden
                  className={cn(
                    'flex size-6 shrink-0 items-center justify-center rounded-full border-2',
                    program.isActive ? 'border-ember bg-ember text-[#2e211b]' : 'border-line',
                  )}
                >
                  {program.isActive && <Icon icon={Tick02Icon} size={14} strokeWidth={3} />}
                </span>
                <span className="flex min-w-0 flex-col">
                  <span className="truncate font-extrabold">{program.name}</span>
                  <span className="text-[13px] font-bold text-muted">
                    Goal: {goalText(program.daysPerWeek)}
                  </span>
                </span>
              </button>
              <button
                type="button"
                aria-label={`Edit ${program.name}`}
                onClick={() => setEditing(program)}
                className="flex size-14 shrink-0 items-center justify-center rounded-tile border border-line bg-surface text-muted active:bg-sub"
              >
                <Icon icon={PencilEdit02Icon} />
              </button>
            </li>
          ))}
        </ul>
        <Button variant="soft" onClick={() => setCreating(true)}>
          <Icon icon={Add01Icon} size={20} strokeWidth={2.4} />
          New program
        </Button>
      </Sheet>

      <NewProgramSheet
        open={creating}
        onOpenChange={setCreating}
        copyFrom={programs.active}
        onCreated={() => onOpenChange(false)}
      />
      <EditProgramSheet
        program={editing}
        onClose={() => setEditing(null)}
        canDelete={programs.listed.length > 1}
      />
    </>
  );
}

type StartFrom = ProgramTemplate['id'] | 'copy';

function NewProgramSheet({
  open,
  onOpenChange,
  copyFrom,
  onCreated,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  copyFrom: Program | undefined;
  onCreated: () => void;
}) {
  const store = useStore();
  const [name, setName] = useState('');
  const [start, setStart] = useState<StartFrom>('empty');
  const [days, setDays] = useState(4);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    if (!open) return;
    setName('');
    setStart('empty');
    setDays(4);
    setError(null);
  }, [open]);

  const choices: { value: StartFrom; label: string; description: string; goal: number }[] = [
    ...PROGRAM_TEMPLATES.map((t) => ({
      value: t.id,
      label: t.name,
      description: t.description,
      goal: t.goal,
    })),
    ...(copyFrom
      ? [
          {
            value: 'copy' as const,
            label: `Copy of ${copyFrom.name}`,
            description: 'Same routines on the same days.',
            goal: copyFrom.daysPerWeek,
          },
        ]
      : []),
  ];

  async function create() {
    const chosen = choices.find((c) => c.value === start);
    const clean = name.trim() || (start !== 'empty' && chosen ? chosen.label : '');
    if (!clean) return setError('Give it a name.');
    setBusy(true);
    try {
      if (start === 'copy' && copyFrom) {
        const id = await duplicateProgram(store, copyFrom, clean);
        const copied = await store.db.programs.get(id);
        if (copied) await updateProgram(store, copied, { daysPerWeek: days });
      } else {
        await createProgram(store, {
          name: clean,
          daysPerWeek: days,
          template: start === 'copy' ? 'empty' : start,
        });
      }
      onOpenChange(false);
      onCreated();
    } finally {
      setBusy(false);
    }
  }

  return (
    <Sheet open={open} onOpenChange={onOpenChange} title="New program">
      <fieldset className="flex min-w-0 flex-col gap-1.5">
        <legend className="mb-2 text-xs font-extrabold tracking-wide text-muted uppercase">
          Start from
        </legend>
        {choices.map((c) => {
          const on = start === c.value;
          return (
            <button
              key={c.value}
              type="button"
              aria-pressed={on}
              onClick={() => {
                setStart(c.value);
                setDays(c.goal);
              }}
              className={cn(
                'flex min-h-14 items-center gap-3 rounded-tile border px-3 py-2 text-left',
                on ? 'border-ember bg-ember-soft' : 'border-line bg-surface',
              )}
            >
              <span className="flex min-w-0 flex-1 flex-col">
                <span className="font-extrabold">{c.label}</span>
                <span className="text-[13px] font-bold text-muted">{c.description}</span>
              </span>
              {on && <Icon icon={Tick02Icon} size={20} className="text-ember-ink" />}
            </button>
          );
        })}
      </fieldset>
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
        placeholder={
          start === 'empty' ? 'e.g. Deload week' : choices.find((c) => c.value === start)?.label
        }
      />
      <div className="rounded-tile border border-line p-3">
        <Stepper
          label="Weekly goal (workouts)"
          value={days}
          canDecrement={days > 1}
          canIncrement={days < 7}
          onStep={(by) => setDays((d) => d + by)}
        />
      </div>
      <p className="text-[13px] font-bold text-muted">
        Templates reuse routines you already have with the same name, so Legs stays one routine.
      </p>
      <Button size="lg" onClick={create} disabled={busy}>
        Create program
      </Button>
    </Sheet>
  );
}

function EditProgramSheet({
  program,
  onClose,
  canDelete,
}: {
  program: Program | null;
  onClose: () => void;
  canDelete: boolean;
}) {
  const store = useStore();
  const [name, setName] = useState('');
  const [days, setDays] = useState(5);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!program) return;
    setName(program.name);
    setDays(program.daysPerWeek);
    setError(null);
  }, [program]);

  async function save() {
    if (!program) return;
    const clean = name.trim();
    if (!clean) return setError('Give it a name.');
    await updateProgram(store, program, { name: clean, daysPerWeek: days });
    onClose();
  }

  async function copy() {
    if (!program) return;
    await duplicateProgram(store, program, `${program.name} copy`.slice(0, 80));
    onClose();
  }

  async function remove() {
    if (!program) return;
    const ok = window.confirm(
      `Delete ${program.name}? Its routines stay in your library, and logged workouts stay in your history.`,
    );
    if (!ok) return;
    await deleteProgram(store, program);
    onClose();
  }

  return (
    <Sheet open={!!program} onOpenChange={(o) => !o && onClose()} title="Edit program">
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
      />
      <div className="rounded-tile border border-line p-3">
        <Stepper
          label="Weekly goal (workouts)"
          value={days}
          canDecrement={days > 1}
          canIncrement={days < 7}
          onStep={(by) => setDays((d) => d + by)}
        />
      </div>
      <div className="flex flex-col gap-2">
        <Button size="lg" onClick={save}>
          Save
        </Button>
        <Button variant="secondary" onClick={copy}>
          Duplicate
        </Button>
        {program && !program.isActive && canDelete && (
          <Button variant="danger" onClick={remove}>
            Delete program
          </Button>
        )}
        {program?.isActive && (
          <p className="text-center text-[13px] font-bold text-muted">
            The active program can't be deleted. Switch to another one first.
          </p>
        )}
      </div>
    </Sheet>
  );
}
