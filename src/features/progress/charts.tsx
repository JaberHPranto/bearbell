import type { FoodRating } from '@shared/vocab.ts';
import { cn } from '@/ui/cn';
import { FOOD_DOT } from '../checkin/food-style';

const W = 320;

/** "2026-11-30" → "30 Nov". */
const short = new Intl.DateTimeFormat('en-GB', { day: 'numeric', month: 'short' });
export const shortDate = (iso: string) => short.format(new Date(`${iso}T00:00:00`));

export type Bar = { label: string; value: number };

/** Bars from zero; the last one (this week) is the strong colour. Read by screen readers via `summary`. */
export function BarChart({ bars, summary }: { bars: Bar[]; summary: string }) {
  const H = 120;
  const top = Math.max(1, ...bars.map((b) => b.value));
  const slot = W / bars.length;
  const barW = Math.min(28, slot - 8);
  return (
    <svg viewBox={`0 0 ${W} ${H + 22}`} role="img" aria-label={summary} className="w-full">
      <line x1="0" x2={W} y1={H} y2={H} stroke="var(--line)" strokeWidth="2" />
      {bars.map((b, i) => {
        const h = b.value === 0 ? 0 : Math.max(4, (b.value / top) * (H - 8));
        const x = i * slot + (slot - barW) / 2;
        const last = i === bars.length - 1;
        return (
          <g key={b.label}>
            {b.value > 0 && (
              <rect
                x={x}
                y={H - h}
                width={barW}
                height={h}
                rx="6"
                fill={last ? 'var(--ember)' : 'var(--ember-soft)'}
              />
            )}
            <text
              x={x + barW / 2}
              y={H + 16}
              textAnchor="middle"
              fontSize="11"
              fontWeight="700"
              fill="var(--muted)"
            >
              {b.label}
            </text>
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

export type HeatCell = { date: string; trained: boolean; future: boolean };

/** A week per column, Monday at the top. */
export function Heatmap({ weeks, summary }: { weeks: HeatCell[][]; summary: string }) {
  return (
    <div role="img" aria-label={summary} className="flex gap-1.5">
      <div
        aria-hidden
        className="grid grid-rows-7 gap-1 pt-0 text-[10px] font-extrabold text-muted"
      >
        {['M', '', 'W', '', 'F', '', 'S'].map((d, i) => (
          <span key={`${d}${i === 0 ? 'm' : i}`} className="flex size-[22px] items-center">
            {d}
          </span>
        ))}
      </div>
      <div className="flex flex-1 justify-between gap-1">
        {weeks.map((week) => (
          <div key={week[0]?.date} className="grid grid-rows-7 gap-1">
            {week.map((cell) => (
              <span
                key={cell.date}
                aria-hidden
                className={cn(
                  'size-[22px] rounded-md',
                  cell.trained
                    ? 'bg-ember'
                    : cell.future
                      ? 'border border-dashed border-line'
                      : 'bg-sub',
                )}
              />
            ))}
          </div>
        ))}
      </div>
    </div>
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
