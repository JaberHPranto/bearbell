import type { FoodRating } from '@shared/vocab.ts';
import { cn } from '@/ui/cn';
import { FOOD_DOT } from '../checkin/food-style';

const W = 320;

/** "2026-11-30" → "30 Nov". */
const short = new Intl.DateTimeFormat('en-GB', { day: 'numeric', month: 'short' });
export const shortDate = (iso: string) => short.format(new Date(`${iso}T00:00:00`));

export type Bar = {
  label: string;
  value: number;
  /** Unique key when labels repeat or are left blank. Defaults to the label. */
  key?: string;
  /** Text above the bar, e.g. "11.8k". */
  valueLabel?: string;
  /** Full ember; otherwise a lighter ember that still reads on the card. */
  strong?: boolean;
  /** A honey dot under the axis: today. */
  marker?: boolean;
};

/**
 * Bars from zero, one per slot. Labels may be blank to keep a crowded axis readable. Read by
 * screen readers via `summary`.
 */
export function BarChart({ bars, summary }: { bars: Bar[]; summary: string }) {
  const H = 120;
  const labelRoom = bars.some((b) => b.valueLabel) ? 18 : 0;
  const markerRoom = bars.some((b) => b.marker) ? 8 : 0;
  const top = Math.max(1, ...bars.map((b) => b.value));
  const slot = W / bars.length;
  const barW = Math.min(28, slot * 0.64);
  return (
    <svg
      viewBox={`0 ${-labelRoom} ${W} ${H + 22 + labelRoom + markerRoom}`}
      role="img"
      aria-label={summary}
      className="w-full"
    >
      <line x1="0" x2={W} y1={H} y2={H} stroke="var(--line)" strokeWidth="2" />
      {bars.map((b, i) => {
        const h = b.value === 0 ? 0 : Math.max(4, (b.value / top) * (H - 8));
        const x = i * slot + (slot - barW) / 2;
        const cx = x + barW / 2;
        return (
          <g key={b.key ?? b.label}>
            {b.value > 0 && (
              <rect
                x={x}
                y={H - h}
                width={barW}
                height={h}
                rx={Math.min(6, barW / 2)}
                fill={
                  b.strong
                    ? 'var(--ember)'
                    : 'color-mix(in oklab, var(--ember) 38%, var(--surface))'
                }
              />
            )}
            {b.value > 0 && b.valueLabel && (
              <text
                x={cx}
                y={H - h - 6}
                textAnchor="middle"
                fontSize="10.5"
                fontWeight="800"
                fill={b.strong ? 'var(--ink)' : 'var(--muted)'}
              >
                {b.valueLabel}
              </text>
            )}
            {b.label && (
              <text
                x={cx}
                y={H + 16}
                textAnchor="middle"
                fontSize="11"
                fontWeight="700"
                fill="var(--muted)"
              >
                {b.label}
              </text>
            )}
            {b.marker && <circle cx={cx} cy={H + 25} r="3" fill="var(--honey)" />}
          </g>
        );
      })}
    </svg>
  );
}

export type Point = { label: string; value: number; pr?: boolean };

/** One line over time; honey dots are the days a record was set. */
export function LineChart({
  points,
  unit,
  summary,
}: {
  points: Point[];
  unit: string;
  summary: string;
}) {
  const H = 130;
  const padX = 34;
  const values = points.map((p) => p.value);
  const lo = Math.min(...values);
  const hi = Math.max(...values);
  const span = hi - lo || 1;
  const x = (i: number) =>
    padX + (points.length === 1 ? (W - padX * 2) / 2 : (i * (W - padX * 2)) / (points.length - 1));
  const y = (v: number) => 14 + (1 - (v - lo) / span) * (H - 34);
  const path = points
    .map((p, i) => `${i === 0 ? 'M' : 'L'}${x(i).toFixed(1)} ${y(p.value).toFixed(1)}`)
    .join(' ');
  const first = points[0];
  const last = points.at(-1);

  return (
    <svg viewBox={`0 0 ${W} ${H + 16}`} role="img" aria-label={summary} className="w-full">
      {[hi, lo].map((v, i) => (
        <g key={i === 0 ? 'hi' : 'lo'}>
          <line
            x1={padX - 6}
            x2={W}
            y1={y(v)}
            y2={y(v)}
            stroke="var(--line)"
            strokeWidth="1.5"
            strokeDasharray="4 4"
          />
          <text
            x={padX - 10}
            y={y(v) + 4}
            textAnchor="end"
            fontSize="11"
            fontWeight="700"
            fill="var(--muted)"
          >
            {Math.round(v)}
          </text>
        </g>
      ))}
      <path
        d={path}
        fill="none"
        stroke="var(--ember)"
        strokeWidth="3"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      {points.map((p, i) => (
        <circle
          key={p.label}
          cx={x(i)}
          cy={y(p.value)}
          r={p.pr ? 6 : 4}
          fill={p.pr ? 'var(--honey)' : 'var(--surface)'}
          stroke={p.pr ? 'var(--ink)' : 'var(--ember)'}
          strokeWidth={p.pr ? 1.5 : 2.5}
        />
      ))}
      {first && (
        <text x={padX} y={H + 12} fontSize="11" fontWeight="700" fill="var(--muted)">
          {first.label}
        </text>
      )}
      {last && points.length > 1 && (
        <text x={W} y={H + 12} textAnchor="end" fontSize="11" fontWeight="700" fill="var(--muted)">
          {last.label}
        </text>
      )}
      <title>{unit}</title>
    </svg>
  );
}

export type FoodCell = { date: string; rating: FoodRating | null; future: boolean };

/** Food calendar: a week per column, Monday at the top. Colours follow the Today food dots. */
export function FoodCalendar({ weeks, summary }: { weeks: FoodCell[][]; summary: string }) {
  return (
    <div role="img" aria-label={summary} className="flex justify-between gap-1">
      {weeks.map((week) => (
        <div key={week[0]?.date} className="grid grid-rows-7 gap-1">
          {week.map((cell) => (
            <span
              key={cell.date}
              aria-hidden
              className={cn(
                'size-[22px] rounded-md border-2',
                cell.future
                  ? 'border-dashed border-line/60 bg-transparent opacity-50'
                  : FOOD_DOT[cell.rating ?? 'none'],
                !cell.future && !cell.rating && 'border-transparent bg-sub',
              )}
            />
          ))}
        </div>
      ))}
    </div>
  );
}
