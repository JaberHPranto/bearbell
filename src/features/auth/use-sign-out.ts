import { useState } from 'react';
import { useStore } from '@/app/store-provider';
import { signOut } from '@/data/auth';
import { pendingAfterFinalSync, wipeLocalData } from '@/data/store';

/**
 * Signing out wipes this phone's copy of the data. Upload first; if anything still couldn't
 * be uploaded (offline), ask before throwing it away.
 */
export function useSignOut() {
  const store = useStore();
  const [busy, setBusy] = useState(false);

  async function run() {
    setBusy(true);
    try {
      const pending = await pendingAfterFinalSync(store);
      if (
        pending > 0 &&
        !window.confirm(
          `${pending} change${pending === 1 ? '' : 's'} haven't been uploaded yet and will be lost. Sign out anyway?`,
        )
      ) {
        return;
      }
      await wipeLocalData(store);
      await signOut();
    } finally {
      setBusy(false);
    }
  }

  return { signOut: run, busy };
}
