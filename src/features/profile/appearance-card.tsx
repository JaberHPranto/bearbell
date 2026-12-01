import { ComputerIcon, Moon02Icon, Sun03Icon } from '@hugeicons/core-free-icons';
import { motion } from 'motion/react';
import { applyTheme } from '@/app/theme';
import { useStore } from '@/data/store-context';
import { saveTheme, type Theme, useThemeSetting } from '@/data/theme';
import { Card } from '@/ui/card';
import { cn } from '@/ui/cn';
import { Icon, type IconSvgElement } from '@/ui/icon';
import { spring } from '@/ui/motion';

const OPTIONS: { value: Theme; label: string; icon: IconSvgElement }[] = [
  { value: 'system', label: 'System', icon: ComputerIcon },
  { value: 'light', label: 'Light', icon: Sun03Icon },
  { value: 'dark', label: 'Dark', icon: Moon02Icon },
];

/** Light, dark or follow the phone. Saved in Settings, so it follows you to another device. */
export function AppearanceCard() {
  const store = useStore();
  const theme = useThemeSetting();
  if (!theme) return null;

  const pick = (value: Theme) => {
    applyTheme(value); // at once, before the save round-trips through the database
    void saveTheme(store, value);
  };

  return (
    <Card className="flex flex-col gap-3">
      <h2 className="font-display text-lg font-semibold">Appearance</h2>
      <div
        role="radiogroup"
        aria-label="Theme"
        className="grid grid-cols-3 gap-1.5 rounded-tile bg-sub p-1"
      >
        {OPTIONS.map((o) => {
          const on = theme === o.value;
          return (
            <button
              key={o.value}
              type="button"
              aria-pressed={on}
              onClick={() => pick(o.value)}
              className={cn(
                'relative flex min-h-11 items-center justify-center gap-1.5 rounded-xl text-[13px] font-extrabold',
                on ? 'text-ink' : 'text-muted',
              )}
            >
              {on && (
                <motion.span
                  layoutId="theme-pill"
                  transition={spring.snappy}
                  aria-hidden
                  className="absolute inset-0 rounded-xl bg-surface shadow-sm"
                />
              )}
              <span className="relative flex items-center gap-1.5">
                <Icon icon={o.icon} size={18} />
                {o.label}
              </span>
            </button>
          );
        })}
      </div>
    </Card>
  );
}
