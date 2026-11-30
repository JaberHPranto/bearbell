import { useEffect } from 'react';
import { uploadPendingPhotos } from '@/data/photos';
import { useStore } from '@/data/store-context';

/** Sends photos taken offline to Storage once there is a connection. Renders nothing. */
export function PhotoUploader() {
  const store = useStore();
  useEffect(() => {
    const run = () => void uploadPendingPhotos(store);
    run();
    window.addEventListener('online', run);
    const unsubscribe = store.sync.subscribe(() => {
      if (store.sync.getStatus().state === 'idle') run();
    });
    return () => {
      window.removeEventListener('online', run);
      unsubscribe();
    };
  }, [store]);
  return null;
}
