import { useState } from 'react';
import { deleteBodyWeight, saveBodyWeight, useBodyWeights } from '@/data/body';
import { useStore } from '@/data/store-context';
import { parseBodyKg, weightTrend } from '@/domain/body';
import { trainingDate } from '@/domain/time';
import { formatKg } from '@/domain/workout';
import { Button } from '@/ui/button';
import { Card } from '@/ui/card';
import { TextField } from '@/ui/field';
import { Sheet } from '@/ui/sheet';
import { LineChart, shortDate } from '../progress/charts';
import { dayLabel } from '../progress/format';

const TREND_DAYS = 90;

export function WeightCard() {
  const store = useStore();
  const rows = useBodyWeights();
  const today = trainingDate(new Date());
  const [open, setOpen] = useState(false);
  if (!rows) return null;

  const trend = weightTrend(rows, today, TREND_DAYS);
  const sign = (n: number) => `${n > 0 ? '+' : ''}${formatKg(n)}`;

  return (
    <Card className="flex flex-col gap-3">
      <div className="flex items-baseline justify-between">
        <h2 className="font-display text-lg font-semibold">Body weight</h2>
        {trend.latest && (
          <span className="font-display text-xl font-bold tabular-nums">
            {formatKg(trend.latest.kg)} kg
          </span>
        )}
      </div>
      {trend.points.length > 1 ? (
        <LineChart
          points={trend.points.map((p) => ({ label: shortDate(p.date), value: p.kg }))}
          unit="kg"
          summary={`Body weight, last ${TREND_DAYS} days: ${trend.points
            .map((p) => `${shortDate(p.date)} ${formatKg(p.kg)} kg`)
            .join(', ')}`}
        />
      ) : (
        <p className="text-sm font-bold text-muted">
          {trend.latest
            ? `Last weighed ${dayLabel(trend.latest.date)}. The line starts with the next weigh-in.`
            : 'No weigh-ins yet. Weekly, same time of day, works well.'}
        </p>
      )}
      {trend.change !== null && trend.weekAverage !== null && (
        <p className="text-[13px] font-bold text-muted">
          {sign(trend.change)} kg over {TREND_DAYS} days · week average{' '}
          {formatKg(trend.weekAverage)} kg
        </p>
      )}
      <Button variant="secondary" onClick={() => setOpen(true)}>
        Log weight
      </Button>
      {rows.length > 0 && (
        <ul className="flex flex-col">
          {rows.slice(0, 4).map((r) => (
            <li key={r.id} className="flex min-h-11 items-center justify-between text-sm font-bold">
              <span className="text-muted">{dayLabel(r.date)}</span>
              <span className="flex items-center gap-1">
                <span className="tabular-nums">{formatKg(r.kg)} kg</span>
                <button
                  type="button"
                  aria-label={`Delete the weigh-in of ${dayLabel(r.date)}`}
                  onClick={() => deleteBodyWeight(store, r)}
                  className="min-h-11 px-2 text-xs font-extrabold text-muted"
                >
                  Delete
                </button>
              </span>
            </li>
          ))}
        </ul>
      )}
      <Sheet
        open={open}
        onOpenChange={setOpen}
        title="Log weight"
        description={`For ${dayLabel(today)}.`}
      >
        {open && (
          <WeightForm today={today} initial={trend.latest?.kg} onDone={() => setOpen(false)} />
        )}
      </Sheet>
    </Card>
  );
}

function WeightForm({
  today,
  initial,
  onDone,
}: {
  today: string;
  initial: number | undefined;
  onDone: () => void;
}) {
  const store = useStore();
  const [text, setText] = useState(initial === undefined ? '' : formatKg(initial));
  const kg = parseBodyKg(text);
  const invalid = kg === undefined || (text.trim() !== '' && kg === null);
  return (
    <>
      <TextField
        label="Weight (kg)"
        inputMode="decimal"
        autoComplete="off"
        value={text}
        onValueChange={setText}
        error={invalid ? 'Enter a weight between 20 and 500 kg.' : null}
        autoFocus
      />
      <Button
        size="lg"
        disabled={kg == null}
        onClick={async () => {
          if (kg == null) return;
          await saveBodyWeight(store, today, kg);
          onDone();
        }}
      >
        Save
      </Button>
    </>
  );
}
