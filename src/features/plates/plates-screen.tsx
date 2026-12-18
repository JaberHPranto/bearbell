import { ArrowLeft01Icon, MinusSignIcon, PlusSignIcon } from '@hugeicons/core-free-icons';
import { Link } from '@tanstack/react-router';
import { type CSSProperties, useEffect, useId, useState } from 'react';
import { setBarKg, usePlateSetup } from '@/data/plates';
import { useStore } from '@/data/store-context';
import {
  barSummary,
  plateSum,
  type SideStatus,
  sideStatus,
  sideTargetKg,
  stacked,
} from '@/domain/plates';
import { formatKg, parseWeight } from '@/domain/workout';
import { Button } from '@/ui/button';
import { Card } from '@/ui/card';
import { cn } from '@/ui/cn';
import { Icon } from '@/ui/icon';

const BAR_PRESETS = [0, 10, 15, 20];
const STEP_KG = 2.5;

/**
 * Each plate's colour and size: heavier is darker and wider, like the iron in the rack. The rim
 * is an inset ring in the label colour, so every plate reads as a disc in both themes.
 */
const DISC: Record<number, { size: number; className: string }> = {
  25: { size: 44, className: 'bg-ember-ink text-white' },
  20: { size: 42, className: 'bg-ink text-bg' },
  15: { size: 40, className: 'bg-ember text-[#2e211b]' },
  10: { size: 37, className: 'bg-muted text-surface' },
  5: { size: 34, className: 'bg-ember-soft text-ember-ink' },
  2.5: { size: 31, className: 'bg-surface text-ember-ink border-[1.5px] border-ember-ink' },
  1.25: { size: 28, className: 'bg-surface text-muted border-[1.5px] border-line' },
};
const discOf = (kg: number) =>
  DISC[kg] ?? { size: 32, className: 'bg-surface text-ink border-[1.5px] border-line' };

type Side = 'left' | 'right';

/**
 * Today › Plates, for loading by hand: set a goal, tap the plates you actually put on each side,
 * and see each side against its half of the goal. 80 kg can be 20 + 20 on the left and
 * 25 + 10 + 5 on the right.
 */
export function PlatesScreen() {
  const store = useStore();
  const setup = usePlateSetup();
  const goalId = useId();
  const barId = useId();
  const [goalKg, setGoalKg] = useState(80);
  const [barKg, setBar] = useState<number | null>(null);
  const [plates, setPlates] = useState<Record<Side, number[]>>({ left: [], right: [] });

  useEffect(() => {
    if (setup) setBar((b) => b ?? setup.barKg);
  }, [setup]);
  if (!setup || barKg === null) return null;

  const target = sideTargetKg(goalKg, barKg);
  const summary = barSummary(plates.left, plates.right, barKg, goalKg);
  const chooseBar = (kg: number) => {
    setBar(kg);
    void setBarKg(store, kg);
  };
  const add = (side: Side, kg: number) =>
    setPlates((p) => ({ ...p, [side]: stacked([...p[side], kg]) }));
  const remove = (side: Side, index: number) =>
    setPlates((p) => ({ ...p, [side]: p[side].filter((_, i) => i !== index) }));
  const empty = plates.left.length === 0 && plates.right.length === 0;

  return (
    <main className="mx-auto flex max-w-lg flex-col gap-3 px-4 pt-3 pb-[calc(2rem+env(safe-area-inset-bottom,0px))]">
      <header className="flex items-center gap-1">
        <Link
          to="/"
          aria-label="Back to Today"
          className="flex size-11 shrink-0 items-center justify-center rounded-xl active:bg-sub"
        >
          <Icon icon={ArrowLeft01Icon} size={24} />
        </Link>
        <h1 className="font-display text-[22px] font-bold">Plates</h1>
      </header>

      <Card className="flex flex-col gap-3">
        <div className="flex items-center justify-between gap-2">
          <RoundButton
            label={`Goal ${formatKg(STEP_KG)} kg less`}
            icon={MinusSignIcon}
            onClick={() => setGoalKg((g) => Math.max(0, g - STEP_KG))}
          />
          <div className="flex flex-col items-center">
            <label
              htmlFor={goalId}
              className="text-xs font-extrabold tracking-wide text-muted uppercase"
            >
              Goal
            </label>
            <span className="flex items-baseline gap-1">
              <KgInput
                id={goalId}
                value={goalKg}
                onChange={setGoalKg}
                className="w-28 text-right font-display text-5xl font-semibold"
              />
              <span className="font-display text-lg text-muted">kg</span>
            </span>
            <span className="text-xs font-bold text-muted">
              {formatKg(target)} kg a side{barKg > 0 ? ` + ${formatKg(barKg)} kg bar` : ''}
            </span>
          </div>
          <RoundButton
            label={`Goal ${formatKg(STEP_KG)} kg more`}
            icon={PlusSignIcon}
            strong
            onClick={() => setGoalKg((g) => Math.min(500, g + STEP_KG))}
          />
        </div>
        <div className="flex items-center gap-2">
          <label htmlFor={barId} className="text-sm font-extrabold">
            Bar
          </label>
          <span className="flex items-baseline gap-1">
            <KgInput
              id={barId}
              value={barKg}
              onChange={chooseBar}
              className="h-11 w-16 rounded-xl border-[1.5px] border-line bg-surface px-2 text-right text-base font-extrabold"
            />
            <span className="text-sm font-bold text-muted">kg</span>
          </span>
          <div className="ml-auto flex gap-1">
            {BAR_PRESETS.map((kg) => (
              <button
                key={kg}
                type="button"
                aria-pressed={kg === barKg}
                aria-label={`Bar ${kg} kg`}
                onClick={() => chooseBar(kg)}
                className={cn(
                  'h-11 min-w-10 rounded-full border-[1.5px] px-2 text-[13px] font-extrabold transition-colors',
                  kg === barKg
                    ? 'border-ember bg-ember-soft text-ember-ink'
                    : 'border-line bg-surface text-muted active:bg-sub',
                )}
              >
                {kg}
              </button>
            ))}
          </div>
        </div>
      </Card>

      <div className="grid grid-cols-2 gap-2">
        {(['left', 'right'] as const).map((side) => (
          <SideCard
            key={side}
            side={side}
            plates={plates[side]}
            targetKg={target}
            sizes={setup.platesKg}
            onAdd={(kg) => add(side, kg)}
            onRemove={(i) => remove(side, i)}
          />
        ))}
      </div>

      <Card className="flex items-center gap-3">
        <div className="flex min-w-0 flex-1 flex-col">
          <span className="font-display text-2xl font-semibold tabular-nums">
            {formatKg(summary.totalKg)} kg
          </span>
          <span role="status" className={cn('text-sm font-extrabold', verdictTone(summary, empty))}>
            {verdict(summary, goalKg, empty)}
          </span>
        </div>
        <Button
          variant="secondary"
          disabled={empty}
          onClick={() => setPlates({ left: [], right: [] })}
        >
          Clear
        </Button>
      </Card>
    </main>
  );
}

function verdict(s: ReturnType<typeof barSummary>, goalKg: number, empty: boolean): string {
  if (empty) return `Tap the plates you put on each side.`;
  if (s.sideGapKg !== 0)
    return `${s.sideGapKg > 0 ? 'Left' : 'Right'} is ${formatKg(Math.abs(s.sideGapKg))} kg heavier`;
  if (s.offGoalKg === 0) return `Both sides match · ${formatKg(goalKg)} kg ✓`;
  return s.offGoalKg < 0
    ? `Sides match · ${formatKg(-s.offGoalKg)} kg under the goal`
    : `Sides match · ${formatKg(s.offGoalKg)} kg over the goal`;
}

function verdictTone(s: ReturnType<typeof barSummary>, empty: boolean) {
  if (empty) return 'text-muted';
  if (s.sideGapKg !== 0) return 'text-danger';
  return s.offGoalKg === 0 ? 'text-ember-ink' : 'text-muted';
}

function SideCard({
  side,
  plates,
  targetKg,
  sizes,
  onAdd,
  onRemove,
}: {
  side: Side;
  plates: number[];
  targetKg: number;
  sizes: number[];
  onAdd: (kg: number) => void;
  onRemove: (index: number) => void;
}) {
  const name = side === 'left' ? 'Left' : 'Right';
  const status = sideStatus(plates, targetKg);
  return (
    <section
      aria-label={`${name} side`}
      className="flex flex-col gap-2.5 rounded-card border border-line bg-surface p-3 shadow-card"
    >
      <div className="flex items-baseline justify-between gap-1">
        <h2 className="font-display text-base font-semibold">{name}</h2>
        <StatusPill status={status} />
      </div>
      <p className="font-display text-2xl leading-none font-semibold tabular-nums">
        {formatKg(plateSum(plates))}
        <span className="font-sans text-sm font-bold text-muted"> / {formatKg(targetKg)} kg</span>
      </p>

      <ul aria-label={`${name}: plates on`} className="flex min-h-11 flex-wrap items-center gap-1">
        {plates.length === 0 && <li className="text-xs font-bold text-muted">Nothing on yet</li>}
        {plates.map((kg, i) => (
          // A side's plates repeat (20, 20) and are only ever removed by position.
          // biome-ignore lint/suspicious/noArrayIndexKey: position is the identity here
          <li key={`${kg}-${i}`}>
            <button
              type="button"
              aria-label={`Take ${formatKg(kg)} kg off the ${side}`}
              onClick={() => onRemove(i)}
              className="flex size-11 items-center justify-center rounded-full active:scale-90"
            >
              <Disc kg={kg} scale={0.82} />
            </button>
          </li>
        ))}
      </ul>

      <div className="h-px bg-line" />
      <div className="grid grid-cols-3 justify-items-center gap-y-1">
        {sizes.map((kg) => (
          <button
            key={kg}
            type="button"
            aria-label={`Add ${formatKg(kg)} kg to the ${side}`}
            onClick={() => onAdd(kg)}
            className="flex size-11 items-center justify-center rounded-full transition active:scale-90"
          >
            <Disc kg={kg} />
          </button>
        ))}
      </div>
    </section>
  );
}

function StatusPill({ status }: { status: SideStatus }) {
  const [text, className] =
    status.state === 'done'
      ? ['✓', 'bg-ember-soft text-ember-ink']
      : status.state === 'short'
        ? [`${formatKg(status.kg)} to go`, 'bg-sub text-muted']
        : [`${formatKg(status.kg)} over`, 'bg-sub text-danger'];
  return (
    <span className={cn('rounded-full px-2 py-0.5 text-xs font-extrabold', className)}>{text}</span>
  );
}

/** A plate seen face-on: a coloured disc with a rim and its weight in the middle. */
function Disc({ kg, scale = 1 }: { kg: number; scale?: number }) {
  const { size, className } = discOf(kg);
  const d = Math.round(size * scale);
  const style: CSSProperties = {
    width: d,
    height: d,
    fontSize: kg >= 10 ? d * 0.36 : d * 0.32,
    boxShadow:
      'inset 0 0 0 3px color-mix(in oklab, currentColor 22%, transparent), 0 1px 2px rgb(46 33 27 / 0.18)',
  };
  return (
    <span
      aria-hidden
      className={cn(
        'flex shrink-0 items-center justify-center rounded-full font-display leading-none font-semibold tabular-nums',
        className,
      )}
      style={style}
    >
      {formatKg(kg)}
    </span>
  );
}

function RoundButton({
  label,
  icon,
  strong,
  onClick,
}: {
  label: string;
  icon: typeof PlusSignIcon;
  strong?: boolean;
  onClick: () => void;
}) {
  return (
    <button
      type="button"
      aria-label={label}
      onClick={onClick}
      className={cn(
        'flex size-13 shrink-0 items-center justify-center rounded-full transition active:scale-95',
        strong ? 'bg-ember text-[#2e211b]' : 'border-[1.5px] border-line bg-surface text-ink',
      )}
    >
      <Icon icon={icon} size={22} strokeWidth={2.6} />
    </button>
  );
}

/**
 * A kg field that takes decimals (17.5). A number input, so phone keyboards show the decimal
 * point; keeps what you type and reports only values that parse.
 */
function KgInput({
  id,
  value,
  onChange,
  className,
}: {
  id: string;
  value: number;
  onChange: (kg: number) => void;
  className?: string;
}) {
  const [text, setText] = useState(formatKg(value));
  useEffect(() => {
    setText((t) => (parseWeight(t) === value ? t : formatKg(value)));
  }, [value]);
  return (
    <input
      id={id}
      type="number"
      inputMode="decimal"
      step="any"
      min={0}
      value={text}
      onChange={(e) => {
        if (e.target.validity.badInput) return;
        setText(e.target.value);
        const kg = parseWeight(e.target.value);
        if (kg !== undefined && kg !== null) onChange(kg);
      }}
      onBlur={() => setText(formatKg(value))}
      className={cn(
        'bg-transparent tabular-nums outline-none [appearance:textfield] focus-visible:ring-2 focus-visible:ring-ember [&::-webkit-inner-spin-button]:appearance-none [&::-webkit-outer-spin-button]:appearance-none',
        className,
      )}
    />
  );
}
