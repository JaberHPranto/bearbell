import { Search01Icon, Tick02Icon } from '@hugeicons/core-free-icons';
import { useEffect, useMemo, useState } from 'react';
import { useExerciseList } from '@/data/exercises';
import { filterExercises, type LibraryFilter } from '@/domain/exercises';
import { Button } from '@/ui/button';
import { ChoiceChips } from '@/ui/chips';
import { cn } from '@/ui/cn';
import { inputClass } from '@/ui/field';
import { Icon } from '@/ui/icon';
import { Sheet } from '@/ui/sheet';
import { EQUIPMENT_LABEL, GROUP_LABEL, MUSCLE_LABEL } from './labels';

type Group = NonNullable<LibraryFilter['group']>;
const GROUPS: Group[] = ['all', 'favourites', 'chest', 'back', 'shoulders', 'arms', 'legs', 'core'];
const groupOptions = GROUPS.map((value) => ({ value, label: GROUP_LABEL[value] }));

type Props = {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  title: string;
  /** Group the list opens on, e.g. the slot's muscle group. */
  initialGroup?: Group;
  /** Exercises already present; shown ticked and not selectable. */
  alreadyIn?: ReadonlySet<string>;
  onAdd: (exerciseIds: string[]) => void;
};

/** Pick one or more exercises from the library (archived ones are hidden). */
export function ExercisePickerSheet({
  open,
  onOpenChange,
  title,
  initialGroup = 'all',
  alreadyIn,
  onAdd,
}: Props) {
  const all = useExerciseList();
  const [query, setQuery] = useState('');
  const [group, setGroup] = useState<Group>(initialGroup);
  const [picked, setPicked] = useState<string[]>([]);

  useEffect(() => {
    if (!open) return;
    setQuery('');
    setGroup(initialGroup);
    setPicked([]);
  }, [open, initialGroup]);

  // A search looks across every group: typing a name should find it wherever it lives.
  const visible = useMemo(
    () => filterExercises(all ?? [], { query, group: query.trim() ? 'all' : group }),
    [all, query, group],
  );

  const toggle = (id: string) =>
    setPicked((p) => (p.includes(id) ? p.filter((x) => x !== id) : [...p, id]));

  return (
    <Sheet open={open} onOpenChange={onOpenChange} title={title} className="h-[92dvh]">
      <label className="relative">
        <span className="sr-only">Search exercises</span>
        <Icon
          icon={Search01Icon}
          className="pointer-events-none absolute top-1/2 left-3.5 -translate-y-1/2 text-muted"
        />
        <input
          type="search"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          placeholder="Search"
          className={cn(inputClass, 'pl-11')}
        />
      </label>
      {!query.trim() && (
        <ChoiceChips
          label="Muscle group"
          options={groupOptions}
          value={group}
          onChange={setGroup}
          scroll
        />
      )}

      <ul className="-mx-1 flex flex-col">
        {visible.map((exercise) => {
          const present = alreadyIn?.has(exercise.id) ?? false;
          const checked = present || picked.includes(exercise.id);
          return (
            <li key={exercise.id}>
              <label
                className={cn(
                  'flex min-h-14 items-center gap-3 rounded-tile px-2 py-2',
                  present ? 'opacity-60' : 'active:bg-sub',
                )}
              >
                <input
                  type="checkbox"
                  className="peer sr-only"
                  checked={checked}
                  disabled={present}
                  onChange={() => toggle(exercise.id)}
                />
                <span
                  aria-hidden
                  className={cn(
                    'flex size-7 shrink-0 items-center justify-center rounded-lg border-2 peer-focus-visible:outline-3 peer-focus-visible:outline-ember',
                    checked ? 'border-ember bg-ember text-[#2e211b]' : 'border-line',
                  )}
                >
                  {checked && <Icon icon={Tick02Icon} size={18} strokeWidth={3} />}
                </span>
                <span className="flex min-w-0 flex-col">
                  <span className="truncate font-extrabold">{exercise.name}</span>
                  <span className="truncate text-[13px] font-bold text-muted">
                    {present
                      ? 'Already added'
                      : `${EQUIPMENT_LABEL[exercise.equipment]} · ${MUSCLE_LABEL[exercise.primaryMuscle]}`}
                  </span>
                </span>
              </label>
            </li>
          );
        })}
        {all && visible.length === 0 && (
          <li className="px-2 py-6 text-center text-sm font-bold text-muted">
            No match. New exercises are added under Plan → Exercises.
          </li>
        )}
      </ul>

      <div className="sticky bottom-0 -mx-4 mt-auto bg-surface px-4 pt-2">
        <Button
          size="lg"
          className="w-full"
          disabled={picked.length === 0}
          onClick={() => {
            onAdd(picked);
            onOpenChange(false);
          }}
        >
          {picked.length === 0
            ? 'Pick exercises'
            : `Add ${picked.length} exercise${picked.length > 1 ? 's' : ''}`}
        </Button>
      </div>
    </Sheet>
  );
}
