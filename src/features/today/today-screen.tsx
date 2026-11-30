import { useState } from 'react';
import { useSyncStatus } from '@/app/store-provider';
import { ping } from '@/data/functions';
import { trainingDate, weekStart } from '@/domain/time';
import { useSignOut } from '@/features/auth/use-sign-out';
import { Button } from '@/ui/button';
import { Kuma } from '@/ui/kuma';
import { Wordmark } from '@/ui/wordmark';

/** M0 placeholder for Today: proves auth, the domain layer and the Edge Function round trip. */
export function TodayScreen({ email }: { email: string | undefined }) {
  const today = trainingDate(new Date());
  const [pingResult, setPingResult] = useState<string>('Not run yet');
  const sync = useSyncStatus();
  const { signOut, busy } = useSignOut();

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
    <main className="mx-auto flex min-h-dvh max-w-md flex-col gap-4 px-4 py-5">
      <header className="flex items-center justify-between">
        <Wordmark className="text-2xl" />
        <Button
          variant="secondary"
          className="min-h-11 px-4 text-sm"
          onClick={signOut}
          disabled={busy}
        >
          {busy ? 'Signing out…' : 'Sign out'}
        </Button>
      </header>

      <section className="flex flex-col items-center gap-2 rounded-card border border-line bg-surface p-5 shadow-card">
        <Kuma pose="motivated" size={180} priority alt="Kuma in his headband, ready to train" />
        <h1 className="font-display text-2xl font-semibold">Foundations are up</h1>
        <p className="text-center text-muted">Signed in as {email ?? 'unknown'}.</p>
      </section>

      <section className="rounded-card border border-line bg-surface p-5 shadow-card">
        <h2 className="font-display text-lg font-semibold">Diagnostics</h2>
        <dl className="mt-3 grid grid-cols-[auto_1fr] gap-x-4 gap-y-2 text-sm">
          <dt className="text-muted">Training date</dt>
          <dd className="font-extrabold">{today}</dd>
          <dt className="text-muted">Week starts</dt>
          <dd className="font-extrabold">{weekStart(today)}</dd>
          <dt className="text-muted">Sync</dt>
          <dd className="font-extrabold">
            {sync.state === 'error' ? `Error: ${sync.message}` : sync.state} · {sync.pending} queued
          </dd>
          <dt className="text-muted">Edge Function</dt>
          <dd className="font-extrabold" aria-live="polite">
            {pingResult}
          </dd>
        </dl>
        <Button variant="secondary" className="mt-4 w-full" onClick={runPing}>
          Ping `hello` function
        </Button>
      </section>
    </main>
  );
}
