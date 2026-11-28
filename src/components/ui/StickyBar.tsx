import type { ReactNode } from 'react';
import { cn } from '@/lib/cn';

export type StickyBarPosition = 'top' | 'bottom';

export interface StickyBarProps {
  readonly position?: StickyBarPosition;
  readonly children?: ReactNode;
  readonly className?: string;
  readonly ariaLabel?: string;
}

export function StickyBar({
  position = 'top',
  children,
  className,
  ariaLabel,
}: StickyBarProps) {
  return (
    <div
      role={ariaLabel ? 'region' : undefined}
      aria-label={ariaLabel}
      className={cn(
        'sticky z-[var(--z-sticky)] border-[var(--color-border)] bg-[var(--color-surface)]/95 px-4 py-2.5 backdrop-blur',
        position === 'top'
          ? 'top-[var(--header-height)] border-b'
          : 'bottom-0 border-t sb-safe-bottom',
        className,
      )}
    >
      {children}
    </div>
  );
}
