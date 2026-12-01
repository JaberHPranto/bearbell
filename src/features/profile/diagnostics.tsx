import { useState } from 'react';
import { loadDemoHistory, removeDemoHistory, useDemoState } from '@/data/demo';
import { ping } from '@/data/functions';
import { useStore, useSyncStatus } from '@/data/store-context';
import { trainingDate, weekStart } from '@/domain/time';
import { Button } from '@/ui/button';
import { Card } from '@/ui/card';

/** Developer checks: training calendar, sync state and the Edge Function round trip. */
export function Diagnostics() {
  const today = trainingDate(new Date());
  const sync = useSyncStatus();
  const [pingResult, setPingResult] = useState('Not run yet');

  async function runPing() {
    setPingResult('Calling…');
    try {
      const res = await ping('hello from Bearbell');
      setPingResult(`${res.reply} · ${new Date(res.at).toLocaleTimeString()}`);
    } catch (err) {
      setPingResult(err instanceof Error ? `Failed: ${err.message}` : 'Failed');
    }
  }

  return (
    <Card>
      <h2 className="font-display text-lg font-semibold">Diagnostics</h2>
      <dl className="mt-3 grid grid-cols-[auto_1fr] gap-x-4 gap-y-2 text-sm">
        <dt className="text-muted">Training date</dt>
        <dd className="font-extrabold">{today}</dd>
        <dt className="text-muted">Week starts</dt>
        <dd className="font-extrabold">{weekStart(today)}</dd>
        <dt className="text-muted">Sync</dt>
        <dd className="font-extrabold" aria-live="polite">
          {sync.state === 'error' ? `Error: ${sync.message}` : sync.state} · {sync.pending} queued
        </dd>
        <dt className="text-muted">Edge Function</dt>
        <dd className="font-extrabold" aria-live="polite">
          {pingResult}
        </dd>
      </dl>
      <Button variant="secondary" className="mt-4 w-full" onClick={runPing}>
        Ping the hello function
      </Button>
      <DemoHistory />
    </Card>
  );
}

/** Eight weeks of sample workouts and logs for a fresh account, and a way to take them out. */
function DemoHistory() {
  const store = useStore();
  const state = useDemoState();
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState<string | null>(null);
  if (!state || state === 'unavailable') return null;

  async function run() {
    setBusy(true);
    setMessage(state === 'loaded' ? 'Removing…' : 'Writing eight weeks of workouts…');
    try {
      if (state === 'loaded') {
        await removeDemoHistory(store);
        setMessage('Demo history removed.');
      } else {
        const n = await loadDemoHistory(store);
        setMessage(`Added ${n} demo workouts with check-ins, food and weigh-ins.`);
      }
    } catch (err) {
      setMessage(err instanceof Error ? err.message : 'Something went wrong.');
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="mt-4 flex flex-col gap-2 border-t border-line pt-4">
      <p className="text-sm font-bold text-muted">
        {state === 'loaded'
          ? 'Demo history is loaded. Remove it before you start logging for real.'
          : 'No workouts yet. Load eight weeks of sample history to try Progress and History.'}
      </p>
      <Button variant={state === 'loaded' ? 'danger' : 'soft'} disabled={busy} onClick={run}>
        {state === 'loaded' ? 'Remove demo history' : 'Load demo history'}
      </Button>
      {message && (
        <p className="text-sm font-bold" aria-live="polite">
          {message}
        </p>
      )}
    </div>
  );
}
