'use client';

import { useEffect, useId, useRef, useState, type ReactNode } from 'react';
import { cn } from '@/lib/cn';
import { Button, type ButtonVariant } from './Button';

export interface PopoverTriggerProps {
  readonly open: boolean;
  readonly toggle: () => void;
  readonly ariaProps: {
    readonly 'aria-expanded': boolean;
    readonly 'aria-haspopup': 'dialog';
    readonly 'aria-controls': string;
  };
}

export interface PopoverProps {
  readonly triggerLabel?: string;
  readonly triggerVariant?: ButtonVariant;
  readonly trigger?: (props: PopoverTriggerProps) => ReactNode;
  readonly align?: 'start' | 'end';
  readonly ariaLabel?: string;
  readonly children?: ReactNode;
  readonly className?: string;
}

export function Popover({
  triggerLabel = 'Details',
  triggerVariant = 'secondary',
  trigger,
  align = 'start',
  ariaLabel,
  children,
  className,
}: PopoverProps) {
  const [open, setOpen] = useState(false);
  const panelId = useId();
  const containerRef = useRef<HTMLDivElement | null>(null);
  const triggerRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    if (!open || typeof document === 'undefined') {
      return;
    }

    const handlePointerDown = (event: PointerEvent) => {
      if (
        containerRef.current &&
        event.target instanceof Node &&
        !containerRef.current.contains(event.target)
      ) {
        setOpen(false);
      }
    };

    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        event.preventDefault();
        setOpen(false);
        const button = triggerRef.current?.querySelector('button');
        button?.focus();
      }
    };

    document.addEventListener('pointerdown', handlePointerDown);
    document.addEventListener('keydown', handleKeyDown);

    return () => {
      document.removeEventListener('pointerdown', handlePointerDown);
      document.removeEventListener('keydown', handleKeyDown);
    };
  }, [open]);

  const toggle = () => setOpen((current) => !current);

  return (
    <div ref={containerRef} className={cn('relative inline-block', className)}>
      <div ref={triggerRef}>
        {trigger ? (
          trigger({
            open,
            toggle,
            ariaProps: {
              'aria-expanded': open,
              'aria-haspopup': 'dialog',
              'aria-controls': panelId,
            },
          })
        ) : (
          <Button
            variant={triggerVariant}
            aria-expanded={open}
            aria-haspopup="dialog"
            aria-controls={panelId}
            onClick={toggle}
          >
            {triggerLabel}
          </Button>
        )}
      </div>

      {open ? (
        <div
          id={panelId}
          role="dialog"
          aria-label={ariaLabel ?? triggerLabel}
          className={cn(
            'sb-overlay-panel absolute top-full z-[var(--z-dropdown)] mt-2 w-72 max-w-[calc(100vw-2rem)] rounded-[var(--radius-lg)] border border-[var(--color-border)] bg-[var(--color-overlay)] p-4 text-sm text-[var(--color-text)] shadow-[var(--shadow-overlay)]',
            align === 'end' ? 'right-0' : 'left-0',
          )}
        >
          {children}
        </div>
      ) : null}
    </div>
  );
}
