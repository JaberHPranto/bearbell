import { Add01Icon, Cancel01Icon } from '@hugeicons/core-free-icons';
import { useState } from 'react';
import { saveSetup } from '@/data/setups';
import { useStore } from '@/data/store-context';
import { cleanSetup, SETUP_ITEMS_MAX, SETUP_TEXT_MAX } from '@/domain/setups';
import { type DraftExercise, type SetupItem, setSetupToday } from '@/domain/workout';
import { Button } from '@/ui/button';
import { inputClass } from '@/ui/field';
import { Icon } from '@/ui/icon';
import { Sheet } from '@/ui/sheet';
import { useWorkout } from './workout-store';

type Props = {
  exercise: DraftExercise;
  name: string;
  current: SetupItem[];
  open: boolean;
  onOpenChange: (open: boolean) => void;
};

const SUGGESTIONS = ['Seat', 'Back pad', 'Pin', 'Angle', 'Grip'];

/** Edit the machine setup: keep it for next time, or change it just for this workout. */
export function SetupSheet({ exercise, name, current, open, onOpenChange }: Props) {
  return (
    <Sheet
      open={open}
      onOpenChange={onOpenChange}
      title={`${name} setup`}
      description="Seat height, pad position, pin: whatever you'd otherwise forget."
    >
      {/* Mounted only while open, so the form starts from the current setup each time. */}
      <SetupForm exercise={exercise} current={current} onDone={() => onOpenChange(false)} />
    </Sheet>
  );
}

function SetupForm({
  exercise,
  current,
  onDone,
}: {
  exercise: DraftExercise;
  current: SetupItem[];
  onDone: () => void;
}) {
  const store = useStore();
  const update = useWorkout((s) => s.update);
  const [rows, setRows] = useState<SetupItem[]>(() =>
    current.length ? current : [{ label: '', value: '' }],
  );

  const patch = (i: number, next: Partial<SetupItem>) =>
    setRows((rs) => rs.map((r, at) => (at === i ? { ...r, ...next } : r)));

  async function saveForNext() {
    await saveSetup(store, exercise.exerciseId, rows);
    update((d) => setSetupToday(d, exercise.id, null));
    onDone();
  }

  function justToday() {
    update((d) => setSetupToday(d, exercise.id, cleanSetup(rows)));
    onDone();
  }

  return (
    <>
      <ul className="flex flex-col gap-2">
        {rows.map((row, i) => (
          // Rows have no identity beyond their position while editing.
          // biome-ignore lint/suspicious/noArrayIndexKey: editable list without ids
          <li key={i} className="flex items-center gap-2">
            <input
              aria-label={`Setting ${i + 1} name`}
              className={inputClass}
              value={row.label}
              maxLength={SETUP_TEXT_MAX}
              placeholder={SUGGESTIONS[i] ?? 'Setting'}
              onChange={(e) => patch(i, { label: e.target.value })}
            />
            <input
              aria-label={`Setting ${i + 1} value`}
              className={`${inputClass} max-w-28`}
              value={row.value}
              maxLength={SETUP_TEXT_MAX}
              placeholder="Value"
              onChange={(e) => patch(i, { value: e.target.value })}
            />
            <button
              type="button"
              aria-label={`Remove setting ${i + 1}`}
              onClick={() => setRows((rs) => rs.filter((_, at) => at !== i))}
              className="flex size-11 shrink-0 items-center justify-center rounded-xl text-muted active:bg-sub"
            >
              <Icon icon={Cancel01Icon} size={18} />
            </button>
          </li>
        ))}
      </ul>
      {rows.length < SETUP_ITEMS_MAX && (
        <Button
          variant="ghost"
          size="sm"
          onClick={() => setRows((rs) => [...rs, { label: '', value: '' }])}
        >
          <Icon icon={Add01Icon} size={18} strokeWidth={2.4} />
          Add a setting
        </Button>
      )}
      <div className="flex flex-col gap-2">
        <Button size="lg" onClick={saveForNext}>
          Save for next time
        </Button>
        <Button variant="secondary" onClick={justToday}>
          Just today
        </Button>
      </div>
    </>
  );
}
