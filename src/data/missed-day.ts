import { type MissedDayInput, missedDayOutput } from '@shared/ai/features/missed-day.ts';
import { useEffect, useMemo, useRef, useState } from 'react';
import { weekdaysLeft } from '@/domain/kuma';
import { type MissedPick, missedDayLine, missedDayPick } from '@/domain/missed-day';
import { askAi, useAiSettings } from './ai';
import { useStore } from './store-context';
import type { WeekView } from './week';

export type MissedDay = { pick: MissedPick; line: string };

/**
 * The missed-day suggestion for Today: the workout the rules pick and one friendly line.
 * The line is a plain sentence at once; if AI is on it is replaced by the model's wording, which
 * is asked for once per day and pick and kept on the phone. The model only words the line: it
 * must name the picked workout or its sentence is ignored.
 */
export function useMissedDay(week: WeekView | undefined): MissedDay | null {
  const { db } = useStore();
  const ai = useAiSettings();
  const asked = useRef(new Set<string>());
  const [aiLine, setAiLine] = useState<{ key: string; line: string } | null>(null);

  const pick = useMemo(
    () => (week ? missedDayPick(week.plan, week.lastDone, week.today) : null),
    [week],
  );
  const key =
    week && pick
      ? `missed-day:${week.today}:${pick.routineId}:${pick.daysAgo}:${pick.plannedName ?? ''}`
      : null;
  const enabled = ai ? ai.features.missed_day !== false : false;

  useEffect(() => {
    if (!week || !pick || !key || !enabled || asked.current.has(key)) return;
    asked.current.add(key);
    let alive = true;
    void (async () => {
      const cached = (await db.meta.get(key))?.value;
      if (typeof cached === 'string') return alive && setAiLine({ key, line: cached });
      const input: MissedDayInput = {
        routine: pick.name,
        daysAgo: pick.daysAgo,
        plannedToday: pick.plannedName,
        goalLeft: Math.max(0, week.plan.goal - week.plan.trainedDays),
        weekdaysLeft: weekdaysLeft(week.today),
      };
      const result = await askAi('missed_day', input, missedDayOutput);
      if (!result.ok) return;
      const line = result.data.line;
      if (!line.toLowerCase().includes(pick.name.toLowerCase())) return;
      await db.meta.put({ key, value: line });
      if (alive) setAiLine({ key, line });
    })();
    return () => {
      alive = false;
    };
  }, [db, week, pick, key, enabled]);

  if (!pick) return null;
  return { pick, line: aiLine && aiLine.key === key ? aiLine.line : missedDayLine(pick) };
}
