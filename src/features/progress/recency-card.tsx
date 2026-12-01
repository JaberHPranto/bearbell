import { useWeek } from '@/data/week';
import { Card } from '@/ui/card';
import { cn } from '@/ui/cn';

const GROUP_NAME = {
  chest: 'Chest',
  back: 'Back',
  shoulders: 'Shoulders',
  arms: 'Arms',
  legs: 'Legs',
  core: 'Core',
} as const;

/** Days since each muscle group was last trained; the stalest one (5+ days) is highlighted. */
export function RecencyCard() {
  const week = useWeek();
  if (!week) return null;
  const { recency } = week;
  if (recency.every((r) => r.daysAgo === null)) return null;
  const stalest = Math.max(...recency.map((r) => r.daysAgo ?? -1));
  return (
    <Card className="flex flex-col gap-2">
      <h2 className="font-display text-lg font-semibold">Last trained</h2>
      <ul className="grid grid-cols-3 gap-2">
        {recency.map(({ group, daysAgo }) => {
          const text =
            daysAgo === null
              ? 'not yet'
              : daysAgo === 0
                ? 'today'
                : `${daysAgo} day${daysAgo === 1 ? '' : 's'} ago`;
          const stale = daysAgo !== null && daysAgo === stalest && daysAgo >= 5;
          return (
            <li
              key={group}
              className={cn(
                'flex flex-col rounded-tile bg-sub px-2.5 py-2',
                stale && 'bg-ember-soft',
              )}
            >
              <span className="text-[13px] font-extrabold">{GROUP_NAME[group]}</span>
              <span className={cn('text-xs font-bold text-muted', stale && 'text-ember-ink')}>
                {text}
              </span>
            </li>
          );
        })}
      </ul>
    </Card>
  );
}
