import { useEffect, useRef } from 'react';
import { stopRest } from '@/domain/workout';
import { restOverAlert } from './alerts';
import { useWorkout } from './workout-store';

/** How late a timer may be noticed and still ring (background tabs run timers late). */
const MAX_LATE_MS = 60_000;

/**
 * Rings when the rest timer ends, wherever you are in the app, then clears the timer. A timer
 * that ran out while the app was closed is cleared silently instead of ringing on next open.
 */
export function RestAlarm() {
  const ready = useWorkout((s) => s.status === 'ready');
  const endsAt = useWorkout((s) => s.draft?.restEndsAt ?? null);
  const update = useWorkout((s) => s.update);
  /** The timer as loaded from disk; `undefined` until the draft has loaded. */
  const fromDisk = useRef<string | null | undefined>(undefined);
  if (ready && fromDisk.current === undefined) fromDisk.current = endsAt;

  useEffect(() => {
    if (!endsAt) return;

    const due = Date.parse(endsAt);
    const ring = () => {
      const late = Date.now() - due;
      if (late <= MAX_LATE_MS) restOverAlert();
      update(stopRest);
    };
    if (endsAt === fromDisk.current && Date.now() > due) {
      update(stopRest); // ran out while the app was closed
      return;
    }
    const id = setTimeout(ring, Math.max(0, due - Date.now()));
    return () => clearTimeout(id);
  }, [endsAt, update]);

  return null;
}
