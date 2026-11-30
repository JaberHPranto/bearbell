import { ArrowLeft01Icon } from '@hugeicons/core-free-icons';
import { Link } from '@tanstack/react-router';
import { useState } from 'react';
import { useAwards } from '@/data/awards';
import { type AwardStatus, closest } from '@/domain/awards';
import { Card } from '@/ui/card';
import { cn } from '@/ui/cn';
import { Icon } from '@/ui/icon';
import { dayLabel } from '../progress/format';
import { AwardArt } from './art';

type Tab = 'medal' | 'badge';

/** Profile › Awards: medals (counting milestones) and Kuma badges (special moments). */
export function AwardsScreen() {
  const awards = useAwards();
  const [tab, setTab] = useState<Tab>('medal');
  if (!awards) return null;

  const mine = awards.all.filter((a) => a.kind === tab);
  const earned = mine.filter((a) => a.earned);
  const locked = mine.filter((a) => !a.earned);
  const near = closest(mine);

  return (
    <main className="mx-auto flex max-w-lg flex-col gap-3 px-4 pt-3 pb-[calc(2rem+env(safe-area-inset-bottom,0px))]">
      <header className="flex items-center gap-1">
        <Link
          to="/profile"
          aria-label="Back to profile"
          className="flex size-11 shrink-0 items-center justify-center rounded-xl active:bg-sub"
        >
          <Icon icon={ArrowLeft01Icon} size={24} />
        </Link>
        <h1 className="font-display text-[22px] font-bold">Awards</h1>
      </header>

      <div
        role="tablist"
        aria-label="Award type"
        className="grid grid-cols-2 gap-1 rounded-full bg-sub p-1"
      >
        {(['medal', 'badge'] as const).map((kind) => {
          const total = awards.all.filter((a) => a.kind === kind);
          return (
            <button
              key={kind}
              type="button"
              role="tab"
              aria-selected={tab === kind}
              onClick={() => setTab(kind)}
              className={cn(
                'min-h-11 rounded-full text-sm font-extrabold transition',
                tab === kind ? 'bg-surface shadow-card' : 'text-muted',
              )}
            >
              {kind === 'medal' ? 'Medals' : 'Kuma badges'} · {total.filter((a) => a.earned).length}
              /{total.length}
            </button>
          );
        })}
      </div>

      {near.length > 0 && (
        <Card className="flex flex-col gap-3">
          <h2 className="font-display text-lg font-semibold">Closest</h2>
          <ul className="flex flex-col gap-3">
            {near.map((a) => (
              <AwardRow key={a.code} award={a} />
            ))}
          </ul>
        </Card>
      )}

      {earned.length > 0 && (
        <section className="flex flex-col gap-2">
          <h2 className="px-1 font-display text-lg font-semibold">Earned</h2>
          <ul className="grid grid-cols-3 gap-2">
            {earned.map((a) => (
              <AwardTile key={a.code} award={a} when={awards.earnedAt.get(a.code)} />
            ))}
          </ul>
        </section>
      )}

      <section className="flex flex-col gap-2">
        <h2 className="px-1 font-display text-lg font-semibold">
          {earned.length ? 'Still to earn' : 'To earn'}
        </h2>
        <ul className="grid grid-cols-3 gap-2">
          {locked.map((a) => (
            <AwardTile key={a.code} award={a} />
          ))}
        </ul>
      </section>
    </main>
  );
}

const formatValue = (a: AwardStatus, n: number) =>
  a.group === 'lifted' || a.code === 'ten-tonne-day'
    ? `${Math.round(n).toLocaleString('en-US')} kg`
    : a.group === 'time'
      ? `${Math.floor(n / 3600)} h`
      : Math.round(n).toLocaleString('en-US');

function AwardRow({ award }: { award: AwardStatus }) {
  const pct = Math.round(award.fraction * 100);
  return (
    <li className="flex items-center gap-3">
      <AwardArt award={award} earned={false} size={52} />
      <div className="flex min-w-0 flex-1 flex-col gap-1">
        <span className="font-display font-semibold">{award.title}</span>
        <span className="text-[13px] font-bold text-muted">{award.how}</span>
        <div
          role="progressbar"
          aria-label={`${award.title} progress`}
          aria-valuemin={0}
          aria-valuemax={100}
          aria-valuenow={pct}
          className="h-2 overflow-hidden rounded-full bg-sub"
        >
          <div className="h-full rounded-full bg-ember" style={{ width: `${pct}%` }} />
        </div>
        {Number.isFinite(award.target) && (
          <span className="text-xs font-extrabold text-muted tabular-nums">
            {formatValue(award, award.value)} of {formatValue(award, award.target)}
          </span>
        )}
      </div>
    </li>
  );
}

function AwardTile({ award, when }: { award: AwardStatus; when?: string | undefined }) {
  return (
    <li
      className={cn(
        'flex flex-col items-center gap-1.5 rounded-tile border border-line px-1.5 py-3 text-center',
        award.earned ? 'bg-surface shadow-card' : 'bg-sub/60',
      )}
    >
      <AwardArt award={award} earned={award.earned} size={60} />
      <span className="text-[13px] leading-tight font-extrabold">{award.title}</span>
      <span className="text-[11px] leading-tight font-bold text-muted">
        {award.earned && when
          ? dayLabel(when.slice(0, 10))
          : `${Math.round(award.fraction * 100)}%`}
      </span>
      <span className="sr-only">
        {award.earned ? 'Earned.' : 'Not earned yet.'} {award.how}
      </span>
    </li>
  );
}
