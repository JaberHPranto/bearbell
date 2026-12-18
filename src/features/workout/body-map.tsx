import type { Muscle } from '@shared/vocab.ts';
import type { KeyboardEvent } from 'react';
import { cn } from '@/ui/cn';
import { MUSCLE_LABEL } from '../exercises/labels';

/*
 * Front and back of a figure, drawn for the focus picker. Each muscle is a tappable shape; the
 * paths below are the figure's left half (as you look at it) and are mirrored for the right,
 * so both sides select together. Head, hands, knees and feet are plain body, not buttons.
 */

type Part = { d: string };
type Region = { muscle: Muscle; d: string; center?: boolean };

const HEAD = 'M80,6 C90,6 95,14 95,24 C95,35 89,42 80,42 C71,42 65,35 65,24 C65,14 70,6 80,6 Z';
const NECK = 'M72,38 L88,38 L90,54 L70,54 Z';

/** The silhouette (one side; mirrored): torso, arm, leg, hand, foot. Muscles sit on top. */
const TORSO = 'M80,50 L66,52 C58,54 54,58 54,66 L55,100 C52,124 54,150 58,176 L55,196 L80,198 Z';
const ARM =
  'M50,56 C38,56 31,64 31,80 C31,92 33,100 34,108 C33,120 34,130 36,138 C32,160 29,182 28,202 L37,204 C43,184 47,162 50,138 C53,122 55,106 55,92 L56,64 Z';
const LEG =
  'M55,192 C51,216 53,240 59,258 C57,270 56,294 58,316 L72,318 C75,300 76,282 73,262 C77,240 79,216 80,196 Z';
const HAND = 'M31,203 C24,206 23,218 28,224 C33,226 38,220 37,205 Z';
const FOOT = 'M59,316 C55,322 56,329 61,330 L74,330 C76,327 74,320 72,316 Z';
const SILHOUETTE: Part[] = [TORSO, ARM, LEG, HAND, FOOT].map((d) => ({ d }));
const BODY_FRONT = SILHOUETTE;
const BODY_BACK = SILHOUETTE;

const FRONT: Region[] = [
  {
    muscle: 'side_delts',
    d: 'M54,56 C42,56 33,64 32,78 C31,86 33,93 36,98 L42,80 C45,70 49,62 54,56 Z',
  },
  {
    muscle: 'front_delts',
    d: 'M54,56 C49,62 45,70 42,80 L36,98 C42,99 50,94 56,86 C59,77 59,64 57,57 Z',
  },
  {
    muscle: 'chest',
    d: 'M79,61 C72,57 64,57 58,61 C56,71 56,83 58,91 C63,100 71,104 79,103 Z',
  },
  {
    muscle: 'biceps',
    d: 'M36,101 C34,111 34,123 37,135 L49,133 C52,121 53,106 52,95 C47,99 41,101 36,101 Z',
  },
  {
    muscle: 'forearms',
    d: 'M37,139 C33,156 30,178 29,200 L37,202 C43,184 47,162 50,137 Z',
  },
  {
    muscle: 'abs',
    d: 'M68,109 Q80,104 92,109 L92,166 Q80,174 68,166 Z',
    center: true,
  },
  { muscle: 'quads', d: 'M56,196 C52,218 54,240 60,256 L72,256 C76,240 78,218 79,197 Z' },
];

const BACK: Region[] = [
  {
    muscle: 'traps',
    d: 'M80,40 C76,48 66,54 56,58 C64,62 72,68 80,80 C88,68 96,62 104,58 C94,54 84,48 80,40 Z',
    center: true,
  },
  {
    muscle: 'rear_delts',
    d: 'M55,58 C44,56 34,64 32,78 C31,87 33,94 36,98 C44,96 51,89 55,81 C57,73 57,65 55,58 Z',
  },
  {
    muscle: 'upper_back',
    d: 'M79,83 C73,73 65,65 58,62 C56,72 57,84 61,93 C67,99 73,101 79,101 Z',
  },
  {
    muscle: 'lats',
    d: 'M61,97 C55,110 56,128 62,142 C67,149 73,152 79,153 L79,105 C72,104 66,101 61,97 Z',
  },
  {
    muscle: 'triceps',
    d: 'M36,101 C34,113 35,125 38,135 L50,133 C52,121 53,107 52,95 C46,99 41,101 36,101 Z',
  },
  { muscle: 'glutes', d: 'M79,178 C69,176 58,180 56,193 C56,206 64,215 79,213 Z' },
  {
    muscle: 'hamstrings',
    d: 'M57,216 C54,232 56,246 60,256 L72,256 C76,242 78,229 79,217 Z',
  },
  { muscle: 'calves', d: 'M59,276 C55,288 56,302 61,314 L72,314 C76,300 77,288 73,276 Z' },
];

/** Decorative lines on the abs (the six-pack). */
const ABS_LINES = 'M80,108 L80,170 M68,125 L92,125 M68,141 L92,141 M68,156 L92,156';

export type MuscleState = 'idle' | 'neglected' | 'selected' | 'unavailable';

const FILL: Record<MuscleState, string> = {
  idle: 'fill-[color-mix(in_oklab,var(--line)_70%,var(--muted))]',
  neglected: 'fill-ember-soft stroke-ember/60',
  selected: 'fill-ember stroke-ember',
  unavailable: 'fill-sub opacity-50',
};

export function BodyMap({
  stateOf,
  onToggle,
}: {
  stateOf: (muscle: Muscle) => MuscleState;
  onToggle: (muscle: Muscle) => void;
}) {
  return (
    <div className="grid grid-cols-2 gap-2">
      <Figure
        label="Front"
        body={BODY_FRONT}
        regions={FRONT}
        stateOf={stateOf}
        onToggle={onToggle}
      />
      <Figure label="Back" body={BODY_BACK} regions={BACK} stateOf={stateOf} onToggle={onToggle} />
    </div>
  );
}

function Figure({
  label,
  body,
  regions,
  stateOf,
  onToggle,
}: {
  label: string;
  body: Part[];
  regions: Region[];
  stateOf: (muscle: Muscle) => MuscleState;
  onToggle: (muscle: Muscle) => void;
}) {
  const mirrored = 'translate(160 0) scale(-1 1)';
  const plain = 'fill-sub stroke-line';
  return (
    <figure className="flex flex-col items-center gap-1">
      <svg
        viewBox="0 0 160 334"
        className="h-auto w-full max-w-[170px]"
        aria-labelledby={`body-${label}`}
      >
        <title>{`${label} of the body`}</title>
        <path d={HEAD} className={plain} strokeWidth={1} />
        <path d={NECK} className={plain} strokeWidth={1} />
        {[undefined, mirrored].map((transform) => (
          <g key={transform ?? 'left'} transform={transform}>
            {body.map((p) => (
              <path key={p.d} d={p.d} className={plain} strokeWidth={1} />
            ))}
          </g>
        ))}
        {regions.map((r) =>
          (r.center ? [undefined] : [undefined, mirrored]).map((transform) => (
            <MusclePath
              key={`${r.muscle}${transform ?? ''}`}
              region={r}
              transform={transform}
              primary={transform === undefined}
              state={stateOf(r.muscle)}
              onToggle={onToggle}
            />
          )),
        )}
        {regions.some((r) => r.muscle === 'abs') && (
          <path
            d={ABS_LINES}
            className="pointer-events-none fill-none stroke-bg/70"
            strokeWidth={1.4}
          />
        )}
      </svg>
      <figcaption
        id={`body-${label}`}
        className="text-xs font-extrabold tracking-wide text-muted uppercase"
      >
        {label}
      </figcaption>
    </figure>
  );
}

function MusclePath({
  region,
  transform,
  primary,
  state,
  onToggle,
}: {
  region: Region;
  transform: string | undefined;
  /** One side carries the button semantics; its mirror is the same target for touch. */
  primary: boolean;
  state: MuscleState;
  onToggle: (muscle: Muscle) => void;
}) {
  const disabled = state === 'unavailable';
  const toggle = () => !disabled && onToggle(region.muscle);
  const onKeyDown = (e: KeyboardEvent) => {
    if (e.key === 'Enter' || e.key === ' ') {
      e.preventDefault();
      toggle();
    }
  };
  const className = cn(
    'cursor-pointer stroke-bg outline-none transition-[fill,stroke] duration-200 focus-visible:stroke-ink focus-visible:[stroke-width:2.5]',
    FILL[state],
  );
  if (!primary) {
    // The mirrored side: the same target for touch, hidden from screen readers and Tab.
    return (
      <path
        d={region.d}
        transform={transform}
        aria-hidden
        onClick={toggle}
        strokeWidth={1.2}
        className={className}
      />
    );
  }
  return (
    // biome-ignore lint/a11y/useSemanticElements: an SVG shape can't be a <button>; it gets the role, focus and keys instead
    <path
      d={region.d}
      transform={transform}
      role="button"
      tabIndex={disabled ? -1 : 0}
      aria-pressed={state === 'selected'}
      aria-disabled={disabled || undefined}
      aria-label={MUSCLE_LABEL[region.muscle]}
      onClick={toggle}
      onKeyDown={onKeyDown}
      strokeWidth={1.2}
      className={className}
    />
  );
}

export type HeatLevel = 'none' | 'low' | 'on' | 'high';

const HEAT_FILL: Record<HeatLevel, string> = {
  none: 'fill-[color-mix(in_oklab,var(--line)_80%,var(--muted))] stroke-surface',
  low: 'fill-[color-mix(in_oklab,var(--ember)_40%,var(--surface))] stroke-surface',
  on: 'fill-ember stroke-surface',
  high: 'fill-ember stroke-ink',
};

/**
 * The same front and back figure, read-only, each muscle shaded by a level (Stats: sets a week
 * against the target). The muscles are decoration here; the numbers sit in the list beside it.
 */
export function BodyHeat({ levelOf }: { levelOf: (muscle: Muscle) => HeatLevel }) {
  return (
    <div className="grid grid-cols-2 gap-2" aria-hidden>
      <StaticFigure label="Front" regions={FRONT} levelOf={levelOf} />
      <StaticFigure label="Back" regions={BACK} levelOf={levelOf} />
    </div>
  );
}

function StaticFigure({
  label,
  regions,
  levelOf,
}: {
  label: string;
  regions: Region[];
  levelOf: (muscle: Muscle) => HeatLevel;
}) {
  const mirrored = 'translate(160 0) scale(-1 1)';
  const plain = 'fill-sub stroke-line';
  return (
    <figure className="flex flex-col items-center gap-1">
      <svg viewBox="0 0 160 334" className="h-auto w-full max-w-[136px]" aria-hidden>
        <title>{`${label} of the body`}</title>
        <path d={HEAD} className={plain} strokeWidth={1} />
        <path d={NECK} className={plain} strokeWidth={1} />
        {[undefined, mirrored].map((transform) => (
          <g key={transform ?? 'left'} transform={transform}>
            {SILHOUETTE.map((p) => (
              <path key={p.d} d={p.d} className={plain} strokeWidth={1} />
            ))}
          </g>
        ))}
        {regions.map((r) =>
          (r.center ? [undefined] : [undefined, mirrored]).map((transform) => {
            const level = levelOf(r.muscle);
            return (
              <path
                key={`${r.muscle}${transform ?? ''}`}
                d={r.d}
                transform={transform}
                strokeWidth={level === 'high' ? 1.8 : 1.2}
                className={cn('transition-[fill] duration-300', HEAT_FILL[level])}
              />
            );
          }),
        )}
      </svg>
      <figcaption className="text-[11px] font-extrabold tracking-wide text-muted uppercase">
        {label}
      </figcaption>
    </figure>
  );
}
