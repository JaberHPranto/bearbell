import { useState } from 'react';
import {
  type PushTestResult,
  type ReminderSettings,
  sendPushTest,
  updateReminderSettings,
  usePush,
  useReminderSettings,
} from '@/data/push';
import { useStore } from '@/data/store-context';
import { Button } from '@/ui/button';
import { Card } from '@/ui/card';
import { inputClass } from '@/ui/field';
import { Toggle } from '@/ui/toggle';

/** Push reminders: switch them on for this phone, then pick which ones and when. */
export function RemindersCard() {
  const store = useStore();
  const push = usePush();
  const settings = useReminderSettings();
  const [test, setTest] = useState<PushTestResult | 'sending' | null>(null);
  if (!settings) return null;
  const runTest = async () => {
    setTest('sending');
    try {
      setTest(await sendPushTest());
    } catch {
      setTest({ ok: false, message: 'Couldn’t reach the server. Check your connection.' });
    }
  };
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
          <div className="grid grid-cols-2 gap-2">
            <Button variant="secondary" onClick={runTest} disabled={test === 'sending'}>
              {test === 'sending' ? 'Sending…' : 'Send a test'}
            </Button>
            <Button variant="secondary" onClick={push.disable} disabled={push.busy}>
              Turn off here
            </Button>
          </div>
          {test && test !== 'sending' && (
            <p
              role="status"
              className={`text-sm font-bold ${test.ok ? 'text-ember-ink' : 'text-danger'}`}
            >
              {test.message}
            </p>
          )}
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
