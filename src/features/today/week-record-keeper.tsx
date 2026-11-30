import { useEffect } from 'react';
import { ensureWeekRecord, usePrograms } from '@/data/programs';
import { useStore } from '@/data/store-context';
import { useTrainingToday } from '@/data/week';

/**
 * Keeps this week's record (which program and goal apply) written, from the first open of a
 * new week or after a program change. Renders nothing.
 */
export function WeekRecordKeeper() {
  const store = useStore();
  const today = useTrainingToday();
  const active = usePrograms()?.active;
  const programId = active?.id;
  const goal = active?.daysPerWeek;

  // biome-ignore lint/correctness/useExhaustiveDependencies: re-run when the day, program or goal changes
  useEffect(() => {
    if (programId) void ensureWeekRecord(store);
  }, [store, today, programId, goal]);

  return null;
}
