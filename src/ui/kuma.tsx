export const KUMA_POSES = [
  'idle',
  'waving',
  'happy',
  'motivated',
  'working-out',
  'tired',
  'celebrating',
  'new-pr',
  'sleeping',
  'sad',
  'thinking',
  'flexing',
  'thumbs-up',
  'worried',
  'stretching',
  'pointing',
  'listening',
  'confused',
  'clipboard',
  'portrait',
] as const;

export type KumaPose = (typeof KUMA_POSES)[number];

type KumaProps = {
  pose: KumaPose;
  /** Rendered height in px. Poses share one 640×640 canvas, so sizes line up. */
  size?: number;
  /** Describe what Kuma is doing when it carries meaning; omit for decoration. */
  alt?: string;
  className?: string;
  priority?: boolean;
};

export function Kuma({ pose, size = 160, alt, className, priority = false }: KumaProps) {
  return (
    <img
      src={`/kuma/poses/kuma-${pose}.webp`}
      width={size}
      height={size}
      alt={alt ?? ''}
      aria-hidden={alt ? undefined : true}
      loading={priority ? 'eager' : 'lazy'}
      decoding="async"
      draggable={false}
      className={className}
      style={{ width: size, height: size, objectFit: 'contain' }}
    />
  );
}
