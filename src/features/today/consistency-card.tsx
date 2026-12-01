import { motion } from 'motion/react';
import { useMemo, useState } from 'react';
import { useActivity } from '@/data/days';
import { type ConsistencyCell, consistencyGrid } from '@/domain/consistency';
import { trainingDate } from '@/domain/time';
import { Card } from '@/ui/card';
import { cn } from '@/ui/cn';
import { spring } from '@/ui/motion';
import { DaySheet, dayTitle } from './day-sheet';

const WEEKS = 12;

const ROW_LABELS = ['M', 'T', 'W', 'T', 'F', 'S', 'S'].map((d, i) => ({
  key: `${d}${i}`,
  text: i % 2 === 0 ? d : '',
}));

const LEVEL_CLASS = ['bg-sub', 'bg-ember-soft', 'bg-ember/60', 'bg-ember'] as const;
const LEVEL_TEXT = ['nothing logged', 'a check-in', 'a workout', 'a workout, check-in and food'];

/** The last twelve weeks (all the phone keeps) at a glance; tap a day to see everything logged on it. */
export function ConsistencyCard() {
  const activity = useActivity();
  const today = trainingDate(new Date());
  const grid = useMemo(
    () => (activity ? consistencyGrid(activity, today, WEEKS) : null),
    [activity, today],
  );
  const [open, setOpen] = useState<string | null>(null);
  if (!grid) return null;

  return (
    <Card className="flex flex-col gap-3">
      <div className="flex items-baseline justify-between">
        <h2 className="font-display text-lg font-semibold">Consistency</h2>
        <span className="text-[13px] font-bold text-muted">
          {grid.trainedDays} workout days · {WEEKS} weeks
        </span>
      </div>
      <div className="flex gap-1.5">
        <div aria-hidden className="grid grid-rows-7 gap-1 text-[10px] font-extrabold text-muted">
          {ROW_LABELS.map(({ key, text }) => (
            <span key={key} className="flex h-full items-center">
              {text}
            </span>
          ))}
        </div>
        <div className="grid flex-1 grid-flow-col grid-rows-7 gap-[3px]">
          {grid.weeks.flatMap((week, w) =>
            week.map((cell, d) => (
              <Cell
                key={cell.date}
                cell={cell}
                isToday={cell.date === today}
                delay={(w * 7 + d) * 0.006}
                onOpen={() => setOpen(cell.date)}
              />
            )),
          )}
        </div>
      </div>
      <div
        aria-hidden
        className="flex items-center justify-end gap-1 text-[11px] font-bold text-muted"
      >
        Less
        {LEVEL_CLASS.map((c) => (
          <span key={c} className={cn('size-3 rounded-[4px]', c)} />
        ))}
        More
      </div>
      <DaySheet date={open} onClose={() => setOpen(null)} />
    </Card>
  );
}

function Cell({
  cell,
  isToday,
  delay,
  onOpen,
}: {
  cell: ConsistencyCell;
  isToday: boolean;
  delay: number;
  onOpen: () => void;
}) {
  if (cell.future) {
    return (
      <span aria-hidden className="aspect-square rounded-[5px] border border-dashed border-line" />
    );
  }
  return (
    <motion.button
      type="button"
      onClick={onOpen}
      aria-label={`${dayTitle(cell.date)}: ${LEVEL_TEXT[cell.level]}`}
      initial={{ opacity: 0, scale: 0.6 }}
      animate={{ opacity: 1, scale: 1 }}
      whileTap={{ scale: 0.8 }}
      transition={{ ...spring.snappy, delay }}
      className={cn(
        'aspect-square rounded-[5px] outline-none focus-visible:outline-2 focus-visible:outline-ember',
        LEVEL_CLASS[cell.level],
        isToday && 'ring-2 ring-honey',
      )}
    />
  );
}
