import type { ReactNode } from 'react';
import { cn } from '@/lib/cn';

export type ScrollOrientation = 'vertical' | 'horizontal' | 'both';

export interface ScrollAreaProps {
  readonly orientation?: ScrollOrientation;
  readonly maxHeightClassName?: string;
  readonly label: string;
  readonly children?: ReactNode;
  readonly className?: string;
}

const ORIENTATION_CLASSES: Record<ScrollOrientation, string> = {
  vertical: 'overflow-y-auto overflow-x-hidden',
  horizontal: 'overflow-x-auto overflow-y-hidden',
  both: 'overflow-auto',
};

export function ScrollArea({
  orientation = 'vertical',
  maxHeightClassName,
  label,
  children,
  className,
}: ScrollAreaProps) {
  return (
    <div
      role="region"
      aria-label={label}
      tabIndex={0}
      className={cn(
        'sb-scroll-surface min-w-0 rounded-[var(--radius-lg)] border border-[var(--color-border)] bg-[var(--color-surface)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--color-focus)]',
        ORIENTATION_CLASSES[orientation],
        maxHeightClassName,
        className,
      )}
    >
      {children}
    </div>
  );
}
