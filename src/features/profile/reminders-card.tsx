import {
  type ReminderSettings,
  updateReminderSettings,
  usePush,
  useReminderSettings,
} from '@/data/push';
import { useStore } from '@/data/store-context';
import { Button } from '@/ui/button';
import { Card } from '@/ui/card';
import { inputClass } from '@/ui/field';

/** Push reminders: switch them on for this phone, then pick which ones and when. */
export function RemindersCard() {
  const store = useStore();
  const push = usePush();
  const settings = useReminderSettings();
  if (!settings) return null;
  const save = (changes: Partial<ReminderSettings>) => updateReminderSettings(store, changes);

  return (
    <Card className="flex flex-col gap-3">
      <h2 className="font-display text-lg font-semibold">Reminders</h2>
      {push.support === 'unsupported' && (
        <p className="text-sm font-bold text-muted">
          This browser can't show reminders. Install Bearbell on your phone's home screen and open
          it from there.
        </p>
      )}
      {push.support === 'not-configured' && (
        <p className="text-sm font-bold text-muted">Reminders aren't set up on this server yet.</p>
      )}
      {push.support === 'ready' && !push.subscribed && (
        <>
          <p className="text-sm font-bold text-muted">
            A nudge at your training time, a heads-up when a streak is at risk, and the morning food
            question. Days you already trained stay quiet.
          </p>
          {push.permission === 'denied' ? (
            <p className="text-sm font-bold text-danger">
              Notifications are blocked for Bearbell. Allow them in the browser's site settings,
              then come back.
            </p>
          ) : (
            <Button onClick={push.enable} disabled={push.busy}>
              {push.busy ? 'Turning on…' : 'Turn on reminders'}
            </Button>
          )}
        </>
      )}
      {push.support === 'ready' && push.subscribed && (
        <>
          <label className="flex items-center justify-between gap-3 text-sm font-extrabold">
            Training reminder time
            <input
              type="time"
              className={`${inputClass} w-32`}
              value={settings.reminderTime}
              onChange={(e) => e.target.value && save({ reminderTime: `${e.target.value}:00` })}
            />
          </label>
          <Toggle
            label="Remind me on training days"
            checked={settings.remindTraining}
            onChange={(remindTraining) => save({ remindTraining })}
          />
          <Toggle
            label="Warn me when a streak is at risk"
            checked={settings.remindStreak}
            onChange={(remindStreak) => save({ remindStreak })}
          />
          <Toggle
            label="Ask about yesterday's food in the morning"
            checked={settings.remindFood}
            onChange={(remindFood) => save({ remindFood })}
          />
          <Button variant="secondary" onClick={push.disable} disabled={push.busy}>
            Turn off on this phone
          </Button>
        </>
      )}
      {push.error && (
        <p role="alert" className="text-sm font-bold text-danger">
          {push.error}
        </p>
      )}
    </Card>
  );
}

function Toggle({
  label,
  checked,
  onChange,
}: {
  label: string;
  checked: boolean;
  onChange: (on: boolean) => void;
}) {
  return (
    <label className="flex min-h-11 items-center justify-between gap-3 text-sm font-extrabold">
      {label}
      <input
        type="checkbox"
        className="size-6 shrink-0 accent-[var(--ember)]"
        checked={checked}
        onChange={(e) => onChange(e.target.checked)}
      />
    </label>
  );
}
