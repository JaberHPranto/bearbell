import { HugeiconsIcon, type IconSvgElement } from '@hugeicons/react';

export type { IconSvgElement };

type IconProps = {
  icon: IconSvgElement;
  size?: number;
  strokeWidth?: number;
  className?: string;
  /** Icons are decorative by default; pass a label only when the icon carries meaning alone. */
  label?: string;
};

/** Hugeicons only (design rule: never emoji). */
export function Icon({ icon, size = 20, strokeWidth = 1.8, className, label }: IconProps) {
  return (
    <HugeiconsIcon
      icon={icon}
      size={size}
      strokeWidth={strokeWidth}
      className={className}
      aria-hidden={label ? undefined : true}
      aria-label={label}
      role={label ? 'img' : undefined}
    />
  );
}
