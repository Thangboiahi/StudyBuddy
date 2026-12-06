'use client';

import Link from 'next/link';
import {
  useEffect,
  useId,
  useRef,
  useState,
  type KeyboardEvent,
} from 'react';
import { WorkspaceIcon } from '@/components/layout/WorkspaceIcons';
import { getNextRovingIndex } from '@/components/ui/a11y';
import { useOptionalOnboarding } from './onboarding-context';

export function OnboardingGuideMenu() {
  const onboarding = useOptionalOnboarding();

  const [open, setOpen] = useState(false);
  const menuId = useId();
  const containerRef = useRef<HTMLDivElement | null>(null);
  const triggerRef = useRef<HTMLButtonElement | null>(null);
  const itemRefs = useRef<Array<HTMLElement | null>>([]);

  useEffect(() => {
    if (!open || typeof document === 'undefined') {
      return;
    }

    itemRefs.current[0]?.focus();

    const handlePointerDown = (event: PointerEvent) => {
      if (
        containerRef.current &&
        event.target instanceof Node &&
        !containerRef.current.contains(event.target)
      ) {
        setOpen(false);
      }
    };

    const handleKeyDown = (event: globalThis.KeyboardEvent) => {
      if (event.key === 'Escape') {
        event.preventDefault();
        setOpen(false);
        triggerRef.current?.focus();
      } else if (event.key === 'Tab') {
        setOpen(false);
      }
    };

    document.addEventListener('pointerdown', handlePointerDown);
    document.addEventListener('keydown', handleKeyDown);
    return () => {
      document.removeEventListener('pointerdown', handlePointerDown);
      document.removeEventListener('keydown', handleKeyDown);
    };
  }, [open]);

  if (!onboarding) {
    return null;
  }

  const routeTour = onboarding.routeTour;

  function handleMenuItemKeyDown(
    event: KeyboardEvent<HTMLElement>,
    index: number,
  ) {
    const nextIdx = getNextRovingIndex(index, event.key, 3, 'vertical');
    if (nextIdx !== null) {
      event.preventDefault();
      itemRefs.current[nextIdx]?.focus();
    }
  }

  const itemClasses =
    'flex min-h-11 w-full items-center gap-2.5 rounded-[var(--radius-md)] px-3 py-2 text-left text-sm font-medium text-[var(--color-text)] transition-colors hover:bg-[var(--color-surface-raised)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--color-focus)] motion-reduce:transition-none';

  return (
    <div ref={containerRef} className="relative inline-block">
      <button
        ref={triggerRef}
        type="button"
        onClick={() => setOpen((prev) => !prev)}
        aria-label="Open guided tour and setup wizard"
        aria-haspopup="menu"
        aria-expanded={open}
        aria-controls={menuId}
        title="Guided tours & 60-second setup"
        className="inline-flex min-h-11 min-w-11 shrink-0 items-center justify-center gap-1.5 rounded-[var(--radius-md)] border border-[var(--color-border)] bg-[var(--color-surface)] px-2.5 text-xs font-medium text-[var(--color-text)] transition-colors hover:bg-[var(--color-surface-raised)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--color-focus)] motion-reduce:transition-none"
      >
        <WorkspaceIcon id="help" size={17} />
        <span className="hidden sm:inline">Guide</span>
      </button>

      {open ? (
        <div
          id={menuId}
          role="menu"
          aria-label="Guided tour and setup menu"
          className="sb-overlay-panel absolute right-0 top-full z-[var(--z-dropdown)] mt-2 w-64 max-w-[calc(100vw-1.5rem)] rounded-[var(--radius-lg)] border border-[var(--color-border)] bg-[var(--color-overlay)] p-1.5 shadow-[var(--shadow-overlay)]"
        >
          {routeTour ? (
            <button
              ref={(el) => {
                itemRefs.current[0] = el;
              }}
              type="button"
              role="menuitem"
              onClick={() => {
                setOpen(false);
                onboarding.startTour(routeTour.id);
              }}
              onKeyDown={(event) => handleMenuItemKeyDown(event, 0)}
              className={itemClasses}
            >
              <WorkspaceIcon
                id="play"
                size={16}
                className="text-[var(--color-brand-primary-ink)]"
              />
              <span>Start {routeTour.title}</span>
            </button>
          ) : (
            <Link
              ref={(el) => {
                itemRefs.current[0] = el;
              }}
              href="/app"
              role="menuitem"
              onClick={() => {
                setOpen(false);
                onboarding.queueTourForNavigation('today_hub');
              }}
              onKeyDown={(event) => handleMenuItemKeyDown(event, 0)}
              className={itemClasses}
            >
              <WorkspaceIcon
                id="play"
                size={16}
                className="text-[var(--color-brand-primary-ink)]"
              />
              <span>Start Today Hub Tour</span>
            </Link>
          )}

          <button
            ref={(el) => {
              itemRefs.current[1] = el;
            }}
            type="button"
            role="menuitem"
            onClick={() => {
              setOpen(false);
              onboarding.openWizard();
            }}
            onKeyDown={(event) => handleMenuItemKeyDown(event, 1)}
            className={itemClasses}
          >
            <WorkspaceIcon
              id="sparkles"
              size={16}
              className="text-[var(--color-brand-secondary-ink)]"
            />
            <span>Run 60-Second Setup Wizard</span>
          </button>

          <button
            ref={(el) => {
              itemRefs.current[2] = el;
            }}
            type="button"
            role="menuitem"
            onClick={() => {
              setOpen(false);
              onboarding.resetOnboarding();
            }}
            onKeyDown={(event) => handleMenuItemKeyDown(event, 2)}
            className={itemClasses}
          >
            <WorkspaceIcon
              id="history"
              size={16}
              className="text-[var(--color-text-muted)]"
            />
            <span>Reset Tour Progress</span>
          </button>
        </div>
      ) : null}
    </div>
  );
}
