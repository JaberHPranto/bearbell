import {
  ChartLineData01Icon,
  Dumbbell01Icon,
  Home01Icon,
  TaskDaily01Icon,
  UserCircleIcon,
} from '@hugeicons/core-free-icons';
import { Link } from '@tanstack/react-router';
import { Icon, type IconSvgElement } from '@/ui/icon';

type Tab = { to: '/' | '/progress' | '/plan' | '/profile'; label: string; icon: IconSvgElement };

const LEFT: Tab[] = [
  { to: '/', label: 'Today', icon: Home01Icon },
  { to: '/progress', label: 'Progress', icon: ChartLineData01Icon },
];
const RIGHT: Tab[] = [
  { to: '/plan', label: 'Plan', icon: TaskDaily01Icon },
  { to: '/profile', label: 'Profile', icon: UserCircleIcon },
];

function TabLink({ tab }: { tab: Tab }) {
  return (
    <Link
      to={tab.to}
      activeOptions={{ exact: tab.to === '/' }}
      className="flex min-h-14 flex-1 flex-col items-center justify-center gap-0.5 rounded-2xl text-[11px] font-extrabold text-muted data-[status=active]:bg-ember-soft data-[status=active]:text-ember-ink"
    >
      <Icon icon={tab.icon} size={22} />
      {tab.label}
    </Link>
  );
}

/** Bottom navigation with Start raised in the middle, where the thumb is. */
export function TabBar() {
  return (
    <nav
      aria-label="Main"
      className="fixed inset-x-0 bottom-0 z-30 border-t border-line bg-surface px-2.5 pt-2 pb-[calc(0.75rem+env(safe-area-inset-bottom,0px))]"
    >
      <div className="mx-auto flex max-w-lg items-end gap-1">
        {LEFT.map((t) => (
          <TabLink key={t.to} tab={t} />
        ))}
        <div className="flex flex-1 flex-col items-center gap-0.5">
          <Link
            to="/workout"
            aria-label="Start workout"
            className="-mt-7 flex size-[58px] items-center justify-center rounded-[20px] bg-ember text-[#2e211b] shadow-[0_4px_0_var(--ember-shadow)] active:translate-y-[2px]"
          >
            <Icon icon={Dumbbell01Icon} size={28} strokeWidth={2.2} />
          </Link>
          <span className="text-[11px] font-extrabold text-muted">Start</span>
        </div>
        {RIGHT.map((t) => (
          <TabLink key={t.to} tab={t} />
        ))}
      </div>
    </nav>
  );
}
