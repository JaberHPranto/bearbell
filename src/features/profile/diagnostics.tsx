import { useState } from 'react';
import { ping } from '@/data/functions';
import { useSyncStatus } from '@/data/store-context';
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
    </Card>
  );
}
