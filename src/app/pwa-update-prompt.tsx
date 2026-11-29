import { useRegisterSW } from 'virtual:pwa-register/react';
import { Button } from '@/ui/button';

/**
 * A new version never takes over mid-workout on its own: the user chooses when to reload.
 */
export function PwaUpdatePrompt() {
  const {
    needRefresh: [needRefresh, setNeedRefresh],
    updateServiceWorker,
  } = useRegisterSW();

  if (!needRefresh) return null;

  return (
    <div
      role="status"
      className="fixed inset-x-3 bottom-4 z-50 flex items-center gap-3 rounded-tile border border-line bg-surface p-3 shadow-card"
    >
      <p className="flex-1 text-sm font-extrabold">A new version of Bearbell is ready.</p>
      <Button
        variant="ghost"
        className="min-h-10 px-3 text-sm"
        onClick={() => setNeedRefresh(false)}
      >
        Later
      </Button>
      <Button className="min-h-10 px-4 text-sm" onClick={() => updateServiceWorker(true)}>
        Reload
      </Button>
    </div>
  );
}
