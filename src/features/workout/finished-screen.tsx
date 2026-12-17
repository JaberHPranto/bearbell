import { useNavigate } from '@tanstack/react-router';
import { useMemo, useState } from 'react';
import { useExerciseList } from '@/data/exercises';
import { useStore, useSyncStatus } from '@/data/store-context';
import { skipDay, useWeek } from '@/data/week';
import { STICKERS } from '@/domain/kuma';
import { formatVolume } from '@/domain/volume';
import { clock } from '@/domain/workout';
import { XP } from '@/domain/xp';
import { Button } from '@/ui/button';
import { Confetti } from '@/ui/confetti';
import { Kuma } from '@/ui/kuma';
import { Sticker } from '@/ui/sticker';
import { AwardArt } from '../awards/art';
import { DailyCheckIn } from '../checkin/daily-check-in';
import { recordText } from '../progress/records-text';
import type { FinishedInfo } from './workout-store';
import { useWorkout } from './workout-store';

/** Shown once, right after saving: the numbers, XP and level, records and the check-in. */
export function FinishedScreen({ info }: { info: FinishedInfo }) {
  const navigate = useNavigate();
  const dismiss = useWorkout((s) => s.dismissFinished);
  const sync = useSyncStatus();
  const uploaded = sync.state === 'idle' && sync.pending === 0;
  const exercises = useExerciseList();
  const names = useMemo(() => new Map((exercises ?? []).map((e) => [e.id, e.name])), [exercises]);
  const hasPr = info.prs.length > 0;
  const { xp } = info;
  const leveledUp = xp.level.to.level > xp.level.from.level;
  const pose = leveledUp ? 'flexing' : hasPr ? 'new-pr' : 'celebrating';
  const celebrate = leveledUp || hasPr || xp.goalWeek || info.awards.length > 0;

  const stats = [
    ['Time', clock(info.durationSec)],
    ['Sets', String(info.summary.doneSets)],
    ['Volume', `${formatVolume(info.summary.volumeKg)} kg`],
  ];

  return (
    <main className="mx-auto flex min-h-dvh max-w-lg flex-col items-center gap-4 px-5 pt-10 pb-[calc(2rem+env(safe-area-inset-bottom,0px))] text-center">
      {celebrate && <Confetti />}
      <Kuma
        pose={pose}
        size={220}
        priority
        alt={
          leveledUp ? 'Kuma flexing' : hasPr ? 'Kuma celebrating a new record' : 'Kuma celebrating'
        }
      />
      <div>
        <h1 className="font-display text-[28px] font-bold">Workout saved</h1>
        <p className="font-bold text-muted">{info.title}</p>
      </div>
      <section
        aria-label="XP earned"
        className="flex w-full flex-col gap-1 rounded-card border border-honey bg-honey-soft px-4 py-3"
      >
        <p className="font-display text-2xl font-bold tabular-nums">+{xp.gained} XP</p>
        {leveledUp && (
          <p className="flex items-center gap-2 font-display text-lg font-semibold">
            Level {xp.level.to.level}!<Sticker>{STICKERS.gotThis}</Sticker>
          </p>
        )}
        {xp.goalWeek && (
          <p className="text-sm font-extrabold">Weekly goal hit: +{XP.goalWeek} XP bonus</p>
        )}
      </section>
      {info.awards.length > 0 && (
        <section className="flex w-full flex-col gap-2 rounded-card border border-line bg-surface px-4 py-3 text-left shadow-card">
          <h2 className="font-display text-lg font-semibold">
            New award{info.awards.length === 1 ? '' : 's'}
          </h2>
          <ul className="flex flex-col gap-2">
            {info.awards.map((a) => (
              <li key={a.code} className="flex items-center gap-3">
                <AwardArt award={a} earned size={44} />
                <span className="flex flex-col">
                  <span className="font-extrabold">{a.title}</span>
                  <span className="text-[13px] font-bold text-muted">{a.how}</span>
                </span>
              </li>
            ))}
          </ul>
        </section>
      )}
      <dl className="grid w-full grid-cols-3 gap-2">
        {stats.map(([term, value]) => (
          <div
            key={term}
            className="rounded-card border border-line bg-surface px-2 py-3 shadow-card"
          >
            <dt className="text-xs font-extrabold text-muted uppercase">{term}</dt>
            <dd className="font-display text-xl font-bold tabular-nums">{value}</dd>
          </div>
        ))}
      </dl>
      {hasPr && (
        <section className="flex w-full flex-col gap-2 rounded-card border border-honey bg-honey-soft px-4 py-3 text-left">
          <h2 className="font-display text-lg font-semibold">
            New record{info.prs.length === 1 ? '' : 's'}
          </h2>
          <ul className="flex flex-col gap-1">
            {info.prs.map((r) => (
              <li key={`${r.setId}-${r.kind}`} className="text-sm font-bold">
                <span className="font-extrabold">{names.get(r.exerciseId) ?? 'Exercise'}</span>
                {' · '}
                {recordText(r)}
              </li>
            ))}
          </ul>
        </section>
      )}
      <StillPlanned />
      <section className="w-full rounded-card border border-line bg-surface px-4 py-3 text-left shadow-card">
        <h2 className="mb-2 font-display text-lg font-semibold">How did it feel?</h2>
        <DailyCheckIn date={info.trainingDate} />
      </section>
      <p className="text-sm font-bold text-muted" aria-live="polite">
        {uploaded ? 'Backed up.' : 'Saved on this phone. It uploads as soon as you are online.'}
      </p>
      <Button
        size="lg"
        className="mt-auto w-full"
        onClick={async () => {
          dismiss();
          await navigate({ to: '/' });
        }}
      >
        Done
      </Button>
    </main>
  );
}

/**
 * After a workout that didn't fill today's planned day (a focus, another routine): ask once
 * whether to keep today's for later (it shows as missed) or skip it this week.
 */
function StillPlanned() {
  const store = useStore();
  const week = useWeek();
  const [answered, setAnswered] = useState<'kept' | 'skipped' | null>(null);
  const day = week?.plan.today.planned;
  if (!week || (!day && !answered)) return null;
  if (answered) {
    return (
      <p className="w-full rounded-tile bg-sub px-4 py-3 text-left text-sm font-bold">
        {answered === 'kept'
          ? 'Kept. It stays available until Sunday.'
          : 'Skipped for this week. You can bring it back from Today.'}
      </p>
    );
  }
  if (!day) return null;
  return (
    <section className="flex w-full flex-col gap-2 rounded-card border border-line bg-surface px-4 py-3 text-left shadow-card">
      <p className="font-extrabold">{day.routine.name} was planned today.</p>
      <div className="flex gap-2">
        <Button
          variant="secondary"
          size="sm"
          className="flex-1"
          onClick={() => setAnswered('kept')}
        >
          Keep it for later
        </Button>
        <Button
          variant="ghost"
          size="sm"
          className="flex-1"
          onClick={async () => {
            await skipDay(store, day.weekday, week.plan.weekStart);
            setAnswered('skipped');
          }}
        >
          Skip it this week
        </Button>
      </div>
    </section>
  );
}
