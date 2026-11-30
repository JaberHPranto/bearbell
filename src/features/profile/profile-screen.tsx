import { useSignOut } from '@/features/auth/use-sign-out';
import { Button } from '@/ui/button';
import { Card } from '@/ui/card';
import { Kuma } from '@/ui/kuma';
import { Diagnostics } from './diagnostics';
import { FoodSettingsCard } from './food-settings';

/** M1: account and diagnostics. Body, awards and settings arrive in later milestones. */
export function ProfileScreen({ email }: { email: string | undefined }) {
  const { signOut, busy } = useSignOut();
  return (
    <div className="flex flex-col gap-3">
      <Card className="flex items-center gap-4">
        <Kuma pose="portrait" size={72} className="rounded-3xl bg-ember-soft" />
        <div className="min-w-0 flex-1">
          <h1 className="font-display text-xl font-semibold">Profile</h1>
          <p className="truncate text-sm font-bold text-muted">{email}</p>
        </div>
      </Card>
      <FoodSettingsCard />
      <Diagnostics />
      <Button variant="danger" onClick={signOut} disabled={busy}>
        {busy ? 'Signing out…' : 'Sign out'}
      </Button>
    </div>
  );
}
