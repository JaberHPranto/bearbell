import {
  Add01Icon,
  ArrowDown01Icon,
  ArrowLeft01Icon,
  ArrowUp01Icon,
  Cancel01Icon,
  PencilEdit02Icon,
  Tick02Icon,
} from '@hugeicons/core-free-icons';
import { MUSCLES, type Muscle } from '@shared/vocab.ts';
import { useNavigate } from '@tanstack/react-router';
import { type ReactNode, useEffect, useMemo, useState } from 'react';
import { type Exercise, useExerciseList } from '@/data/exercises';
import {
  addSlot,
  addToPool,
  deleteRoutine,
  duplicateRoutine,
  moveSlot,
  type PoolItem,
  type Routine,
  type RoutineSlot,
  removeFromPool,
  removeSlot,
  setUsual,
  updateRoutine,
  updateSlot,
  useRoutineTree,
  useRoutineUsage,
} from '@/data/routines';
import { useStore } from '@/data/store-context';
import {
  groupOf,
  rangeLabel,
  SLOT_COUNT_MAX,
  SLOT_COUNT_MIN,
  type SlotIssue,
  type SlotRange,
  slotIssues,
  stepRange,
} from '@/domain/routines';
import { Button, buttonVariants } from '@/ui/button';
import { Card } from '@/ui/card';
import { ChoiceChips } from '@/ui/chips';
import { cn } from '@/ui/cn';
import { EmptyState } from '@/ui/empty-state';
import { TextField } from '@/ui/field';
import { Icon } from '@/ui/icon';
import { Sheet } from '@/ui/sheet';
import { Stepper } from '@/ui/stepper';
import { ExercisePickerSheet } from '../exercises/exercise-picker-sheet';
import { MUSCLE_LABEL } from '../exercises/labels';
import { usageLine } from './routine-row';

const iconButton =
  'flex size-11 shrink-0 items-center justify-center rounded-xl text-muted active:bg-sub disabled:opacity-30';

export function RoutineEditor({ routineId }: { routineId: string }) {
  const store = useStore();
  const navigate = useNavigate();
  const tree = useRoutineTree(routineId);
  const usage = useRoutineUsage();
  const exercises = useExerciseList();
  const byId = useMemo(() => new Map((exercises ?? []).map((e) => [e.id, e])), [exercises]);

  const [addingSlot, setAddingSlot] = useState(false);
  const [editingSlotId, setEditingSlotId] = useState<string | null>(null);
  const [pickerSlotId, setPickerSlotId] = useState<string | null>(null);

  if (tree === undefined) return null;
  if (tree === null) {
    return (
      <EditorFrame>
        <EmptyState pose="confused" title="Routine not found">
          It may have been deleted on another device.
        </EmptyState>
      </EditorFrame>
    );
  }

  const editingSlot = tree.slots.find((s) => s.id === editingSlotId);
  const pickerSlot = tree.slots.find((s) => s.id === pickerSlotId);
  const pickerPool = pickerSlot ? (tree.pools.get(pickerSlot.id) ?? []) : [];

  async function remove() {
    if (!tree) return;
    const uses = usage?.get(tree.routine.id);
    const where = uses?.length
      ? ` It is planned on ${usageLine(uses)}; those days become rest.`
      : '';
    const ok = window.confirm(
      `Delete ${tree.routine.name}?${where} Workouts you've already logged with it stay in your history.`,
    );
    if (!ok) return;
    await deleteRoutine(store, tree);
    await navigate({ to: '/plan/routines' });
  }

  async function duplicate() {
    if (!tree) return;
    const id = await duplicateRoutine(store, tree, `${tree.routine.name} B`.slice(0, 80));
    await navigate({ to: '/routines/$routineId', params: { routineId: id } });
  }

  return (
    <EditorFrame>
      <RoutineDetails key={tree.routine.id} routine={tree.routine} />

      <h2 className="mt-2 px-1 text-xs font-extrabold tracking-wide text-muted uppercase">
        Muscle slots
      </h2>
      {tree.slots.length === 0 && (
        <p className="px-1 text-sm font-bold text-muted">
          Add a slot for each muscle you train on this day, e.g. Chest × 2–3.
        </p>
      )}
      <ol className="flex flex-col gap-2.5">
        {tree.slots.map((slot, i) => (
          <li key={slot.id}>
            <SlotCard
              slot={slot}
              pool={tree.pools.get(slot.id) ?? []}
              exercises={byId}
              isFirst={i === 0}
              isLast={i === tree.slots.length - 1}
              onMove={(by) => moveSlot(store, tree, slot.id, by)}
              onEdit={() => setEditingSlotId(slot.id)}
              onAddExercises={() => setPickerSlotId(slot.id)}
            />
          </li>
        ))}
      </ol>

      <Button variant="soft" onClick={() => setAddingSlot(true)}>
        <Icon icon={Add01Icon} size={20} strokeWidth={2.4} />
        Add muscle slot
      </Button>

      {!tree.routine.isAddon && (
        <Button variant="secondary" className="mt-6" onClick={duplicate}>
          Duplicate as a variant
        </Button>
      )}
      {!tree.routine.isAddon && (
        <Button variant="danger" onClick={remove}>
          Delete routine
        </Button>
      )}

      <AddSlotSheet
        open={addingSlot}
        onOpenChange={setAddingSlot}
        onPick={async (muscle) => {
          setAddingSlot(false);
          const id = await addSlot(store, tree, muscle);
          setPickerSlotId(id); // straight on to filling its pool
        }}
      />
      <SlotSheet
        slot={editingSlot}
        pool={editingSlot ? (tree.pools.get(editingSlot.id) ?? []) : []}
        onOpenChange={(open) => !open && setEditingSlotId(null)}
      />
      <ExercisePickerSheet
        open={!!pickerSlot}
        onOpenChange={(open) => !open && setPickerSlotId(null)}
        title={pickerSlot ? `${slotTitle(pickerSlot)} exercises` : 'Exercises'}
        initialGroup={pickerSlot ? groupOf(pickerSlot.muscle) : 'all'}
        alreadyIn={new Set(pickerPool.map((p) => p.exerciseId))}
        onAdd={(ids) => {
          if (pickerSlot) void addToPool(store, pickerSlot, pickerPool, ids);
        }}
      />
    </EditorFrame>
  );
}

function EditorFrame({ children }: { children: ReactNode }) {
  const navigate = useNavigate();
  return (
    <main className="mx-auto flex max-w-lg flex-col gap-3 px-3.5 pt-3 pb-[calc(2rem+env(safe-area-inset-bottom,0px))]">
      <header className="flex items-center gap-1">
        <button
          type="button"
          aria-label="Back"
          onClick={() =>
            history.length > 1 ? history.back() : void navigate({ to: '/plan/routines' })
          }
          className={iconButton}
        >
          <Icon icon={ArrowLeft01Icon} size={24} className="text-ink" />
        </button>
        <h1 className="font-display text-[22px] font-bold">Edit routine</h1>
      </header>
      {children}
    </main>
  );
}

const slotTitle = (slot: RoutineSlot) => slot.label || MUSCLE_LABEL[slot.muscle];

// ── Name, where it's used, note ──────────────────────────────────────────────────────────────────────

/** Where this routine is planned; edits here change it on every one of those days. */
function UsedOn({ routineId, isAddon }: { routineId: string; isAddon: boolean }) {
  const usage = useRoutineUsage();
  if (isAddon) {
    return (
      <p className="text-[13px] font-bold text-muted">
        The add-on list: offered as one-tap extras at the end of any workout.
      </p>
    );
  }
  if (!usage) return null;
  const uses = usage.get(routineId);
  return (
    <div className="flex flex-col gap-1">
      <span className="text-xs font-extrabold tracking-wide text-muted uppercase">Planned on</span>
      <p className="text-sm font-bold">{usageLine(uses)}</p>
      {uses && uses.length > 1 && (
        <p className="text-[13px] font-bold text-muted">
          Changes here apply on every one of these days. Duplicate it for a variant.
        </p>
      )}
      {!uses?.length && (
        <p className="text-[13px] font-bold text-muted">Place it on a day in Plan › Week.</p>
      )}
    </div>
  );
}

/** Text fields save on blur, so typing doesn't queue a sync per keystroke. */
function RoutineDetails({ routine }: { routine: Routine }) {
  const store = useStore();
  const [name, setName] = useState(routine.name);
  const [note, setNote] = useState(routine.note ?? '');
  const [error, setError] = useState<string | null>(null);

  function saveName() {
    const clean = name.trim();
    if (!clean) {
      setError('Give it a name.');
      return;
    }
    if (clean !== routine.name) void updateRoutine(store, routine, { name: clean });
  }

  function saveNote() {
    const clean = note.trim() || null;
    if (clean !== routine.note) void updateRoutine(store, routine, { note: clean });
  }

  return (
    <Card className="flex flex-col gap-4">
      <TextField
        label="Name"
        value={name}
        onValueChange={(v) => {
          setName(v);
          setError(null);
        }}
        onBlur={saveName}
        error={error}
        maxLength={80}
        autoComplete="off"
      />
      <UsedOn routineId={routine.id} isAddon={routine.isAddon} />
      <TextField
        label="Note"
        value={note}
        onValueChange={setNote}
        onBlur={saveNote}
        maxLength={300}
        placeholder="Optional, e.g. go heavy on the first exercise"
      />
    </Card>
  );
}

// ── Slot card ────────────────────────────────────────────────────────────────────────────

const ISSUE_TEXT: Record<SlotIssue, string> = {
  'empty-pool': 'Add at least one exercise so workouts can start with it.',
  'pool-too-small': 'Fewer exercises in the pool than the minimum.',
  'too-many-usual': 'More usual picks than the maximum; only the first ones will be used.',
};

type SlotCardProps = {
  slot: RoutineSlot;
  pool: PoolItem[];
  exercises: ReadonlyMap<string, Exercise>;
  isFirst: boolean;
  isLast: boolean;
  onMove: (by: -1 | 1) => void;
  onEdit: () => void;
  onAddExercises: () => void;
};

function SlotCard({
  slot,
  pool,
  exercises,
  isFirst,
  isLast,
  onMove,
  onEdit,
  onAddExercises,
}: SlotCardProps) {
  const store = useStore();
  const issues = slotIssues(slot, pool);
  const title = slotTitle(slot);

  return (
    <Card className="flex flex-col gap-2 p-3">
      <div className="flex items-center gap-1">
        <div className="flex min-w-0 flex-1 flex-col px-1">
          <h3 className="truncate font-display text-lg font-semibold">
            {title} <span className="text-ember-ink">× {rangeLabel(slot)}</span>
          </h3>
          {slot.label && slot.label !== MUSCLE_LABEL[slot.muscle] && (
            <span className="text-[13px] font-bold text-muted">{MUSCLE_LABEL[slot.muscle]}</span>
          )}
        </div>
        <button
          type="button"
          className={iconButton}
          aria-label={`Move ${title} up`}
          disabled={isFirst}
          onClick={() => onMove(-1)}
        >
          <Icon icon={ArrowUp01Icon} />
        </button>
        <button
          type="button"
          className={iconButton}
          aria-label={`Move ${title} down`}
          disabled={isLast}
          onClick={() => onMove(1)}
        >
          <Icon icon={ArrowDown01Icon} />
        </button>
        <button type="button" className={iconButton} aria-label={`Edit ${title}`} onClick={onEdit}>
          <Icon icon={PencilEdit02Icon} />
        </button>
      </div>

      {pool.length > 0 && (
        <ul className="flex flex-col divide-y divide-line rounded-tile border border-line">
          {pool.map((item) => {
            const name = exercises.get(item.exerciseId)?.name ?? 'Unknown exercise';
            return (
              <li key={item.id} className="flex items-center gap-1 py-1 pr-1 pl-3">
                <span className="min-w-0 flex-1 truncate text-[15px] font-extrabold">{name}</span>
                <button
                  type="button"
                  aria-pressed={item.isUsual}
                  aria-label={`Usual pick: ${name}`}
                  onClick={() => setUsual(store, item, !item.isUsual)}
                  className={cn(
                    'flex min-h-11 items-center gap-1 rounded-full px-3 text-xs font-extrabold',
                    item.isUsual ? 'bg-ember-soft text-ember-ink' : 'text-muted',
                  )}
                >
                  {item.isUsual && <Icon icon={Tick02Icon} size={14} strokeWidth={3} />}
                  Usual
                </button>
                <button
                  type="button"
                  className={iconButton}
                  aria-label={`Remove ${name} from ${title}`}
                  onClick={() => removeFromPool(store, item)}
                >
                  <Icon icon={Cancel01Icon} size={18} />
                </button>
              </li>
            );
          })}
        </ul>
      )}

      {issues.map((issue) => (
        <p key={issue} className="px-1 text-[13px] font-bold text-muted">
          {ISSUE_TEXT[issue]}
        </p>
      ))}

      <button
        type="button"
        onClick={onAddExercises}
        className={buttonVariants({ variant: 'ghost', size: 'sm', className: 'self-start' })}
      >
        <Icon icon={Add01Icon} size={18} strokeWidth={2.4} />
        Add exercises
      </button>
    </Card>
  );
}

// ── Sheets ───────────────────────────────────────────────────────────────────────────────

function AddSlotSheet({
  open,
  onOpenChange,
  onPick,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onPick: (muscle: Muscle) => void;
}) {
  return (
    <Sheet open={open} onOpenChange={onOpenChange} title="Add a muscle slot">
      <div className="grid grid-cols-3 gap-2">
        {MUSCLES.map((muscle) => (
          <Button key={muscle} variant="secondary" size="sm" onClick={() => onPick(muscle)}>
            {MUSCLE_LABEL[muscle]}
          </Button>
        ))}
      </div>
    </Sheet>
  );
}

const muscleOptions = MUSCLES.map((value) => ({ value, label: MUSCLE_LABEL[value] }));

function SlotSheet({
  slot,
  pool,
  onOpenChange,
}: {
  slot: RoutineSlot | undefined;
  pool: PoolItem[];
  onOpenChange: (open: boolean) => void;
}) {
  const store = useStore();
  const [muscle, setMuscle] = useState<Muscle>('chest');
  const [label, setLabel] = useState('');
  const [range, setRange] = useState<SlotRange>({ minCount: 2, maxCount: 3 });

  useEffect(() => {
    if (!slot) return;
    setMuscle(slot.muscle);
    setLabel(slot.label ?? '');
    setRange({ minCount: slot.minCount, maxCount: slot.maxCount });
  }, [slot]);

  async function save() {
    if (!slot) return;
    await updateSlot(store, slot, { muscle, label: label.trim() || null, ...range });
    onOpenChange(false);
  }

  async function remove() {
    if (!slot) return;
    if (!window.confirm(`Remove the ${slotTitle(slot)} slot and its exercise pool?`)) return;
    await removeSlot(store, slot, pool);
    onOpenChange(false);
  }

  const step = (end: 'min' | 'max') => (by: -1 | 1) => setRange((r) => stepRange(r, end, by));

  return (
    <Sheet open={!!slot} onOpenChange={onOpenChange} title="Edit slot">
      <fieldset className="flex flex-col gap-2">
        <legend className="mb-2 text-xs font-extrabold tracking-wide text-muted uppercase">
          Muscle
        </legend>
        <ChoiceChips label="Muscle" options={muscleOptions} value={muscle} onChange={setMuscle} />
      </fieldset>
      <TextField
        label="Label"
        value={label}
        onValueChange={setLabel}
        maxLength={40}
        autoComplete="off"
        placeholder={`Optional, e.g. Upper ${MUSCLE_LABEL[muscle].toLowerCase()}`}
      />
      <div className="flex flex-col gap-2 rounded-tile border border-line p-3">
        <span className="text-xs font-extrabold tracking-wide text-muted uppercase">
          Exercises per workout
        </span>
        <Stepper
          label="At least"
          value={range.minCount}
          canDecrement={range.minCount > SLOT_COUNT_MIN}
          canIncrement={range.minCount < SLOT_COUNT_MAX}
          onStep={step('min')}
        />
        <Stepper
          label="At most"
          value={range.maxCount}
          canDecrement={range.maxCount > SLOT_COUNT_MIN}
          canIncrement={range.maxCount < SLOT_COUNT_MAX}
          onStep={step('max')}
        />
      </div>
      <div className="mt-1 flex flex-col gap-2">
        <Button size="lg" onClick={save}>
          Save slot
        </Button>
        <Button variant="danger" onClick={remove}>
          Remove slot
        </Button>
      </div>
    </Sheet>
  );
}
