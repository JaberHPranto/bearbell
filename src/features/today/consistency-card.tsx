import { ArrowLeft01Icon, ArrowRight01Icon } from '@hugeicons/core-free-icons';
import { AnimatePresence, motion } from 'motion/react';
import { type ReactNode, useMemo, useState } from 'react';
import { useActivity } from '@/data/days';
import {
  addMonths,
  type DayCell,
  type Month,
  type MonthView,
  monthOf,
  monthView,
  yearView,
} from '@/domain/consistency';
import { trainingDate } from '@/domain/time';
import { Card } from '@/ui/card';
import { cn } from '@/ui/cn';
import { Icon } from '@/ui/icon';
import { spring } from '@/ui/motion';
import { DaySheet, dayTitle } from './day-sheet';

const LEVEL_CLASS = [
  'bg-sub text-muted',
  'bg-ember-soft text-ember-ink',
  'bg-ember/55 text-[#2e211b]',
  'bg-ember text-[#2e211b]',
] as const;
const LEVEL_DOT = ['bg-sub', 'bg-ember-soft', 'bg-ember/55', 'bg-ember'] as const;
const LEVEL_TEXT = ['nothing logged', 'a check-in', 'a workout', 'a workout, check-in and food'];
const WEEKDAYS = ['M', 'T', 'W', 'T', 'F', 'S', 'S'].map((d, i) => ({ key: `${d}${i}`, d }));

const monthName = new Intl.DateTimeFormat('en-GB', { month: 'long', year: 'numeric' });
const shortMonth = new Intl.DateTimeFormat('en-GB', { month: 'short' });
const asDate = (month: Month) => new Date(`${month}-01T00:00:00`);

type Mode = 'month' | 'year';

const count = (n: number, word: string) => `${n} ${word}${n === 1 ? '' : 's'}`;

/** A month (or the whole year) of training at a glance; tap a day to see what was logged. */
export function ConsistencyCard() {
  const activity = useActivity();
  const today = trainingDate(new Date());
  const thisMonth = monthOf(today);
  const thisYear = Number(today.slice(0, 4));
  const [mode, setMode] = useState<Mode>('month');
  const [month, setMonth] = useState<Month>(thisMonth);
  const [year, setYear] = useState(thisYear);
  const [direction, setDirection] = useState(0);
  const [open, setOpen] = useState<string | null>(null);

  const view = useMemo(
    () => (activity ? monthView(activity, month, today) : null),
    [activity, month, today],
  );
  const months = useMemo(
    () => (activity ? yearView(activity, year, today) : null),
    [activity, year, today],
  );
  if (!view || !months) return null;

  const step = (by: number) => {
    setDirection(by);
    if (mode === 'month') setMonth((m) => addMonths(m, by));
    else setYear((y) => y + by);
  };
  const atEnd = mode === 'month' ? month >= thisMonth : year >= thisYear;
  const title = mode === 'month' ? monthName.format(asDate(month)) : String(year);
  const yearTrained = months.reduce((n, m) => n + m.trainedDays, 0);

  return (
    <Card className="flex flex-col gap-3 overflow-hidden">
      <div className="flex items-center justify-between gap-2">
        <h2 className="font-display text-lg font-semibold">Consistency</h2>
        <ModeSwitch
          mode={mode}
          onChange={(next) => {
            setDirection(0);
            if (next === 'year') setYear(Number(month.slice(0, 4)));
            setMode(next);
          }}
        />
      </div>

      <div className="flex items-center justify-between">
        <NavButton label={`Previous ${mode}`} onClick={() => step(-1)}>
          <Icon icon={ArrowLeft01Icon} size={20} />
        </NavButton>
        <div className="text-center">
          <p className="font-display text-[17px] font-semibold">{title}</p>
          <p className="text-xs font-bold text-muted">
            {mode === 'month'
              ? `${count(view.trainedDays, 'workout day')} · ${count(view.activeDays, 'day')} logged`
              : count(yearTrained, 'workout day')}
          </p>
        </div>
        <NavButton label={`Next ${mode}`} disabled={atEnd} onClick={() => step(1)}>
          <Icon icon={ArrowRight01Icon} size={20} />
        </NavButton>
      </div>

      <AnimatePresence mode="popLayout" initial={false} custom={direction}>
        <motion.div
          key={mode === 'month' ? `m${month}` : `y${year}`}
          custom={direction}
          variants={{
            enter: (d: number) => ({ opacity: 0, x: d * 40 }),
            center: { opacity: 1, x: 0 },
            exit: (d: number) => ({ opacity: 0, x: d * -40 }),
          }}
          initial="enter"
          animate="center"
          exit="exit"
          transition={spring.soft}
        >
          {mode === 'month' ? (
            <MonthGrid view={view} today={today} onOpen={setOpen} />
          ) : (
            <YearGrid
              months={months}
              onPick={(m) => {
                setDirection(0);
                setMonth(m);
                setMode('month');
              }}
            />
          )}
        </motion.div>
      </AnimatePresence>

      <div
        aria-hidden
        className="flex items-center justify-end gap-1 text-[11px] font-bold text-muted"
      >
        Less
        {LEVEL_DOT.map((c) => (
          <span key={c} className={cn('size-3 rounded-[4px]', c)} />
        ))}
        More
      </div>
      <DaySheet date={open} onClose={() => setOpen(null)} />
    </Card>
  );
}

function ModeSwitch({ mode, onChange }: { mode: Mode; onChange: (mode: Mode) => void }) {
  return (
    <fieldset className="flex rounded-full border-0 bg-sub p-0.5">
      <legend className="sr-only">Show</legend>
      {(['month', 'year'] as const).map((m) => (
        <button
          key={m}
          type="button"
          aria-pressed={mode === m}
          onClick={() => onChange(m)}
          className={cn(
            'relative min-h-9 rounded-full px-3.5 text-[13px] font-extrabold capitalize',
            mode === m ? 'text-ink' : 'text-muted',
          )}
        >
          {mode === m && (
            <motion.span
              layoutId="consistency-mode"
              transition={spring.snappy}
              aria-hidden
              className="absolute inset-0 rounded-full bg-surface shadow-sm"
            />
          )}
          <span className="relative">{m}</span>
        </button>
      ))}
    </fieldset>
  );
}

function NavButton({
  label,
  disabled,
  onClick,
  children,
}: {
  label: string;
  disabled?: boolean;
  onClick: () => void;
  children: ReactNode;
}) {
  return (
    <motion.button
      type="button"
      aria-label={label}
      disabled={disabled}
      onClick={onClick}
      whileTap={{ scale: 0.85 }}
      className="flex size-11 items-center justify-center rounded-xl text-ink active:bg-sub disabled:opacity-30"
    >
      {children}
    </motion.button>
  );
}

function MonthGrid({
  view,
  today,
  onOpen,
}: {
  view: MonthView;
  today: string;
  onOpen: (date: string) => void;
}) {
  return (
    <div className="grid grid-cols-7 gap-1.5">
      {WEEKDAYS.map(({ key, d }) => (
        <span key={key} aria-hidden className="text-center text-[11px] font-extrabold text-muted">
          {d}
        </span>
      ))}
      {view.weeks.flat().map((cell, i) =>
        cell ? (
          <DayButton key={cell.date} cell={cell} isToday={cell.date === today} onOpen={onOpen} />
        ) : (
          // biome-ignore lint/suspicious/noArrayIndexKey: padding cells have no identity
          <span key={`pad${i}`} aria-hidden />
        ),
      )}
    </div>
  );
}

function DayButton({
  cell,
  isToday,
  onOpen,
}: {
  cell: DayCell;
  isToday: boolean;
  onOpen: (date: string) => void;
}) {
  if (cell.future) {
    return (
      <span
        aria-hidden
        className="flex aspect-square items-center justify-center text-[13px] font-bold text-muted/50"
      >
        {cell.day}
      </span>
    );
  }
  return (
    <motion.button
      type="button"
      onClick={() => onOpen(cell.date)}
      aria-label={`${dayTitle(cell.date)}: ${LEVEL_TEXT[cell.level]}`}
      whileTap={{ scale: 0.85 }}
      transition={spring.snappy}
      className={cn(
        'flex aspect-square min-h-10 items-center justify-center rounded-xl text-[13px] font-extrabold tabular-nums outline-none focus-visible:outline-2 focus-visible:outline-ember',
        LEVEL_CLASS[cell.level],
        isToday && 'ring-2 ring-honey',
      )}
    >
      {cell.day}
    </motion.button>
  );
}

function YearGrid({ months, onPick }: { months: MonthView[]; onPick: (month: Month) => void }) {
  return (
    <div className="grid grid-cols-3 gap-2.5">
      {months.map((m) => (
        <motion.button
          key={m.month}
          type="button"
          onClick={() => onPick(m.month)}
          aria-label={`${monthName.format(asDate(m.month))}: ${m.trainedDays} workout days`}
          whileTap={{ scale: 0.95 }}
          className="flex flex-col gap-1.5 rounded-tile bg-sub/50 p-2 text-left"
        >
          <span className="flex items-baseline justify-between text-xs font-extrabold">
            {shortMonth.format(asDate(m.month))}
            <span className="text-[11px] font-bold text-muted">{m.trainedDays || ''}</span>
          </span>
          <span aria-hidden className="grid grid-cols-7 gap-[2px]">
            {m.weeks.flat().map((cell, i) => (
              <span
                // biome-ignore lint/suspicious/noArrayIndexKey: fixed positions in a mini calendar
                key={i}
                className={cn(
                  'aspect-square rounded-[2px]',
                  !cell ? 'bg-transparent' : cell.future ? 'bg-sub/40' : LEVEL_DOT[cell.level],
                )}
              />
            ))}
          </span>
        </motion.button>
      ))}
    </div>
  );
}
