import type { ReactNode } from 'react';
import { Kuma, type KumaPose } from './kuma';

export function EmptyState({
  pose = 'thinking',
  title,
  children,
}: {
  pose?: KumaPose;
  title: string;
  children?: ReactNode;
}) {
  return (
    <div className="flex flex-col items-center gap-2 px-6 py-8 text-center">
      <Kuma pose={pose} size={140} />
      <h2 className="font-display text-xl font-semibold">{title}</h2>
      {children && <div className="text-sm font-bold text-muted">{children}</div>}
    </div>
  );
}
