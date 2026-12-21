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

type Side = 'left' | 'right';

/**
 * Each plate's colour and size: heavier plates are darker, taller on the bar and wider in the
 * rack, like the iron. `edge` is the plate seen side-on on the bar, `face` its disc in the rack.
 */
const PLATE: Record<number, { edgeH: number; edgeW: number; face: number; className: string }> = {
  25: {
    edgeH: 150,
    edgeW: 20,
    face: 50,
    className: 'bg-(--plate-25) border-(--plate-25-rim) text-white',
  },
  20: {
    edgeH: 142,
    edgeW: 19,
    face: 48,
    className: 'bg-(--plate-20) border-(--plate-20-rim) text-[#fef6ee]',
  },
  15: {
    edgeH: 126,
    edgeW: 18,
    face: 45,
    className: 'bg-(--plate-15) border-(--plate-15-rim) text-(--plate-ink)',
  },
  10: {
    edgeH: 106,
    edgeW: 16,
    face: 41,
    className: 'bg-(--plate-10) border-(--plate-10-rim) text-white',
  },
  5: {
    edgeH: 82,
    edgeW: 14,
    face: 37,
    className: 'bg-(--plate-5) border-(--plate-5-rim) text-(--plate-label)',
  },
  2.5: {
    edgeH: 64,
    edgeW: 12,
    face: 33,
    className: 'bg-(--plate-small) border-(--plate-2_5-rim) text-(--plate-label)',
  },
  1.25: {
    edgeH: 52,
    edgeW: 11,
    face: 29,
    className: 'bg-(--plate-small) border-(--plate-1_25-rim) text-[#7a6659]',
  },
};
const plateOf = (kg: number) =>
  PLATE[kg] ?? {
    edgeH: 70,
    edgeW: 13,
    face: 34,
    className: 'bg-(--plate-small) border-(--plate-1_25-rim) text-(--plate-ink)',
  };

/** Light from the left edge, shade on the right: a plate's rim seen side-on. */
const EDGE_SHADE =
  'linear-gradient(90deg, rgb(255 255 255 / 0.18), rgb(255 255 255 / 0) 40%, rgb(0 0 0 / 0.14))';
/** The hub ring around the number on a big plate's face. */
const HUB_RING =
  'radial-gradient(circle at 50% 50%, transparent 0 30%, rgb(0 0 0 / 0.16) 31% 34%, transparent 35%)';

/**
 * Today › Plates, for loading by hand: set a goal, pick a side, tap plates from the rack, and
 * see them on the bar. Each side counts against half the goal after the bar, so 80 kg can be
 * 20 + 20 on the left and 25 + 10 + 5 on the right.
 */
export function PlatesScreen() {
  const store = useStore();
  const setup = usePlateSetup();
  const goalId = useId();
  const barId = useId();
  const [goalKg, setGoalKg] = useState(80);
  const [barKg, setBar] = useState<number | null>(null);
  const [plates, setPlates] = useState<Record<Side, number[]>>({ left: [], right: [] });
  const [active, setActive] = useState<Side>('left');

  useEffect(() => {
    if (setup) setBar((b) => b ?? setup.barKg);
  }, [setup]);
  if (!setup || barKg === null) return null;

  const target = sideTargetKg(goalKg, barKg);
  const summary = barSummary(plates.left, plates.right, barKg, goalKg);
  const empty = plates.left.length === 0 && plates.right.length === 0;
  const chooseBar = (kg: number) => {
    setBar(kg);
    void setBarKg(store, kg);
  };
  const add = (kg: number) => setPlates((p) => ({ ...p, [active]: stacked([...p[active], kg]) }));
  const remove = (side: Side, index: number) =>
    setPlates((p) => ({ ...p, [side]: p[side].filter((_, i) => i !== index) }));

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

      <Card className="flex items-center gap-2 py-3">
        <RoundButton
          label={`Goal ${formatKg(STEP_KG)} kg less`}
          icon={MinusSignIcon}
          onClick={() => setGoalKg((g) => Math.max(0, g - STEP_KG))}
        />
        <div className="flex flex-1 flex-col items-center">
          <label
            htmlFor={goalId}
            className="text-[11px] font-extrabold tracking-widest text-muted uppercase"
          >
            Goal
          </label>
          <span className="flex items-baseline gap-1">
            <KgInput
              id={goalId}
              value={goalKg}
              onChange={setGoalKg}
              className="w-24 text-right font-display text-4xl leading-tight font-semibold"
            />
            <span className="font-display text-base text-muted">kg</span>
          </span>
          <span className="text-xs font-extrabold text-muted">
            {formatKg(target)} kg a side{barKg > 0 ? ` + ${formatKg(barKg)} kg bar` : ''}
          </span>
        </div>
        <RoundButton
          label={`Goal ${formatKg(STEP_KG)} kg more`}
          icon={PlusSignIcon}
          strong
          onClick={() => setGoalKg((g) => Math.min(500, g + STEP_KG))}
        />
      </Card>

      <div className="flex items-center gap-1.5">
        <label htmlFor={barId} className="mr-0.5 text-sm font-extrabold text-muted">
          Bar
        </label>
        {BAR_PRESETS.map((kg) => (
          <button
            key={kg}
            type="button"
            aria-pressed={kg === barKg}
            aria-label={`Bar ${kg} kg`}
            onClick={() => chooseBar(kg)}
            className={cn(
              'h-11 min-w-11 rounded-full border-[1.5px] px-2.5 text-[13px] font-extrabold transition-colors',
              kg === barKg
                ? 'border-ember bg-ember-soft text-ember-ink'
                : 'border-line bg-surface text-ink active:bg-sub',
            )}
          >
            {kg}
          </button>
        ))}
        <span className="ml-auto flex items-baseline gap-1">
          <KgInput
            id={barId}
            value={barKg}
            onChange={chooseBar}
            className="h-11 w-16 rounded-xl border-[1.5px] border-line bg-surface px-2 text-right text-sm font-extrabold"
          />
          <span className="text-xs font-bold text-muted">kg</span>
        </span>
      </div>

      <Card className="flex flex-col gap-2 px-2.5 py-3">
        <Barbell barKg={barKg} left={plates.left} right={plates.right} onRemove={remove} />
        <div className="grid grid-cols-2 text-center">
          {(['left', 'right'] as const).map((side) => (
            <span key={side} className="font-display text-xl font-semibold tabular-nums">
              {formatKg(plateSum(plates[side]))}
              <span className="font-sans text-xs font-bold text-muted">
                {' '}
                / {formatKg(target)} kg
              </span>
            </span>
          ))}
        </div>
        <p className="text-center text-xs font-bold text-muted">
          {empty
            ? 'Pick a side, then tap plates in the rack'
            : 'Tap a plate on the bar to take it off'}
        </p>
      </Card>

      <fieldset className="grid grid-cols-2 gap-2">
        <legend className="sr-only">Load which side</legend>
        {(['left', 'right'] as const).map((side) => (
          <SideButton
            key={side}
            side={side}
            active={active === side}
            status={sideStatus(plates[side], target)}
            onPick={() => setActive(side)}
          />
        ))}
      </fieldset>

      <section aria-labelledby="rack-title" className="flex flex-col gap-1.5">
        <div className="flex items-baseline justify-between px-1">
          <h2 id="rack-title" className="text-sm font-extrabold">
            Rack
          </h2>
          <span className="text-xs font-extrabold text-muted">Tap to add to the {active}</span>
        </div>
        <div className="relative flex items-center justify-between rounded-[22px] bg-sub px-1.5 py-2">
          <span
            aria-hidden
            className="absolute inset-x-3.5 top-1/2 h-1.5 -translate-y-1/2 rounded-full bg-line"
          />
          {setup.platesKg.map((kg) => (
            <button
              key={kg}
              type="button"
              aria-label={`Add ${formatKg(kg)} kg to the ${active}`}
              onClick={() => add(kg)}
              className="relative flex h-13 w-11 items-center justify-center transition-transform active:scale-90"
            >
              <PlateFace kg={kg} />
            </button>
          ))}
        </div>
      </section>

      <Card className="flex items-center gap-3 py-3">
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
  if (empty) return 'Nothing loaded yet';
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

/**
 * The bar from the side: the bar weight on the middle grip, a collar each side, and each side's
 * plates going out from its collar, heaviest first. Each plate is a button that takes it off.
 * Plates shrink a little to fit when a side gets crowded.
 */
function Barbell({
  barKg,
  left,
  right,
  onRemove,
}: {
  barKg: number;
  left: number[];
  right: number[];
  onRemove: (side: Side, index: number) => void;
}) {
  const sleeve = (side: Side, plates: number[]) => (
    <div
      className={cn(
        'absolute inset-y-0 flex items-center gap-0.5',
        side === 'left'
          ? 'right-[calc(50%+50px)] left-1 flex-row-reverse'
          : 'right-1 left-[calc(50%+50px)]',
      )}
    >
      {plates.map((kg, i) => (
        // A side's plates repeat (20, 20) and are only ever removed by position.
        // biome-ignore lint/suspicious/noArrayIndexKey: position is the identity here
        <EdgePlate key={`${kg}-${i}`} kg={kg} side={side} onRemove={() => onRemove(side, i)} />
      ))}
    </div>
  );
  return (
    <div className="relative h-[170px]">
      <div
        aria-hidden
        className="absolute inset-x-0 top-1/2 h-3 -translate-y-1/2 rounded-full bg-[linear-gradient(var(--bar-steel-hi),var(--bar-steel))]"
      />
      <div
        aria-hidden
        className="absolute top-1/2 left-1/2 flex h-6 w-16 -translate-x-1/2 -translate-y-1/2 items-center justify-center rounded-md bg-[repeating-linear-gradient(90deg,var(--bar-knurl)_0_2px,var(--bar-steel)_2px_5px)]"
      >
        <span className="rounded-full bg-(--plate-small) px-1.5 text-[10px] font-extrabold text-[#7a6659]">
          {formatKg(barKg)} kg
        </span>
      </div>
      <span
        aria-hidden
        className="absolute top-1/2 left-[calc(50%-48px)] h-11 w-2.5 -translate-y-1/2 rounded-[3px] border border-(--plate-20-rim) bg-(--plate-20)"
      />
      <span
        aria-hidden
        className="absolute top-1/2 right-[calc(50%-48px)] h-11 w-2.5 -translate-y-1/2 rounded-[3px] border border-(--plate-20-rim) bg-(--plate-20)"
      />
      {sleeve('left', left)}
      {sleeve('right', right)}
    </div>
  );
}

function EdgePlate({ kg, side, onRemove }: { kg: number; side: Side; onRemove: () => void }) {
  const look = plateOf(kg);
  return (
    <button
      type="button"
      aria-label={`Take ${formatKg(kg)} kg off the ${side}`}
      onClick={onRemove}
      className={cn(
        'flex min-w-2.5 shrink items-center justify-center rounded-md border-[1.5px] font-display text-[11px] font-semibold shadow-[0_2px_3px_rgb(46_33_27/0.2)] transition-transform [writing-mode:vertical-rl] active:scale-95',
        look.className,
      )}
      style={{ height: look.edgeH, width: look.edgeW, backgroundImage: EDGE_SHADE }}
    >
      {formatKg(kg)}
    </button>
  );
}

/** A plate face-on, as it sits in the rack: a disc with a rim, and a hub ring on big plates. */
function PlateFace({ kg }: { kg: number }) {
  const look = plateOf(kg);
  const style: CSSProperties = {
    width: look.face,
    height: look.face,
    fontSize: kg >= 10 ? 13 : 12,
    backgroundImage: kg >= 10 ? HUB_RING : undefined,
    boxShadow: 'inset 0 0 0 3px rgb(255 255 255 / 0.16), 0 2px 4px rgb(46 33 27 / 0.18)',
  };
  return (
    <span
      aria-hidden
      className={cn(
        'flex items-center justify-center rounded-full border-2 font-display leading-none font-semibold tabular-nums',
        look.className,
      )}
      style={style}
    >
      {formatKg(kg)}
    </span>
  );
}

function SideButton({
  side,
  active,
  status,
  onPick,
}: {
  side: Side;
  active: boolean;
  status: SideStatus;
  onPick: () => void;
}) {
  const [text, pill] =
    status.state === 'done'
      ? ['✓', 'bg-ember-soft text-ember-ink']
      : status.state === 'short'
        ? [`${formatKg(status.kg)} to go`, active ? 'bg-bg/20 text-bg' : 'bg-sub text-muted']
        : [`${formatKg(status.kg)} over`, active ? 'bg-bg/20 text-bg' : 'bg-sub text-danger'];
  return (
    <button
      type="button"
      aria-pressed={active}
      onClick={onPick}
      className={cn(
        'flex h-12 items-center justify-center gap-2 rounded-tile border-[1.5px] text-sm font-extrabold transition-colors',
        active ? 'border-ink bg-ink text-bg' : 'border-line bg-surface text-ink active:bg-sub',
      )}
    >
      {side === 'left' ? 'Left' : 'Right'}
      <span className={cn('rounded-full px-2 py-0.5 text-xs', pill)}>{text}</span>
    </button>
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
        'flex size-11 shrink-0 items-center justify-center rounded-full transition active:scale-95',
        strong ? 'bg-ember text-[#2e211b]' : 'border-[1.5px] border-line bg-surface text-ink',
      )}
    >
      <Icon icon={icon} size={20} strokeWidth={2.6} />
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
