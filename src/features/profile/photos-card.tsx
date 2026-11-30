import { PHOTO_POSES, type PhotoPose } from '@shared/vocab.ts';
import { useRef, useState } from 'react';
import { addPhoto, deletePhoto, type ProgressPhoto, usePhotos, usePhotoUrl } from '@/data/photos';
import { useStore } from '@/data/store-context';
import { beforeAndNow } from '@/domain/body';
import { trainingDate } from '@/domain/time';
import { Button } from '@/ui/button';
import { Card } from '@/ui/card';
import { ChoiceChips } from '@/ui/chips';
import { Sheet } from '@/ui/sheet';
import { dayLabel } from '../progress/format';

const POSE_LABEL: Record<PhotoPose, string> = { front: 'Front', side: 'Side', back: 'Back' };

export function PhotosCard() {
  const store = useStore();
  const photos = usePhotos();
  const [pose, setPose] = useState<PhotoPose>('front');
  const [viewing, setViewing] = useState<string | null>(null);
  const [comparing, setComparing] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const input = useRef<HTMLInputElement>(null);
  if (!photos) return null;

  const viewed = photos.find((p) => p.id === viewing);
  const pair = viewed ? beforeAndNow(photos, viewed.pose) : null;

  async function onPick(file: File | undefined) {
    if (!file) return;
    setError(null);
    try {
      await addPhoto(store, file, trainingDate(new Date()), pose);
    } catch {
      setError('Could not use that picture. Try another one.');
    }
    if (input.current) input.current.value = '';
  }

  return (
    <Card className="flex flex-col gap-3">
      <h2 className="font-display text-lg font-semibold">Progress photos</h2>
      <p className="text-[13px] font-bold text-muted">
        Private: stored in a locked bucket, shown only to you through short-lived links, and never
        sent to AI.
      </p>
      <ChoiceChips
        label="Pose"
        value={pose}
        onChange={setPose}
        options={PHOTO_POSES.map((p) => ({ value: p, label: POSE_LABEL[p] }))}
      />
      <input
        ref={input}
        type="file"
        accept="image/*"
        className="sr-only"
        aria-label="Choose a photo"
        tabIndex={-1}
        onChange={(e) => onPick(e.target.files?.[0])}
      />
      <Button variant="secondary" onClick={() => input.current?.click()}>
        Add a {POSE_LABEL[pose].toLowerCase()} photo
      </Button>
      {error && (
        <p role="alert" className="text-sm font-bold text-danger">
          {error}
        </p>
      )}
      {photos.length > 0 && (
        <ul className="grid grid-cols-3 gap-2">
          {photos.map((p) => (
            <li key={p.id}>
              <button
                type="button"
                onClick={() => setViewing(p.id)}
                aria-label={`${POSE_LABEL[p.pose]} photo, ${dayLabel(p.date)}`}
                className="flex w-full flex-col gap-1 text-left"
              >
                <Thumb photo={p} className="aspect-[3/4] w-full" />
                <span className="text-[11px] font-extrabold text-muted">
                  {dayLabel(p.date)} · {POSE_LABEL[p.pose]}
                </span>
              </button>
            </li>
          ))}
        </ul>
      )}

      <Sheet
        open={!!viewed}
        onOpenChange={(open) => !open && setViewing(null)}
        title={viewed ? `${POSE_LABEL[viewed.pose]} · ${dayLabel(viewed.date)}` : 'Photo'}
      >
        {viewed && (
          <>
            <Thumb photo={viewed} className="max-h-[60dvh] w-full" contain />
            {viewed.uploadedAt === null && (
              <p className="text-sm font-bold text-muted">
                Saved here. It uploads when you are online.
              </p>
            )}
            {pair && (
              <Button
                variant="secondary"
                onClick={() => {
                  setViewing(null);
                  setComparing(true);
                }}
              >
                Compare then and now
              </Button>
            )}
            <Button
              variant="danger"
              onClick={async () => {
                if (!window.confirm('Delete this photo? It is removed from your account too.'))
                  return;
                await deletePhoto(store, viewed);
                setViewing(null);
              }}
            >
              Delete photo
            </Button>
          </>
        )}
      </Sheet>

      <Sheet open={comparing} onOpenChange={setComparing} title="Then and now">
        {comparing && pair && (
          <div className="grid grid-cols-2 gap-2">
            {[
              ['Then', pair.before],
              ['Now', pair.now],
            ].map(([label, photo]) => (
              <figure key={(photo as ProgressPhoto).id} className="flex flex-col gap-1">
                <Thumb photo={photo as ProgressPhoto} className="aspect-[3/4] w-full" />
                <figcaption className="text-sm font-extrabold">
                  {label as string}
                  <span className="block text-xs text-muted">
                    {dayLabel((photo as ProgressPhoto).date)}
                  </span>
                </figcaption>
              </figure>
            ))}
          </div>
        )}
      </Sheet>
    </Card>
  );
}

function Thumb({
  photo,
  className,
  contain,
}: {
  photo: ProgressPhoto;
  className?: string;
  contain?: boolean;
}) {
  const url = usePhotoUrl(photo);
  return url ? (
    <img
      src={url}
      alt={`${POSE_LABEL[photo.pose]} progress photo, ${dayLabel(photo.date)}`}
      className={`${className ?? ''} rounded-tile bg-sub ${contain ? 'object-contain' : 'object-cover'}`}
    />
  ) : (
    <div className={`${className ?? ''} rounded-tile bg-sub`} aria-hidden />
  );
}
