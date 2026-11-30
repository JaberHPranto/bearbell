import { EQUIPMENT, MUSCLES } from '@shared/vocab.ts';
import { useEffect, useState } from 'react';
import {
  createExercise,
  type Exercise,
  type ExerciseDraft,
  removeExercise,
  updateExercise,
} from '@/data/exercises';
import { useStore } from '@/data/store-context';
import { isNameTaken } from '@/domain/exercises';
import { Button } from '@/ui/button';
import { ChoiceChips, MultiChips } from '@/ui/chips';
import { TextField } from '@/ui/field';
import { Sheet } from '@/ui/sheet';
import { EQUIPMENT_LABEL, MUSCLE_LABEL } from './labels';

const equipmentOptions = EQUIPMENT.map((value) => ({ value, label: EQUIPMENT_LABEL[value] }));
const muscleOptions = MUSCLES.map((value) => ({ value, label: MUSCLE_LABEL[value] }));

const EMPTY: ExerciseDraft = {
  name: '',
  equipment: 'barbell',
  primaryMuscle: 'chest',
  secondaryMuscles: [],
  note: null,
};

type Props = {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  /** Edit this exercise; omit to create a new one. */
  exercise?: Exercise;
  allExercises: readonly Exercise[];
  onSaved?: (id: string) => void;
};

export function ExerciseFormSheet({ open, onOpenChange, exercise, allExercises, onSaved }: Props) {
  const store = useStore();
  const [draft, setDraft] = useState<ExerciseDraft>(EMPTY);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    if (!open) return;
    setDraft(exercise ? pickDraft(exercise) : EMPTY);
    setError(null);
  }, [open, exercise]);

  const set = <K extends keyof ExerciseDraft>(key: K, value: ExerciseDraft[K]) =>
    setDraft((d) => ({ ...d, [key]: value }));

  async function save() {
    const name = draft.name.trim();
    if (!name) return setError('Give it a name.');
    if (name.length > 80) return setError('Keep it under 80 characters.');
    if (isNameTaken(name, allExercises, exercise?.id)) {
      return setError('You already have an exercise with this name.');
    }
    setBusy(true);
    try {
      const clean = {
        ...draft,
        name,
        secondaryMuscles: draft.secondaryMuscles.filter((m) => m !== draft.primaryMuscle),
        note: draft.note?.trim() || null,
      };
      const id = exercise ? exercise.id : await createExercise(store, clean);
      if (exercise) await updateExercise(store, exercise, clean);
      onSaved?.(id);
      onOpenChange(false);
    } finally {
      setBusy(false);
    }
  }

  async function remove() {
    if (!exercise) return;
    const ok = window.confirm(
      `Remove ${exercise.name}? If it's been used in a workout or routine it is archived instead, so your history stays.`,
    );
    if (!ok) return;
    setBusy(true);
    try {
      await removeExercise(store, exercise);
      onOpenChange(false);
    } finally {
      setBusy(false);
    }
  }

  async function restore() {
    if (!exercise) return;
    if (isNameTaken(exercise.name, allExercises, exercise.id)) {
      return setError('Another exercise already uses this name. Rename one of them first.');
    }
    await updateExercise(store, exercise, { archivedAt: null });
    onOpenChange(false);
  }

  return (
    <Sheet
      open={open}
      onOpenChange={onOpenChange}
      title={exercise ? 'Edit exercise' : 'New exercise'}
      description={
        exercise?.archivedAt ? 'Archived: hidden from pickers, history kept.' : undefined
      }
    >
      <TextField
        label="Name"
        value={draft.name}
        onValueChange={(v) => {
          set('name', v);
          setError(null);
        }}
        error={error}
        maxLength={80}
        autoComplete="off"
        placeholder="e.g. Incline Dumbbell Press"
      />

      <fieldset className="flex flex-col gap-2">
        <legend className="mb-2 text-xs font-extrabold tracking-wide text-muted uppercase">
          Equipment
        </legend>
        <ChoiceChips
          label="Equipment"
          options={equipmentOptions}
          value={draft.equipment}
          onChange={(v) => set('equipment', v)}
        />
      </fieldset>

      <fieldset className="flex flex-col gap-2">
        <legend className="mb-2 text-xs font-extrabold tracking-wide text-muted uppercase">
          Main muscle
        </legend>
        <ChoiceChips
          label="Main muscle"
          options={muscleOptions}
          value={draft.primaryMuscle}
          onChange={(v) => set('primaryMuscle', v)}
        />
      </fieldset>

      <fieldset className="flex flex-col gap-2">
        <legend className="mb-2 text-xs font-extrabold tracking-wide text-muted uppercase">
          Also works
        </legend>
        <MultiChips
          label="Also works"
          options={muscleOptions.filter((o) => o.value !== draft.primaryMuscle)}
          value={draft.secondaryMuscles}
          onChange={(v) => set('secondaryMuscles', v)}
        />
      </fieldset>

      <TextField
        label="Note"
        value={draft.note ?? ''}
        onValueChange={(v) => set('note', v)}
        placeholder="Optional, e.g. pause 1 s on the chest"
        maxLength={300}
      />

      <div className="mt-1 flex flex-col gap-2">
        <Button size="lg" onClick={save} disabled={busy}>
          {exercise ? 'Save changes' : 'Add exercise'}
        </Button>
        {exercise?.archivedAt && (
          <Button variant="secondary" onClick={restore} disabled={busy}>
            Bring back
          </Button>
        )}
        {exercise && !exercise.archivedAt && (
          <Button variant="danger" onClick={remove} disabled={busy}>
            Remove
          </Button>
        )}
      </div>
    </Sheet>
  );
}

function pickDraft(e: Exercise): ExerciseDraft {
  return {
    name: e.name,
    equipment: e.equipment,
    primaryMuscle: e.primaryMuscle,
    secondaryMuscles: [...e.secondaryMuscles],
    note: e.note,
  };
}
