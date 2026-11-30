import { Link } from '@tanstack/react-router';
import { buttonVariants } from '@/ui/button';
import { Card } from '@/ui/card';
import { Kuma } from '@/ui/kuma';
import { Wordmark } from '@/ui/wordmark';

/** M1 Today: a way into a workout. The full Today screen arrives in M2. */
export function TodayScreen() {
  return (
    <div className="flex flex-col gap-3">
      <header className="flex items-center px-1">
        <Wordmark className="text-[25px]" />
      </header>
      <Card className="flex flex-col items-center gap-2 text-center">
        <Kuma pose="motivated" size={180} priority alt="Kuma in his headband, ready to train" />
        <h1 className="font-display text-2xl font-semibold">Ready when you are</h1>
        <Link to="/workout" className={buttonVariants({ size: 'lg', className: 'mt-2 w-full' })}>
          Start a workout
        </Link>
      </Card>
    </div>
  );
}
