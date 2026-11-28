'use client';

import { useEffect, useId, useRef, type ReactNode } from 'react';
import { X } from 'lucide-react';
import { cn } from '@/lib/cn';
import { getFocusableElements, getFocusTrapTarget } from './a11y';

export type DrawerSide = 'left' | 'right';

export interface DrawerProps {
  readonly open: boolean;
  readonly onClose: () => void;
  readonly title: string;
  readonly description?: string;
  readonly side?: DrawerSide;
  readonly bottomSheetOnMobile?: boolean;
  readonly children?: ReactNode;
  readonly footer?: ReactNode;
  readonly className?: string;
}

export function Drawer({
  open,
  onClose,
  title,
  description,
  side = 'right',
  bottomSheetOnMobile = false,
  children,
  footer,
  className,
}: DrawerProps) {
  const baseId = useId();
  const titleId = `${baseId}-title`;
  const descId = `${baseId}-desc`;
  const panelRef = useRef<HTMLDivElement | null>(null);
  const previousFocusRef = useRef<HTMLElement | null>(null);
  const onCloseRef = useRef(onClose);

  useEffect(() => {
    onCloseRef.current = onClose;
  }, [onClose]);

  useEffect(() => {
    if (!open || typeof document === 'undefined') {
      return;
    }

    previousFocusRef.current =
      document.activeElement instanceof HTMLElement ? document.activeElement : null;

    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';

    const panel = panelRef.current;
    const focusables = getFocusableElements(panel);
    (focusables[0] ?? panel)?.focus();

    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        event.preventDefault();
        onCloseRef.current();
        return;
      }

      if (event.key === 'Tab') {
        const currentFocusables = getFocusableElements(panelRef.current);
        if (currentFocusables.length === 0) {
          event.preventDefault();
          panelRef.current?.focus();
          return;
        }
        const activeIndex = currentFocusables.indexOf(
          document.activeElement as HTMLElement,
        );
        const targetIndex = getFocusTrapTarget(
          currentFocusables.length,
          activeIndex,
          event.shiftKey,
        );
        if (targetIndex !== null) {
          event.preventDefault();
          currentFocusables[targetIndex]?.focus();
        }
      }
    };

    document.addEventListener('keydown', handleKeyDown);

    return () => {
      document.removeEventListener('keydown', handleKeyDown);
      document.body.style.overflow = previousOverflow;
      const restoreTarget = previousFocusRef.current;
      if (restoreTarget && restoreTarget.isConnected) {
        restoreTarget.focus();
      }
    };
  }, [open]);

  if (!open) {
    return null;
  }

  const sideAnchorClass =
    side === 'left' ? 'left-0 border-r' : 'right-0 border-l';

  const positionClasses = bottomSheetOnMobile
    ? cn(
        'inset-x-0 bottom-0 max-h-[85dvh] rounded-t-2xl border-t sb-safe-bottom sm:inset-y-0 sm:max-h-none sm:w-full sm:max-w-md sm:rounded-none sm:border-t-0',
        side === 'left'
          ? 'sm:left-0 sm:right-auto sm:border-r'
          : 'sm:right-0 sm:left-auto sm:border-l',
      )
    : cn(
        'inset-y-0 w-full max-w-sm sb-safe-top sb-safe-bottom',
        sideAnchorClass,
      );

  return (
    <div
      className="fixed inset-0 z-[var(--z-drawer)]"
      role="presentation"
    >
      <div
        aria-hidden="true"
        onClick={onClose}
        className="sb-overlay-backdrop fixed inset-0 bg-[var(--color-text)]/45 backdrop-blur-[1px]"
      />

      <div
        ref={panelRef}
        role="dialog"
        aria-modal="true"
        aria-labelledby={titleId}
        aria-describedby={description ? descId : undefined}
        tabIndex={-1}
        className={cn(
          'sb-overlay-panel fixed flex flex-col border-[var(--color-border)] bg-[var(--color-overlay)] text-[var(--color-text)] shadow-[var(--shadow-overlay)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--color-focus)]',
          positionClasses,
          className,
        )}
      >
        {bottomSheetOnMobile ? (
          <div className="flex justify-center pt-2.5 sm:hidden" aria-hidden="true">
            <span className="h-1 w-10 rounded-full bg-[var(--color-border)]" />
          </div>
        ) : null}

        <div className="flex items-start justify-between gap-3 border-b border-[var(--color-divider)] px-5 py-4">
          <div className="min-w-0 flex-1">
            <h2 id={titleId} className="text-base font-semibold text-[var(--color-text)]">
              {title}
            </h2>
            {description ? (
              <p id={descId} className="mt-1 text-xs leading-5 text-[var(--color-text-muted)]">
                {description}
              </p>
            ) : null}
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close drawer"
            className="inline-flex min-h-11 min-w-11 shrink-0 items-center justify-center rounded-[var(--radius-md)] border border-[var(--color-border)] bg-[var(--color-surface)] text-[var(--color-text)] transition-colors hover:bg-[var(--color-surface-raised)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--color-focus)]"
          >
            <X className="h-4 w-4" aria-hidden="true" />
          </button>
        </div>

        <div className="sb-scroll-surface flex-1 overflow-y-auto px-5 py-4 text-sm">
          {children}
        </div>

        {footer ? (
          <div className="flex flex-wrap items-center justify-end gap-2 border-t border-[var(--color-divider)] bg-[var(--color-surface-raised)] px-5 py-3">
            {footer}
          </div>
        ) : null}
      </div>
    </div>
  );
}
