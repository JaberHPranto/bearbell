import { ArrowLeft01Icon } from '@hugeicons/core-free-icons';
import { Link } from '@tanstack/react-router';
import { Icon } from '@/ui/icon';
import { Kuma } from '@/ui/kuma';
import { StartOptions } from './start-sheet';

/** /workout with nothing running (e.g. opened from a link): the same choices as the Start sheet. */
export function StartWorkout() {
  return (
    <main className="mx-auto flex max-w-lg flex-col gap-3 px-3.5 pt-3 pb-[calc(2rem+env(safe-area-inset-bottom,0px))]">
      <header className="flex items-center gap-1">
        <Link
          to="/"
          aria-label="Back to Today"
          className="flex size-11 items-center justify-center rounded-xl active:bg-sub"
        >
          <Icon icon={ArrowLeft01Icon} size={24} />
        </Link>
        <h1 className="font-display text-[22px] font-bold">Start a workout</h1>
      </header>
      <div className="flex justify-center">
        <Kuma pose="working-out" size={130} />
      </div>
      <StartOptions />
    </main>
  );
}
