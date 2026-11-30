import { MEASUREMENT_KINDS, type MeasurementKind } from '@shared/vocab.ts';
import { useState } from 'react';
import { saveMeasurements, useMeasurements } from '@/data/body';
import { useStore } from '@/data/store-context';
import { latestMeasurements, parseCm } from '@/domain/body';
import { trainingDate } from '@/domain/time';
import { formatKg } from '@/domain/workout';
import { Button } from '@/ui/button';
import { Card } from '@/ui/card';
import { inputClass } from '@/ui/field';
import { Sheet } from '@/ui/sheet';
import { dayLabel } from '../progress/format';

const LABEL: Record<MeasurementKind, string> = {
  chest: 'Chest',
  waist: 'Waist',
  hips: 'Hips',
  shoulders: 'Shoulders',
  neck: 'Neck',
  biceps: 'Biceps',
  forearm: 'Forearm',
  thigh: 'Thigh',
  calf: 'Calf',
};

export function MeasurementsCard() {
  const rows = useMeasurements();
  const [open, setOpen] = useState(false);
  if (!rows) return null;
  const latest = latestMeasurements(rows).sort(
    (a, b) => MEASUREMENT_KINDS.indexOf(a.kind) - MEASUREMENT_KINDS.indexOf(b.kind),
  );
  const today = trainingDate(new Date());

  return (
    <Card className="flex flex-col gap-3">
      <h2 className="font-display text-lg font-semibold">Measurements</h2>
      {latest.length === 0 ? (
        <p className="text-sm font-bold text-muted">
          Tape measurements, in cm. Once a month is plenty.
        </p>
      ) : (
        <ul className="grid grid-cols-2 gap-2">
          {latest.map((m) => (
            <li key={m.kind} className="flex flex-col rounded-tile bg-sub px-3 py-2">
              <span className="text-xs font-extrabold tracking-wide text-muted uppercase">
                {LABEL[m.kind]}
              </span>
              <span className="font-display text-lg font-bold tabular-nums">
                {formatKg(m.cm)} cm
                {m.delta !== null && m.delta !== 0 && (
                  <span className="ml-1.5 text-xs font-extrabold text-muted">
                    {m.delta > 0 ? '+' : ''}
                    {formatKg(m.delta)}
                  </span>
                )}
              </span>
              <span className="text-[11px] font-bold text-muted">{dayLabel(m.date)}</span>
            </li>
          ))}
        </ul>
      )}
      <Button variant="secondary" onClick={() => setOpen(true)}>
        Add measurements
      </Button>
      <Sheet
        open={open}
        onOpenChange={setOpen}
        title="Measurements"
        description={`For ${dayLabel(today)}. Fill in what you measured; leave the rest blank.`}
      >
        {open && (
          <MeasurementForm
            today={today}
            current={Object.fromEntries(latest.map((m) => [m.kind, formatKg(m.cm)]))}
            onDone={() => setOpen(false)}
          />
        )}
      </Sheet>
    </Card>
  );
}

function MeasurementForm({
  today,
  current,
  onDone,
}: {
  today: string;
  current: Partial<Record<MeasurementKind, string>>;
  onDone: () => void;
}) {
  const store = useStore();
  const [text, setText] = useState<Partial<Record<MeasurementKind, string>>>({});
  const parsed = MEASUREMENT_KINDS.map((k) => [k, parseCm(text[k] ?? '')] as const);
  const bad = parsed.some(([, v]) => v === undefined);
  const values = Object.fromEntries(parsed.filter(([, v]) => typeof v === 'number')) as Partial<
    Record<MeasurementKind, number>
  >;

  return (
    <>
      <div className="grid grid-cols-2 gap-3">
        {MEASUREMENT_KINDS.map((kind) => (
          <label key={kind} className="flex flex-col gap-1.5">
            <span className="text-xs font-extrabold tracking-wide text-muted uppercase">
              {LABEL[kind]}
            </span>
            <input
              inputMode="decimal"
              autoComplete="off"
              className={inputClass}
              aria-invalid={parseCm(text[kind] ?? '') === undefined || undefined}
              placeholder={current[kind] ?? 'cm'}
              value={text[kind] ?? ''}
              onChange={(e) => setText((t) => ({ ...t, [kind]: e.target.value }))}
            />
          </label>
        ))}
      </div>
      {bad && <p className="text-sm font-bold text-danger">Each value should be 5–300 cm.</p>}
      <Button
        size="lg"
        disabled={bad || Object.keys(values).length === 0}
        onClick={async () => {
          await saveMeasurements(store, today, values);
          onDone();
        }}
      >
        Save
      </Button>
    </>
  );
}
