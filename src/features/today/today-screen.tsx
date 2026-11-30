import { Link } from '@tanstack/react-router';
import { summarise } from '@/domain/workout';
import { buttonVariants } from '@/ui/button';
import { Card } from '@/ui/card';
import { Kuma } from '@/ui/kuma';
import { Wordmark } from '@/ui/wordmark';
import { useWorkout } from '../workout/workout-store';

/** M1 Today: start or resume a workout. The full Today screen arrives in M2. */
export function TodayScreen() {
  const draft = useWorkout((s) => s.draft);
  const done = draft ? summarise(draft).doneSets : 0;

  return (
    <div className="flex flex-col gap-3">
      <header className="flex items-center px-1">
        <Wordmark className="text-[25px]" />
      </header>
      {draft ? (
        <Card className="flex flex-col items-center gap-2 text-center">
          <Kuma pose="working-out" size={170} priority alt="Kuma mid-workout" />
          <h1 className="font-display text-2xl font-semibold">{draft.title} in progress</h1>
          <p className="text-sm font-bold text-muted">
            {done} set{done === 1 ? '' : 's'} ticked so far
          </p>
          <Link to="/workout" className={buttonVariants({ size: 'lg', className: 'mt-2 w-full' })}>
            Resume workout
          </Link>
        </Card>
      ) : (
        <Card className="flex flex-col items-center gap-2 text-center">
          <Kuma pose="motivated" size={180} priority alt="Kuma in his headband, ready to train" />
          <h1 className="font-display text-2xl font-semibold">Ready when you are</h1>
          <Link to="/workout" className={buttonVariants({ size: 'lg', className: 'mt-2 w-full' })}>
            Start a workout
          </Link>
        </Card>
      )}
    </div>
  );
}
