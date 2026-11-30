import { ArrowRight01Icon } from '@hugeicons/core-free-icons';
import { Link } from '@tanstack/react-router';
import { useAwards } from '@/data/awards';
import { Card } from '@/ui/card';
import { Icon } from '@/ui/icon';

/** Profile's door to the Awards screen, with how many are earned. */
export function AwardsLink() {
  const awards = useAwards();
  if (!awards) return null;
  const earned = awards.all.filter((a) => a.earned).length;
  return (
    <Link
      to="/awards"
      className="block rounded-card outline-none focus-visible:outline-3 focus-visible:outline-ember"
    >
      <Card className="flex min-h-11 items-center justify-between">
        <span className="font-display text-lg font-semibold">Awards</span>
        <span className="flex items-center gap-1 text-sm font-extrabold text-muted tabular-nums">
          {earned} of {awards.all.length}
          <Icon icon={ArrowRight01Icon} size={18} />
        </span>
      </Card>
    </Link>
  );
}
