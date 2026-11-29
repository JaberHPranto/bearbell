import { Kuma } from './kuma';
import { Wordmark } from './wordmark';

export function Splash() {
  return (
    <main className="flex min-h-dvh flex-col items-center justify-center gap-4 bg-bg" aria-busy>
      <Kuma pose="waving" size={220} priority />
      <Wordmark className="text-5xl" />
      <p className="text-muted font-extrabold">Lift. Log. Level up.</p>
    </main>
  );
}
