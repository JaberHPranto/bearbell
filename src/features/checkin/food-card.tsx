import { FOOD_RATINGS } from '@shared/vocab.ts';
import { useState } from 'react';
import { saveFoodLog, toFoodEntries, useFoodLogs, useFoodSettings } from '@/data/daily';
import { useStore } from '@/data/store-context';
import { useTrainingToday } from '@/data/week';
import { defaultRating, foodWeek, pendingFoodDay } from '@/domain/food';
import { WEEKDAY_SHORT } from '@/domain/routines';
import { weekday } from '@/domain/time';
import { Button } from '@/ui/button';
import { Card } from '@/ui/card';
import { cn } from '@/ui/cn';
import { dayLabel } from '../progress/format';
import { FoodSheet } from './food-sheet';
import { FOOD_DOT, FOOD_LABEL } from './food-style';

/** Today's food tile: the morning question about yesterday, and the week's dots. */
export function FoodCard() {
  const store = useStore();
  const today = useTrainingToday();
  const logs = useFoodLogs();
  const settings = useFoodSettings();
  const [editing, setEditing] = useState<string | null>(null);

  if (!logs || !settings) return null;
  const entries = toFoodEntries(logs);
  const week = foodWeek(entries, today, settings.cleanGoal);
  const pending = pendingFoodDay(today, entries);
  const suggested = pending ? defaultRating(pending, settings.weekendFoodDefault) : null;

  return (
    <Card className="flex flex-col gap-3">
      <div className="flex items-baseline justify-between">
        <h2 className="font-display text-lg font-semibold">Food</h2>
        <span className="text-sm font-extrabold tabular-nums">
          {week.cleanDays} of {week.goal} clean
        </span>
      </div>

      {pending && (
        <div className="flex flex-col gap-2">
          <p className="font-bold">
            How did you eat yesterday? <span className="text-muted">({dayLabel(pending)})</span>
          </p>
          <div className="grid grid-cols-2 gap-2">
            {FOOD_RATINGS.map((rating) => (
              <Button
                key={rating}
                variant={rating === suggested ? 'primary' : 'secondary'}
                size="sm"
                onClick={async () => {
                  await saveFoodLog(store, pending, { rating });
                  setEditing(pending);
                }}
              >
                {FOOD_LABEL[rating]}
              </Button>
            ))}
          </div>
        </div>
      )}

      <ol className="grid grid-cols-7 gap-1">
        {week.days.map((day) => {
          const name = WEEKDAY_SHORT[weekday(day.date) - 1];
          return (
            <li key={day.date} className="flex flex-col items-center">
              <button
                type="button"
                disabled={day.future}
                onClick={() => setEditing(day.date)}
                aria-label={`${name}: ${day.rating ? FOOD_LABEL[day.rating] : 'not answered'}${day.future ? ' (coming up)' : ''}`}
                className="flex min-h-11 w-full flex-col items-center justify-center gap-1 rounded-xl active:bg-sub disabled:opacity-50"
              >
                <span className="text-[11px] font-extrabold tracking-wide text-muted uppercase">
                  {name}
                </span>
                <span
                  aria-hidden
                  className={cn(
                    'size-5 rounded-full border-2',
                    FOOD_DOT[day.rating ?? 'none'],
                    day.isToday && 'ring-[3px] ring-honey ring-offset-2 ring-offset-surface',
                  )}
                />
              </button>
            </li>
          );
        })}
      </ol>
      <p className="text-[13px] font-bold text-muted">
        Clean and mostly clean count. A planned treat never counts against you.
      </p>

      <FoodSheet date={editing} onClose={() => setEditing(null)} />
    </Card>
  );
}
