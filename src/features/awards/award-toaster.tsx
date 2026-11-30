import { useEffect, useState } from 'react';
import { onAwardsEarned } from '@/data/awards';
import type { AwardStatus } from '@/domain/awards';
import { STICKERS } from '@/domain/kuma';
import { Kuma } from '@/ui/kuma';
import { Sticker } from '@/ui/sticker';
import { AwardArt } from './art';

const SHOW_MS = 5000;

/** A toast for medals and badges earned away from the finish screen. Renders nothing otherwise. */
export function AwardToaster() {
  const [queue, setQueue] = useState<AwardStatus[]>([]);

  useEffect(() => onAwardsEarned((earned) => setQueue((q) => [...q, ...earned])), []);

  const current = queue[0];
  useEffect(() => {
    if (!current) return;
    const id = setTimeout(() => setQueue((q) => q.slice(1)), SHOW_MS);
    return () => clearTimeout(id);
  }, [current]);

  if (!current) return null;
  return (
    <div
      role="status"
      className="fixed inset-x-3 top-[calc(0.75rem+env(safe-area-inset-top,0px))] z-50 mx-auto flex max-w-lg items-center gap-3 rounded-tile border border-honey bg-surface p-3 shadow-card"
    >
      <AwardArt award={current} earned size={48} />
      <div className="flex min-w-0 flex-1 flex-col">
        <span className="text-xs font-extrabold tracking-wide text-muted uppercase">
          New {current.kind}
        </span>
        <span className="truncate font-display text-lg font-semibold">{current.title}</span>
      </div>
      <div className="relative shrink-0">
        <Kuma pose="thumbs-up" size={52} />
        <Sticker className="absolute -right-2 -bottom-2 px-2 py-0 text-xs">{STICKERS.nice}</Sticker>
      </div>
    </div>
  );
}
