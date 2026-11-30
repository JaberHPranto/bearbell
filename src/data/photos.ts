import type { PhotoPose } from '@shared/vocab.ts';
import { useLiveQuery } from 'dexie-react-hooks';
import { useEffect, useState } from 'react';
import { photoPath } from '@/domain/body';
import { newId } from './ids';
import type { UserStore } from './store';
import { useStore } from './store-context';
import { supabase } from './supabase';
import type { RowOf } from './sync/tables';

export type ProgressPhoto = RowOf<'progressPhotos'>;

const BUCKET = 'progress-photos';
const MAX_SIDE = 1600;
const SIGNED_URL_SECONDS = 300;

export function usePhotos(): ProgressPhoto[] | undefined {
  const { db } = useStore();
  return useLiveQuery(async () => {
    const rows = (await db.progressPhotos.toArray()).filter((r) => r.deletedAt === null);
    return rows.sort(
      (a, b) => b.date.localeCompare(a.date) || b.createdAt.localeCompare(a.createdAt),
    );
  }, [db]);
}

/** Scales a picked image down to a JPEG of at most 1600 px (about 300 KB), fixing its rotation. */
async function toJpeg(file: Blob): Promise<Blob> {
  const bitmap = await createImageBitmap(file, { imageOrientation: 'from-image' });
  const scale = Math.min(1, MAX_SIDE / Math.max(bitmap.width, bitmap.height));
  const canvas = document.createElement('canvas');
  canvas.width = Math.round(bitmap.width * scale);
  canvas.height = Math.round(bitmap.height * scale);
  canvas.getContext('2d')?.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
  bitmap.close();
  const blob = await new Promise<Blob | null>((resolve) =>
    canvas.toBlob(resolve, 'image/jpeg', 0.82),
  );
  if (!blob) throw new Error('Could not read that image');
  return blob;
}

/**
 * Saves a photo on the phone first (the file and its row), so it works offline; the upload to
 * Storage follows when there is a connection (see uploadPendingPhotos).
 */
export async function addPhoto(
  store: UserStore,
  file: Blob,
  date: string,
  pose: PhotoPose,
): Promise<void> {
  const blob = await toJpeg(file);
  const id = newId();
  await store.db.photoBlobs.put({ id, blob });
  await store.save('progressPhotos', [
    { id, date, pose, storagePath: photoPath(store.userId, id), uploadedAt: null },
  ]);
  void uploadPendingPhotos(store);
}

let uploading = false;

/** Sends photos that have not reached Storage yet. Safe to call often; one run at a time. */
export async function uploadPendingPhotos(store: UserStore): Promise<void> {
  if (uploading || !navigator.onLine) return;
  uploading = true;
  try {
    const pending = (await store.db.progressPhotos.toArray()).filter(
      (p) => p.deletedAt === null && p.uploadedAt === null,
    );
    for (const photo of pending) {
      const local = await store.db.photoBlobs.get(photo.id);
      if (!local) continue; // taken on another phone, which uploads it
      const { error } = await supabase.storage
        .from(BUCKET)
        .upload(photo.storagePath, local.blob, { contentType: 'image/jpeg', upsert: true });
      if (error) return; // try again at the next sync
      await store.save('progressPhotos', [{ ...photo, uploadedAt: new Date().toISOString() }]);
    }
  } finally {
    uploading = false;
  }
}

/** Removes the photo from the list and, when online, its file from Storage. */
export async function deletePhoto(store: UserStore, photo: ProgressPhoto): Promise<void> {
  await store.remove('progressPhotos', [photo.id]);
  await store.db.photoBlobs.delete(photo.id);
  if (photo.uploadedAt && navigator.onLine) {
    await supabase.storage.from(BUCKET).remove([photo.storagePath]);
  }
}

/** A URL to show the photo: the copy on this phone if there is one, else a short-lived signed link. */
export function usePhotoUrl(photo: ProgressPhoto | undefined): string | null {
  const { db } = useStore();
  const [url, setUrl] = useState<string | null>(null);
  const id = photo?.id;
  const path = photo?.storagePath;
  const uploaded = photo?.uploadedAt != null;

  useEffect(() => {
    let revoke: string | null = null;
    let alive = true;
    setUrl(null);
    (async () => {
      if (!id || !path) return;
      const local = await db.photoBlobs.get(id);
      if (local) {
        revoke = URL.createObjectURL(local.blob);
        if (alive) setUrl(revoke);
        return;
      }
      if (!uploaded) return;
      const { data } = await supabase.storage
        .from(BUCKET)
        .createSignedUrl(path, SIGNED_URL_SECONDS);
      if (alive && data) setUrl(data.signedUrl);
    })();
    return () => {
      alive = false;
      if (revoke) URL.revokeObjectURL(revoke);
    };
  }, [db, id, path, uploaded]);

  return url;
}
