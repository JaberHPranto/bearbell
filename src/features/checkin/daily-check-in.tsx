import { saveDailyLog, useDailyLog } from '@/data/daily';
import { useStore } from '@/data/store-context';
import { cn } from '@/ui/cn';
import { Kuma, type KumaPose } from '@/ui/kuma';

export const FACES: { value: number; pose: KumaPose; label: string }[] = [
  { value: 1, pose: 'sad', label: 'Rough' },
  { value: 2, pose: 'tired', label: 'Meh' },
  { value: 3, pose: 'idle', label: 'OK' },
  { value: 4, pose: 'happy', label: 'Good' },
  { value: 5, pose: 'flexing', label: 'Great' },
];

export const SCALES = [
  { key: 'energy', label: 'Energy', options: ['Low', 'OK', 'High'] },
  { key: 'sleep', label: 'Sleep', options: ['Poor', 'OK', 'Good'] },
  { key: 'soreness', label: 'Soreness', options: ['None', 'Some', 'A lot'] },
] as const;

/** How the training felt: one tap each, saved as you go, all optional. */
export function DailyCheckIn({ date }: { date: string }) {
  const store = useStore();
  const log = useDailyLog(date);
  if (log === undefined) return null;

  return (
    <div className="flex flex-col gap-3">
      <fieldset className="flex flex-col gap-1.5">
        <legend className="text-xs font-extrabold tracking-wide text-muted uppercase">
          How did it go?
        </legend>
        <div className="grid grid-cols-5 gap-1.5">
          {FACES.map((face) => {
            const on = log?.quality === face.value;
            return (
              <button
                key={face.value}
                type="button"
                aria-pressed={on}
                aria-label={`${face.value} of 5, ${face.label}`}
                onClick={() => saveDailyLog(store, date, { quality: on ? null : face.value })}
                className={cn(
                  'flex min-h-16 flex-col items-center justify-center gap-0.5 rounded-tile border-2 py-1 active:scale-95',
                  on ? 'border-ember bg-ember-soft' : 'border-line bg-surface',
                )}
              >
                <Kuma pose={face.pose} size={36} />
                <span className="text-[11px] font-extrabold">{face.label}</span>
              </button>
            );
          })}
        </div>
      </fieldset>
      {SCALES.map(({ key, label, options }) => (
        <fieldset key={key} className="flex items-center justify-between gap-2">
          <legend className="sr-only">{label}</legend>
          <span aria-hidden className="w-20 text-sm font-extrabold">
            {label}
          </span>
          <div className="flex flex-1 gap-1.5">
            {options.map((text, i) => {
              const value = i + 1;
              const on = log?.[key] === value;
              return (
                <button
                  key={text}
                  type="button"
                  aria-pressed={on}
                  aria-label={`${label}: ${text}`}
                  onClick={() => saveDailyLog(store, date, { [key]: on ? null : value })}
                  className={cn(
                    'min-h-11 flex-1 rounded-xl border text-[13px] font-extrabold active:scale-95',
                    on ? 'border-ember bg-ember text-[#2e211b]' : 'border-line bg-surface text-ink',
                  )}
                >
                  {text}
                </button>
              );
            })}
          </div>
        </fieldset>
      ))}
    </div>
  );
}
