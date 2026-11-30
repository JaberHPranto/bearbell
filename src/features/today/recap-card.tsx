import { useWeeklyRecap } from '@/data/recap';
import { useTrainingToday } from '@/data/week';
import { recapWeek } from '@/domain/recap';
import { Button } from '@/ui/button';
import { Card } from '@/ui/card';

const dayLabel = new Intl.DateTimeFormat('en-GB', { day: 'numeric', month: 'short' });

/** The weekly recap: written once on Saturday, kept, and shown through Monday. */
export function RecapCard() {
  const today = useTrainingToday();
  const week = recapWeek(today);
  const view = useWeeklyRecap(week, today);
  if (view.state === 'hidden') return null;

  if (view.state === 'writing')
    return (
      <Card className="p-3">
        <p role="status" className="px-1 text-sm font-extrabold text-muted">
          Kuma is writing up your week…
        </p>
      </Card>
    );

  if (view.state === 'failed')
    return (
      <Card className="flex flex-col gap-2 p-3">
        <p role="alert" className="px-1 text-sm font-bold text-muted">
          Couldn't write your weekly recap. {view.message}
        </p>
        <Button variant="secondary" size="sm" onClick={view.retry}>
          Try again
        </Button>
      </Card>
    );

  const { recap } = view;
  return (
    <Card className="flex flex-col gap-2">
      <span className="text-xs font-extrabold tracking-wide text-muted uppercase">
        Your week · from {dayLabel.format(new Date(`${recap.weekStart}T00:00:00`))}
      </span>
      <h2 className="font-display text-xl font-semibold">{recap.headline}</h2>
      <ul className="flex list-disc flex-col gap-1.5 pl-5 text-sm font-bold">
        {recap.highlights.map((line) => (
          <li key={line}>{line}</li>
        ))}
      </ul>
      <p className="rounded-tile bg-sub px-3 py-2 text-sm font-bold">
        <span className="font-extrabold">Next week:</span> {recap.tip}
      </p>
    </Card>
  );
}
