import {
  ArrowDown01Icon,
  ArrowUp01Icon,
  Cancel01Icon,
  MinusSignIcon,
  PlusSignIcon,
  RepeatIcon,
  Tick02Icon,
} from '@hugeicons/core-free-icons';
import { AnimatePresence, motion } from 'motion/react';
import { useEffect, useState } from 'react';
import { newId } from '@/data/ids';
import type { PreviousPerformance } from '@/data/workouts';
import { effectiveSetup } from '@/domain/setups';
import {
  addSet,
  canSwap,
  type DraftExercise,
  type DraftSet,
  formatKg,
  hasOpenSet,
  matchPrevious,
  moveExercise,
  type PreviousSet,
  parseReps,
  parseWeight,
  removeExercise,
  removeLastOpenSet,
  removeSet,
  type SetupItem,
  setKind,
  setLabels,
  suggestion,
  toggleSetDone,
  updateSet,
} from '@/domain/workout';
import { Button } from '@/ui/button';
import { Card } from '@/ui/card';
import { cn } from '@/ui/cn';
import { Icon } from '@/ui/icon';
import { Sheet } from '@/ui/sheet';
import { SetupSheet } from './setup-sheet';
import { SwapSheet } from './swap-sheet';
import { useWorkout } from './workout-store';

const iconButton =
  'flex size-11 shrink-0 items-center justify-center rounded-xl text-muted active:bg-sub disabled:opacity-30';
const GRID = 'grid grid-cols-[2.75rem_minmax(0,1fr)_4.5rem_3.75rem_2.75rem] items-center gap-1.5';

type Problem = { setId: string; reason: 'missing-reps' | 'missing-weight' };
const PROBLEM_TEXT: Record<Problem['reason'], string> = {
  'missing-reps': 'Enter reps first.',
  'missing-weight': 'Enter a weight first (0 for bodyweight).',
};

const dayFormat = new Intl.DateTimeFormat('en-GB', { day: 'numeric', month: 'short' });

type Props = {
  exercise: DraftExercise;
  name: string;
  previous: PreviousPerformance | undefined;
  /** The setup saved for this exercise, if any. */
  savedSetup: SetupItem[] | undefined;
  names: ReadonlyMap<string, string>;
  /** Exercise ids already in this workout (a swap can't pick one of them). */
  inWorkout: ReadonlySet<string>;
  isFirst: boolean;
  isLast: boolean;
};

export function ExerciseBlock({
  exercise,
  name,
  previous,
  savedSetup,
  names,
  inWorkout,
  isFirst,
  isLast,
}: Props) {
  const update = useWorkout((s) => s.update);
  const [problem, setProblem] = useState<Problem | null>(null);
  const workingCount = exercise.sets.filter((x) => x.kind === 'working').length;
  const [menuSetId, setMenuSetId] = useState<string | null>(null);
  const [swapping, setSwapping] = useState(false);
  const [editingSetup, setEditingSetup] = useState(false);
  const setup = effectiveSetup(exercise.setupToday, savedSetup);

  const labels = setLabels(exercise.sets);
  const prevBySet = matchPrevious(exercise.sets, previous?.sets);
  const menuIndex = exercise.sets.findIndex((s) => s.id === menuSetId);
  const menuSet = exercise.sets[menuIndex];

  function toggle(set: DraftSet) {
    let failed: Problem | null = null;
    update((d) => {
      const result = toggleSetDone(d, exercise.id, set.id, new Date(), previous?.sets);
      if (result.ok) return result.draft;
      failed = { setId: set.id, reason: result.reason };
      return d;
    });
    setProblem(failed);
  }

  function remove() {
    const done = exercise.sets.some((s) => s.doneAt);
    if (done && !window.confirm(`Remove ${name} and its ticked sets from this workout?`)) return;
    update((d) => removeExercise(d, exercise.id));
  }

  return (
    <Card className="flex flex-col gap-2 p-3">
      <div className="flex items-center gap-1">
        <div className="flex min-w-0 flex-1 flex-col px-1">
          <h2 className="truncate font-display text-lg font-semibold">{name}</h2>
          <span className="text-[13px] font-bold text-muted">
            {previous
              ? `Last time · ${dayFormat.format(new Date(`${previous.trainingDate}T00:00:00`))}`
              : 'First time'}
          </span>
        </div>
        {canSwap(exercise) && (
          <button
            type="button"
            className={iconButton}
            aria-label={`Swap ${name}`}
            onClick={() => setSwapping(true)}
          >
            <Icon icon={RepeatIcon} size={20} />
          </button>
        )}
        <button
          type="button"
          className={iconButton}
          aria-label={`Move ${name} up`}
          disabled={isFirst}
          onClick={() => update((d) => moveExercise(d, exercise.id, -1))}
        >
          <Icon icon={ArrowUp01Icon} />
        </button>
        <button
          type="button"
          className={iconButton}
          aria-label={`Move ${name} down`}
          disabled={isLast}
          onClick={() => update((d) => moveExercise(d, exercise.id, 1))}
        >
          <Icon icon={ArrowDown01Icon} />
        </button>
        <button type="button" className={iconButton} aria-label={`Remove ${name}`} onClick={remove}>
          <Icon icon={Cancel01Icon} size={18} />
        </button>
      </div>

      <button
        type="button"
        onClick={() => setEditingSetup(true)}
        aria-label={setup.length ? `Edit ${name} setup` : `Add ${name} setup`}
        className={cn(
          'flex min-h-11 flex-wrap items-center gap-1.5 rounded-tile px-2 py-1.5 text-left active:bg-sub',
          setup.length ? 'bg-sub' : 'border border-dashed border-line',
        )}
      >
        {setup.length === 0 ? (
          <span className="text-sm font-bold text-muted">+ Machine setup</span>
        ) : (
          setup.map((item) => (
            <span key={item.label} className="text-sm font-extrabold">
              <span className="text-muted">{item.label}</span> {item.value}
            </span>
          ))
        )}
        {exercise.setupToday && (
          <span className="ml-auto text-[11px] font-extrabold tracking-wide text-ember-ink uppercase">
            Today
          </span>
        )}
      </button>

      <div
        className={cn(GRID, 'px-0.5 text-[11px] font-extrabold tracking-wide text-muted uppercase')}
      >
        <span className="text-center">Set</span>
        <span>Previous</span>
        <span className="text-center">kg</span>
        <span className="text-center">Reps</span>
        <span className="sr-only">Done</span>
      </div>

      <ol className="flex flex-col gap-1">
        <AnimatePresence initial={false}>
          {exercise.sets.map((set, i) => (
            <SetRow
              key={set.id}
              set={set}
              label={labels[i] ?? ''}
              exerciseName={name}
              previous={prevBySet[i]}
              hint={suggestion(exercise.sets, i, previous?.sets)}
              problem={problem?.setId === set.id ? problem.reason : null}
              onChange={(patch) => {
                setProblem(null);
                update((d) => updateSet(d, exercise.id, set.id, patch));
              }}
              onToggle={() => toggle(set)}
              onMenu={() => setMenuSetId(set.id)}
              onRemove={() => update((d) => removeSet(d, exercise.id, set.id))}
            />
          ))}
        </AnimatePresence>
      </ol>

      {problem && (
        <p role="alert" className="px-1 text-sm font-bold text-danger">
          {PROBLEM_TEXT[problem.reason]}
        </p>
      )}

      <div className="flex items-center gap-2">
        {/* One stepper for working sets: − removes the last unticked set, + adds one. Outlined
            like the other controls, so it never looks like a ticked (ember) set. */}
        <fieldset className="m-0 flex h-11 min-w-0 flex-1 items-center rounded-2xl border-[1.5px] border-line bg-surface p-0">
          <legend className="sr-only">Sets of {name}</legend>
          <button
            type="button"
            aria-label={`Remove the last unticked set of ${name}`}
            disabled={!hasOpenSet(exercise)}
            onClick={() => update((d) => removeLastOpenSet(d, exercise.id))}
            className="flex h-full w-12 items-center justify-center rounded-l-2xl text-ink active:bg-sub disabled:opacity-35"
          >
            <Icon icon={MinusSignIcon} size={18} strokeWidth={2.6} />
          </button>
          <span
            aria-live="polite"
            className="flex-1 text-center text-sm font-extrabold text-ink tabular-nums"
          >
            {workingCount} {workingCount === 1 ? 'set' : 'sets'}
          </span>
          <button
            type="button"
            aria-label={`Add a set to ${name}`}
            onClick={() => update((d) => addSet(d, exercise.id, 'working', newId))}
            className="flex h-full w-12 items-center justify-center rounded-r-2xl text-ink active:bg-sub"
          >
            <Icon icon={PlusSignIcon} size={18} strokeWidth={2.6} />
          </button>
        </fieldset>
        <Button
          variant="secondary"
          size="sm"
          className="h-11"
          onClick={() => update((d) => addSet(d, exercise.id, 'warmup', newId))}
        >
          + Warm-up
        </Button>
      </div>

      <SwapSheet
        exercise={exercise}
        name={name}
        names={names}
        inWorkout={inWorkout}
        open={swapping}
        onOpenChange={setSwapping}
      />
      <SetupSheet
        exercise={exercise}
        name={name}
        current={setup}
        open={editingSetup}
        onOpenChange={setEditingSetup}
      />

      <Sheet
        open={!!menuSet}
        onOpenChange={(open) => !open && setMenuSetId(null)}
        title={menuSet ? `${name} · set ${labels[menuIndex]}` : name}
      >
        {menuSet && (
          <div className="flex flex-col gap-2">
            <Button
              variant="secondary"
              onClick={() => {
                update((d) =>
                  setKind(
                    d,
                    exercise.id,
                    menuSet.id,
                    menuSet.kind === 'warmup' ? 'working' : 'warmup',
                  ),
                );
                setMenuSetId(null);
              }}
            >
              {menuSet.kind === 'warmup' ? 'Make it a working set' : 'Make it a warm-up'}
            </Button>
            <Button
              variant="danger"
              onClick={() => {
                update((d) => removeSet(d, exercise.id, menuSet.id));
                setMenuSetId(null);
              }}
            >
              Remove set
            </Button>
          </div>
        )}
      </Sheet>
    </Card>
  );
}

type SetRowProps = {
  set: DraftSet;
  label: string;
  exerciseName: string;
  previous: PreviousSet | undefined;
  hint: { weightKg: number | null; reps: number | null } | null;
  problem: Problem['reason'] | null;
  onChange: (patch: { weightKg?: number | null; reps?: number | null }) => void;
  onToggle: () => void;
  onMenu: () => void;
  /** Swipe left: remove the set (not once it's ticked). */
  onRemove: () => void;
};

const SWIPE_REMOVE_PX = 72;

function SetRow({
  set,
  label,
  exerciseName,
  previous,
  hint,
  problem,
  onChange,
  onToggle,
  onMenu,
  onRemove,
}: SetRowProps) {
  const done = set.doneAt !== null;
  const setName = `${exerciseName}, ${label === 'W' ? 'warm-up' : `set ${label}`}`;
  return (
    <motion.li
      layout
      exit={{ opacity: 0, height: 0 }}
      transition={{ duration: 0.18 }}
      className="relative overflow-hidden rounded-tile"
    >
      {!done && (
        <span
          aria-hidden
          className="absolute inset-0 flex items-center justify-end rounded-tile bg-danger/15 pr-4 text-sm font-extrabold text-danger"
        >
          Remove
        </span>
      )}
      <motion.div
        drag={done ? false : 'x'}
        dragDirectionLock
        dragConstraints={{ left: 0, right: 0 }}
        dragElastic={{ left: 0.5, right: 0 }}
        onDragEnd={(_, info) => {
          if (info.offset.x < -SWIPE_REMOVE_PX) onRemove();
        }}
        className={cn(GRID, 'relative rounded-tile p-0.5', done ? 'bg-ember-soft' : 'bg-surface')}
      >
        <button
          type="button"
          onClick={onMenu}
          aria-label={`${setName} options`}
          className={cn(
            'flex h-11 items-center justify-center rounded-xl font-display text-base font-bold active:bg-sub',
            label === 'W' ? 'text-ember-ink' : 'text-ink',
          )}
        >
          {label}
        </button>
        <button
          type="button"
          disabled={!previous || done}
          onClick={() => previous && onChange({ weightKg: previous.weightKg, reps: previous.reps })}
          aria-label={
            previous
              ? `Use previous: ${formatKg(previous.weightKg)} kg × ${previous.reps}`
              : 'No previous set'
          }
          className="flex h-11 min-w-0 items-center truncate rounded-xl px-1 text-left text-sm font-bold text-muted tabular-nums enabled:active:bg-sub"
        >
          {previous ? `${formatKg(previous.weightKg)} × ${previous.reps}` : '—'}
        </button>
        <NumberCell
          label={`${setName} weight in kg`}
          value={set.weightKg}
          placeholder={hint?.weightKg != null ? formatKg(hint.weightKg) : '–'}
          parse={parseWeight}
          format={formatKg}
          inputMode="decimal"
          invalid={problem === 'missing-weight'}
          readOnly={done}
          onCommit={(weightKg) => onChange({ weightKg })}
        />
        <NumberCell
          label={`${setName} reps`}
          value={set.reps}
          placeholder={hint?.reps != null ? String(hint.reps) : '–'}
          parse={parseReps}
          format={String}
          inputMode="numeric"
          invalid={problem === 'missing-reps'}
          readOnly={done}
          onCommit={(reps) => onChange({ reps })}
        />
        <button
          type="button"
          aria-pressed={done}
          aria-label={`${setName} done`}
          onClick={onToggle}
          className={cn(
            'flex size-11 items-center justify-center rounded-xl border-2 transition active:scale-95',
            done ? 'border-ember bg-ember text-[#2e211b]' : 'border-line text-muted',
          )}
        >
          <Icon icon={Tick02Icon} size={22} strokeWidth={done ? 3 : 2.2} />
        </button>
      </motion.div>
    </motion.li>
  );
}

type NumberCellProps = {
  label: string;
  value: number | null;
  placeholder: string;
  parse: (text: string) => number | null | undefined;
  format: (n: number) => string;
  inputMode: 'decimal' | 'numeric';
  invalid: boolean;
  readOnly: boolean;
  onCommit: (value: number | null) => void;
};

/**
 * Keeps what you type ("62." on the way to "62.5") and saves only values that parse. When the
 * value changes from outside (ticking fills it from the suggestion), the text follows.
 */
function NumberCell({
  label,
  value,
  placeholder,
  parse,
  format,
  inputMode,
  invalid,
  readOnly,
  onCommit,
}: NumberCellProps) {
  const [text, setText] = useState(value === null ? '' : format(value));

  useEffect(() => {
    setText((t) => (parse(t) === value ? t : value === null ? '' : format(value)));
  }, [value, parse, format]);

  return (
    <input
      // Decimal fields are number inputs: some phone keyboards (Samsung) show no decimal point
      // for a text field with inputMode="decimal", which made 17.5 impossible to type.
      type={inputMode === 'decimal' ? 'number' : 'text'}
      step={inputMode === 'decimal' ? 'any' : undefined}
      inputMode={inputMode}
      enterKeyHint="next"
      autoComplete="off"
      aria-label={label}
      aria-invalid={invalid || undefined}
      readOnly={readOnly}
      value={text}
      placeholder={placeholder}
      onChange={(e) => {
        // A number input reports "" for text it can't read (a stray comma): keep what's saved.
        if (e.target.validity.badInput) return;
        setText(e.target.value);
        const parsed = parse(e.target.value);
        if (parsed !== undefined) onCommit(parsed);
      }}
      onBlur={() => {
        if (parse(text) === undefined) setText(value === null ? '' : format(value));
      }}
      className={cn(
        'h-11 w-full min-w-0 rounded-xl border border-line bg-bg text-center text-[17px] font-extrabold text-ink tabular-nums outline-none placeholder:text-muted/70 focus:border-ember aria-invalid:border-danger [appearance:textfield] [&::-webkit-inner-spin-button]:appearance-none [&::-webkit-outer-spin-button]:appearance-none',
        readOnly && 'border-transparent bg-transparent',
      )}
    />
  );
}
