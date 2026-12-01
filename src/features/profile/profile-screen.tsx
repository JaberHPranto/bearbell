import { useSignOut } from '@/features/auth/use-sign-out';
import { Button } from '@/ui/button';
import { Card } from '@/ui/card';
import { Kuma } from '@/ui/kuma';
import { AiCard } from './ai-card';
import { AppearanceCard } from './appearance-card';
import { AwardsLink } from './awards-link';
import { Diagnostics } from './diagnostics';
import { FoodSettingsCard } from './food-settings';
import { LevelCard } from './level-card';
import { MeasurementsCard } from './measurements-card';
import { PhotosCard } from './photos-card';
import { RemindersCard } from './reminders-card';
import { WeightCard } from './weight-card';

/** Account, body (weight, measurements, photos), food settings and diagnostics. Awards open from here. */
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
      <LevelCard />
      <AppearanceCard />
      <AwardsLink />
      <WeightCard />
      <MeasurementsCard />
      <PhotosCard />
      <RemindersCard />
      <AiCard />
      <FoodSettingsCard />
      <Diagnostics />
      <Button variant="danger" onClick={signOut} disabled={busy}>
        {busy ? 'Signing out…' : 'Sign out'}
      </Button>
    </div>
  );
}
