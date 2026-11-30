import {
  Apple01Icon,
  Calendar01Icon,
  ChampionIcon,
  Clock01Icon,
  Dumbbell01Icon,
  Fire02Icon,
  FlashIcon,
  Layers01Icon,
  MedalFirstPlaceIcon,
  Mic01Icon,
  SecurityCheckIcon,
  Settings02Icon,
  Target01Icon,
  Tick02Icon,
  WeightScaleIcon,
} from '@hugeicons/core-free-icons';
import type { AwardDef, Tier } from '@/domain/awards';
import { cn } from '@/ui/cn';
import { Icon, type IconSvgElement } from '@/ui/icon';
import { Kuma } from '@/ui/kuma';

const MEDAL_ICON: Record<string, IconSvgElement> = {
  workouts: Dumbbell01Icon,
  streak: Fire02Icon,
  lifted: WeightScaleIcon,
  records: MedalFirstPlaceIcon,
  sets: Tick02Icon,
  time: Clock01Icon,
  clean: Apple01Icon,
};

const TIER_CLASS: Record<Tier, string> = {
  bronze: 'bg-medal-bronze border-medal-bronze-rim',
  silver: 'bg-medal-silver border-medal-silver-rim',
  gold: 'bg-medal-gold border-medal-gold-rim',
  gem: 'bg-medal-gem border-medal-gem-rim',
};

const HEXAGON = 'polygon(25% 4%, 75% 4%, 100% 50%, 75% 96%, 25% 96%, 0 50%)';

type ArtProps = { award: AwardDef; earned: boolean; size?: number };

/** A coin in its tier's metal with the ladder's icon; gem medals are hexagons. Locked ones are dull. */
export function MedalArt({ award, earned, size = 64 }: ArtProps) {
  const tier = award.tier ?? 'bronze';
  const gem = tier === 'gem';
  return (
    <span
      aria-hidden
      style={{ width: size, height: size, clipPath: gem ? HEXAGON : undefined }}
      className={cn(
        'flex shrink-0 items-center justify-center border-4 text-[#2e211b]',
        gem ? 'rounded-none' : 'rounded-full',
        earned ? TIER_CLASS[tier] : 'border-line bg-sub text-muted opacity-70 grayscale',
      )}
    >
      <Icon
        icon={MEDAL_ICON[award.group] ?? ChampionIcon}
        size={Math.round(size * 0.42)}
        strokeWidth={2.2}
      />
    </span>
  );
}

type BadgeShape = { clip?: string; radius: string; field: string; icon: IconSvgElement };

const BADGE_SHAPES: Record<string, BadgeShape> = {
  moments: { radius: 'rounded-full', field: 'bg-ember-soft', icon: FlashIcon },
  strength: {
    clip: 'polygon(0 0, 100% 0, 100% 62%, 50% 100%, 0 62%)',
    radius: 'rounded-none',
    field: 'bg-ember-soft',
    icon: SecurityCheckIcon,
  },
  food: { radius: 'rounded-full', field: 'bg-mint-soft', icon: Apple01Icon },
  habits: { radius: 'rounded-[28%]', field: 'bg-sub', icon: Settings02Icon },
};
const FALLBACK_SHAPE = BADGE_SHAPES.moments as BadgeShape;

const BADGE_ICON: Record<string, IconSvgElement> = {
  'first-rep': Dumbbell01Icon,
  'perfect-week': Calendar01Icon,
  'ten-tonne-day': WeightScaleIcon,
  'comeback-kuma': Fire02Icon,
  'bodyweight-bench': Dumbbell01Icon,
  'plate-club': Layers01Icon,
  'clean-week': Apple01Icon,
  'clean-month': Apple01Icon,
  'protein-pro': Target01Icon,
  'setup-master': Settings02Icon,
  'voice-logger': Mic01Icon,
  'pool-explorer': Layers01Icon,
};

/** An enamel pin: honey rim, a field coloured by category, Kuma inside. Locked ones are grey. */
export function BadgeArt({ award, earned, size = 64 }: ArtProps) {
  const shape = BADGE_SHAPES[award.group] ?? FALLBACK_SHAPE;
  const inner = Math.round(size * 0.78);
  return (
    <span
      aria-hidden
      style={{ width: size, height: size, clipPath: shape.clip }}
      className={cn(
        'flex shrink-0 items-center justify-center',
        shape.radius,
        earned ? 'bg-honey' : 'bg-line grayscale',
      )}
    >
      <span
        style={{ width: inner, height: inner, clipPath: shape.clip }}
        className={cn(
          'flex items-center justify-center',
          shape.radius,
          earned ? shape.field : 'bg-sub',
        )}
      >
        {earned ? (
          <Kuma pose="portrait" size={Math.round(inner * 0.8)} />
        ) : (
          <Icon
            icon={BADGE_ICON[award.code] ?? shape.icon}
            size={Math.round(inner * 0.45)}
            className="text-muted"
          />
        )}
      </span>
    </span>
  );
}

export const AwardArt = (props: ArtProps) =>
  props.award.kind === 'medal' ? <MedalArt {...props} /> : <BadgeArt {...props} />;
