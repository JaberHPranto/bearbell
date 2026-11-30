import { useXp } from '@/data/xp';
import { Card } from '@/ui/card';
import { Kuma } from '@/ui/kuma';
import { streakText } from '../today/streak-text';

/** Level, XP towards the next level (honey: XP is honey's job) and the goal-week streak. */
export function LevelCard() {
  const xp = useXp();
  if (!xp) return null;
  const { level, streak } = xp;
  const pct = Math.round((level.into / level.needed) * 100);
  return (
    <Card className="flex items-center gap-4">
      <Kuma pose="flexing" size={84} className="shrink-0" />
      <div className="flex min-w-0 flex-1 flex-col gap-2">
        <div className="flex items-baseline justify-between gap-2">
          <h2 className="font-display text-xl font-bold">Level {level.level}</h2>
          <span className="text-sm font-extrabold text-muted tabular-nums">
            {level.total.toLocaleString('en-US')} XP
          </span>
        </div>
        <div
          role="progressbar"
          aria-label={`Progress to level ${level.level + 1}`}
          aria-valuemin={0}
          aria-valuemax={level.needed}
          aria-valuenow={level.into}
          className="h-2.5 overflow-hidden rounded-full bg-honey-soft"
        >
          <div className="h-full rounded-full bg-honey" style={{ width: `${pct}%` }} />
        </div>
        <p className="text-[13px] font-bold text-muted">
          {(level.needed - level.into).toLocaleString('en-US')} XP to level {level.level + 1}
        </p>
        <p className="text-[13px] font-bold">{streakText(streak)}</p>
      </div>
    </Card>
  );
}
