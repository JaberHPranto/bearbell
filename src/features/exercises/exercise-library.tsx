import { Add01Icon, Search01Icon, StarIcon } from '@hugeicons/core-free-icons';
import { useMemo, useState } from 'react';
import { type Exercise, updateExercise, useExerciseList } from '@/data/exercises';
import { useStore } from '@/data/store-context';
import { filterExercises, type LibraryFilter } from '@/domain/exercises';
import { Button } from '@/ui/button';
import { Card } from '@/ui/card';
import { ChoiceChips } from '@/ui/chips';
import { cn } from '@/ui/cn';
import { EmptyState } from '@/ui/empty-state';
import { inputClass } from '@/ui/field';
import { Icon } from '@/ui/icon';
import { ExerciseFormSheet } from './exercise-form-sheet';
import { EQUIPMENT_LABEL, GROUP_LABEL, MUSCLE_LABEL } from './labels';

type Group = NonNullable<LibraryFilter['group']>;
const GROUPS: Group[] = ['all', 'favourites', 'chest', 'back', 'shoulders', 'arms', 'legs', 'core'];
const groupOptions = GROUPS.map((value) => ({ value, label: GROUP_LABEL[value] }));

export function ExerciseLibrary() {
  const store = useStore();
  const all = useExerciseList();
  const [query, setQuery] = useState('');
  const [group, setGroup] = useState<Group>('all');
  const [showArchived, setShowArchived] = useState(false);
  const [editing, setEditing] = useState<Exercise | undefined>();
  const [sheetOpen, setSheetOpen] = useState(false);

  const visible = useMemo(
    () => filterExercises(all ?? [], { query, group, includeArchived: showArchived }),
    [all, query, group, showArchived],
  );
  const archivedCount = (all ?? []).filter((e) => e.archivedAt && !e.deletedAt).length;
  const liveCount = (all ?? []).filter((e) => !e.archivedAt && !e.deletedAt).length;

  const openEditor = (exercise?: Exercise) => {
    setEditing(exercise);
    setSheetOpen(true);
  };

  return (
    <div className="flex flex-col gap-3">
      <div className="flex gap-2">
        <label className="relative flex-1">
          <span className="sr-only">Search exercises</span>
          <Icon
            icon={Search01Icon}
            className="pointer-events-none absolute top-1/2 left-3.5 -translate-y-1/2 text-muted"
          />
          <input
            type="search"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder={`Search ${liveCount} exercises`}
            className={cn(inputClass, 'bg-surface pl-11')}
          />
        </label>
        <Button
          size="icon"
          className="size-12"
          aria-label="Add exercise"
          onClick={() => openEditor()}
        >
          <Icon icon={Add01Icon} size={22} strokeWidth={2.4} />
        </Button>
      </div>

      <ChoiceChips
        label="Muscle group"
        options={groupOptions}
        value={group}
        onChange={setGroup}
        scroll
      />

      {all && visible.length === 0 ? (
        <EmptyState title={query ? 'No match' : 'Nothing here yet'}>
          {query
            ? 'Try fewer words, or add it as a new exercise.'
            : 'Add your first exercise with +.'}
        </EmptyState>
      ) : (
        <Card className="p-0">
          <ul className="divide-y divide-line">
            {visible.map((exercise) => (
              <li key={exercise.id} className="flex items-center gap-2 pr-2">
                <button
                  type="button"
                  onClick={() => openEditor(exercise)}
                  className="flex min-h-16 min-w-0 flex-1 flex-col justify-center px-4 py-2.5 text-left"
                >
                  <span
                    className={cn('truncate font-extrabold', exercise.archivedAt && 'text-muted')}
                  >
                    {exercise.name}
                    {exercise.archivedAt && ' · archived'}
                  </span>
                  <span className="truncate text-[13px] font-bold text-muted">
                    {EQUIPMENT_LABEL[exercise.equipment]} · {MUSCLE_LABEL[exercise.primaryMuscle]}
                  </span>
                </button>
                <button
                  type="button"
                  aria-pressed={exercise.isFavourite}
                  aria-label={`Favourite ${exercise.name}`}
                  onClick={() =>
                    updateExercise(store, exercise, { isFavourite: !exercise.isFavourite })
                  }
                  className="flex size-11 items-center justify-center rounded-xl text-muted aria-pressed:text-ember"
                >
                  <Icon
                    icon={StarIcon}
                    size={22}
                    className={exercise.isFavourite ? '[&_path]:fill-current' : undefined}
                  />
                </button>
              </li>
            ))}
          </ul>
        </Card>
      )}

      {archivedCount > 0 && (
        <Button variant="ghost" size="sm" onClick={() => setShowArchived((v) => !v)}>
          {showArchived ? 'Hide archived' : `Show archived (${archivedCount})`}
        </Button>
      )}

      <ExerciseFormSheet
        open={sheetOpen}
        onOpenChange={setSheetOpen}
        exercise={editing}
        allExercises={all ?? []}
      />
    </div>
  );
}
