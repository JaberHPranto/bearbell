import { ArrowLeft01Icon, MinusSignIcon, PlusSignIcon } from '@hugeicons/core-free-icons';
import { Link } from '@tanstack/react-router';
import { useEffect, useId, useMemo, useState } from 'react';
import { setBarKg, usePlateSetup } from '@/data/plates';
import { useStore } from '@/data/store-context';
import { loadPlates, stockOf } from '@/domain/plates';
import { formatKg, parseWeight } from '@/domain/workout';
import { Card } from '@/ui/card';
import { cn } from '@/ui/cn';
import { Icon } from '@/ui/icon';

const BAR_PRESETS = [0, 10, 15, 20];
const STEP_KG = 2.5;

/** Plate colours by size: heavier plates darker and taller, so a side reads at a glance. */
const PLATE_LOOK: Record<number, { h: number; w: number; className: string }> = {
  25: { h: 104, w: 19, className: 'bg-ember-ink border-ember-ink text-white' },
  20: { h: 98, w: 18, className: 'bg-ink border-ink text-bg' },
  15: { h: 88, w: 17, className: 'bg-ember border-ember text-[#2e211b]' },
  10: { h: 76, w: 16, className: 'bg-muted border-muted text-surface' },
  5: { h: 60, w: 14, className: 'bg-ember-soft border-ember text-ink' },
  2.5: { h: 48, w: 13, className: 'bg-surface border-ember-ink text-ink' },
  1.25: { h: 40, w: 12, className: 'bg-surface border-line text-ink' },
};
const lookOf = (kg: number) =>
  PLATE_LOOK[kg] ?? { h: 56, w: 14, className: 'bg-surface border-line text-ink' };

/** Stable keys for a side's plates, which repeat (20, 20): "20", then "20·2". */
const keyed = (plates: number[]) => {
  const seen = new Map<number, number>();
  return plates.map((kg) => {
    const n = (seen.get(kg) ?? 0) + 1;
    seen.set(kg, n);
    return { key: n === 1 ? String(kg) : `${kg}·${n}`, kg };
  });
};

const sum = (plates: number[]) => plates.reduce((a, b) => a + b, 0);
const list = (plates: number[]) => (plates.length ? plates.map(formatKg).join(' + ') : 'Nothing');

/** Today › Plates: what to put on each side for a total, from the plates that are free. */
export function PlatesScreen() {
  const store = useStore();
  const setup = usePlateSetup();
  const totalId = useId();
  const barId = useId();
  const [targetKg, setTargetKg] = useState(60);
  const [barKg, setBar] = useState<number | null>(null);
  const [stock, setStock] = useState<Record<number, number> | null>(null);

  // Start from the remembered bar and a full set of the gym's plates (two a side).
  useEffect(() => {
    if (!setup) return;
    setBar((b) => b ?? setup.barKg);
    setStock((s) => s ?? stockOf(setup.platesKg));
  }, [setup]);

  const base = barKg ?? 0;
  const load = useMemo(
    () => (stock ? loadPlates(targetKg, base, stock) : null),
    [targetKg, base, stock],
  );
  if (!setup || !stock || !load) return null;

  const chooseBar = (kg: number) => {
    setBar(kg);
    void setBarKg(store, kg);
  };
  const full = stockOf(setup.platesKg);
  const changedStock = setup.platesKg.some((p) => stock[p] !== full[p]);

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

      <Card className="flex flex-col gap-4">
        <div className="flex items-center justify-between gap-2">
          <RoundButton
            label={`${formatKg(STEP_KG)} kg less`}
            icon={MinusSignIcon}
            onClick={() => setTargetKg((t) => Math.max(0, t - STEP_KG))}
          />
          <div className="flex flex-col items-center gap-0.5">
            <label
              htmlFor={totalId}
              className="text-xs font-extrabold tracking-wide text-muted uppercase"
            >
              Total
            </label>
            <span className="flex items-baseline gap-1">
              <KgInput
                id={totalId}
                value={targetKg}
                onChange={setTargetKg}
                className="w-32 text-right font-display text-5xl font-semibold"
              />
              <span className="font-display text-lg text-muted">kg</span>
            </span>
          </div>
          <RoundButton
            label={`${formatKg(STEP_KG)} kg more`}
            icon={PlusSignIcon}
            strong
            onClick={() => setTargetKg((t) => Math.min(500, t + STEP_KG))}
          />
        </div>

        <div className="flex flex-col gap-2">
          <div className="flex items-center justify-between gap-3 text-sm font-extrabold">
            <label htmlFor={barId}>Bar or machine</label>
            <span className="flex items-baseline gap-1">
              <KgInput
                id={barId}
                value={base}
                onChange={chooseBar}
                className="h-11 w-20 rounded-xl border-[1.5px] border-line bg-surface px-2 text-right text-base font-extrabold"
              />
              <span className="text-sm text-muted">kg</span>
            </span>
          </div>
          <div className="flex gap-2">
            {BAR_PRESETS.map((kg) => (
              <button
                key={kg}
                type="button"
                aria-pressed={kg === base}
                onClick={() => chooseBar(kg)}
                className={cn(
                  'h-11 flex-1 rounded-full border-[1.5px] text-sm font-extrabold transition-colors',
                  kg === base
                    ? 'border-ember bg-ember-soft text-ember-ink'
                    : 'border-line bg-surface text-muted active:bg-sub',
                )}
              >
                {kg} kg
              </button>
            ))}
          </div>
          <p className="text-xs font-bold text-muted">
            0 for a machine that only counts plates. It's remembered for next time.
          </p>
        </div>
      </Card>

      <Card className="flex flex-col gap-3">
        <Bar left={load.left} right={load.right} baseKg={base} />
        <div className="grid grid-cols-2 gap-2">
          <Side title="Left" plates={load.left} />
          <Side title="Right" plates={load.right} />
        </div>
        {load.mixed && (
          <p
            role="status"
            className="rounded-tile bg-ember-soft px-3 py-2.5 text-sm font-extrabold"
          >
            Same weight, different plates: {list(load.left)} on the left, {list(load.right)} on the
            right.
          </p>
        )}
        {!load.exact && (
          <p
            role="status"
            className="rounded-tile bg-ember-soft px-3 py-2.5 text-sm font-extrabold"
          >
            Can't make {formatKg(targetKg)} kg evenly with these plates. This loads{' '}
            {formatKg(load.totalKg)} kg.
          </p>
        )}
      </Card>

      <section className="flex flex-col gap-2">
        <div className="flex items-baseline justify-between px-1">
          <h2 className="font-display text-lg font-semibold">Plates free</h2>
          {changedStock ? (
            <button
              type="button"
              onClick={() => setStock(full)}
              className="min-h-11 px-2 text-sm font-extrabold text-ember-ink"
            >
              Reset
            </button>
          ) : (
            <span className="text-xs font-bold text-muted">Both sides together</span>
          )}
        </div>
        <ul className="grid grid-cols-2 gap-2">
          {setup.platesKg.map((kg) => {
            const n = stock[kg] ?? 0;
            const set = (v: number) => setStock({ ...stock, [kg]: Math.max(0, Math.min(20, v)) });
            return (
              <li
                key={kg}
                className={cn(
                  'flex h-13 items-center gap-1.5 rounded-tile border-[1.5px] border-line bg-surface pr-0.5 pl-2.5',
                  n === 0 && 'opacity-55',
                )}
              >
                <span
                  aria-hidden
                  className={cn('h-7 w-2.5 rounded-[3px] border-[1.5px]', lookOf(kg).className)}
                />
                <span className="flex-1 text-sm font-extrabold whitespace-nowrap">
                  {formatKg(kg)} kg
                </span>
                <button
                  type="button"
                  aria-label={`One fewer ${formatKg(kg)} kg plate`}
                  disabled={n === 0}
                  onClick={() => set(n - 1)}
                  className="flex h-11 w-8 items-center justify-center text-muted disabled:opacity-40"
                >
                  <Icon icon={MinusSignIcon} size={16} strokeWidth={2.6} />
                </button>
                <output
                  aria-live="polite"
                  className="w-5 text-center font-display text-base font-semibold"
                >
                  {n}
                </output>
                <button
                  type="button"
                  aria-label={`One more ${formatKg(kg)} kg plate`}
                  onClick={() => set(n + 1)}
                  className="flex h-11 w-8 items-center justify-center text-ember-ink"
                >
                  <Icon icon={PlusSignIcon} size={16} strokeWidth={2.6} />
                </button>
              </li>
            );
          })}
        </ul>
      </section>
    </main>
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

/** The bar from the side: the base weight in the middle, each side's plates outside its collar. */
function Bar({ left, right, baseKg }: { left: number[]; right: number[]; baseKg: number }) {
  return (
    <div
      role="img"
      aria-label={`Left: ${list(left)}. Right: ${list(right)}.`}
      className="relative h-32 overflow-hidden rounded-tile bg-sub"
    >
      <div className="absolute inset-x-1.5 top-1/2 h-3.5 -translate-y-1/2 rounded-full bg-line" />
      <span className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 rounded-full border-[1.5px] border-line bg-surface px-2.5 py-0.5 text-[11px] font-extrabold text-muted">
        {formatKg(baseKg)} kg
      </span>
      <div className="absolute top-1/2 left-[calc(50%-58px)] h-10 w-2.5 -translate-y-1/2 rounded-[3px] bg-ink" />
      <div className="absolute top-1/2 right-[calc(50%-58px)] h-10 w-2.5 -translate-y-1/2 rounded-[3px] bg-ink" />
      <div className="absolute inset-y-0 right-[calc(50%+60px)] flex flex-row-reverse items-center gap-0.5">
        {keyed(left).map(({ key, kg }) => (
          <Plate key={key} kg={kg} />
        ))}
      </div>
      <div className="absolute inset-y-0 left-[calc(50%+60px)] flex items-center gap-0.5">
        {keyed(right).map(({ key, kg }) => (
          <Plate key={key} kg={kg} />
        ))}
      </div>
    </div>
  );
}

function Plate({ kg }: { kg: number }) {
  const look = lookOf(kg);
  return (
    <span
      className={cn(
        'flex items-center justify-center rounded-[4px] border-[1.5px] text-[10px] font-extrabold [writing-mode:vertical-rl]',
        look.className,
      )}
      style={{ height: look.h, width: look.w }}
    >
      {formatKg(kg)}
    </span>
  );
}

function Side({ title, plates }: { title: string; plates: number[] }) {
  return (
    <div className="flex flex-col gap-0.5 rounded-tile bg-sub px-3 py-2.5">
      <span className="text-xs font-extrabold text-muted">
        {title} · {formatKg(sum(plates))} kg
      </span>
      <span className="text-sm font-extrabold">{list(plates)}</span>
    </div>
  );
}
