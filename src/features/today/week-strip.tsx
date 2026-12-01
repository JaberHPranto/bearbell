import { Home01Icon, Tick02Icon } from '@hugeicons/core-free-icons';
import { WEEKDAY_SHORT } from '@/domain/routines';
import type { DayState, WeekDay } from '@/domain/week';
import { cn } from '@/ui/cn';
import { Icon } from '@/ui/icon';

const STATE_TEXT: Record<DayState, string> = {
  done: 'trained',
  moved: 'planned workout done on another day',
  missed: 'missed',
  skipped: 'skipped',
  today: 'today',
  upcoming: 'coming up',
  rest: 'rest',
};

const dot = 'flex size-9 items-center justify-center rounded-full border-2';

/** Mon–Sun at a glance. Honey is only the marker for today. */
export function WeekStrip({ days }: { days: WeekDay[] }) {
  return (
    <ol className="grid grid-cols-7 gap-1">
      {days.map((day) => {
        const name = WEEKDAY_SHORT[day.weekday - 1] ?? '';
        const label = `${name}${day.plan ? `, ${day.plan.routine.name}` : ''}: ${STATE_TEXT[day.state]}${
          day.isToday && day.state !== 'today' ? ' (today)' : ''
        }`;
        return (
          <li key={day.date} aria-label={label} className="flex flex-col items-center gap-1">
            <span
              className={cn(
                'text-[11px] font-extrabold tracking-wide uppercase',
                day.isToday ? 'text-ink' : 'text-muted',
              )}
            >
              {name}
            </span>
            <span
              aria-hidden
              className={cn(
                dot,
                day.state === 'done' && 'border-ember bg-ember text-[#2e211b]',
                day.state === 'moved' && 'border-ember-soft bg-ember-soft text-ember-ink',
                day.state === 'missed' && 'border-line border-dashed text-muted',
                day.state === 'skipped' && 'border-line bg-sub text-muted',
                day.state === 'upcoming' && 'border-line text-transparent',
                day.state === 'rest' && 'border-transparent bg-sub text-muted',
                day.state === 'today' && 'border-line',
                day.isToday && 'ring-[3px] ring-honey ring-offset-2 ring-offset-surface',
              )}
            >
              {(day.state === 'done' || day.state === 'moved') && (
                <Icon icon={Tick02Icon} size={18} strokeWidth={3} />
              )}
              {day.state === 'rest' && <Icon icon={Home01Icon} size={16} />}
              {day.state === 'skipped' && <span className="text-xs font-extrabold">–</span>}
            </span>
          </li>
        );
      })}
    </ol>
  );
}
