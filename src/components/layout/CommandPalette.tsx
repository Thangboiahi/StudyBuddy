'use client';

import Link from 'next/link';
import {
  useEffect,
  useId,
  useMemo,
  useRef,
  useState,
  type KeyboardEvent,
  type RefObject,
} from 'react';
import { getNextRovingIndex } from '@/components/ui/a11y';
import { cn } from '@/lib/cn';
import { WorkspaceIcon } from './WorkspaceIcons';
import {
  buildCommandEntries,
  filterCommandEntries,
  type AppShellNavItem,
} from './workspace-nav';

export interface CommandPaletteProps {
  readonly open: boolean;
  readonly onClose: () => void;
  readonly navItems: readonly AppShellNavItem[];
  readonly onToggleTheme?: () => void;
  readonly onOpenWizard?: () => void;
  readonly onStartTour?: () => void;
  readonly onOpenPageGuide?: () => void;
  readonly onOpenCompanion?: (
    mode?: 'external_copilot' | 'integrated_tutor',
  ) => void;
  readonly activeTourLabel?: string;
  readonly isDark?: boolean;
  readonly demoModeEnabled?: boolean;
  readonly triggerRef?: RefObject<HTMLButtonElement | null>;
}

function CommandPaletteDialog({
  onClose,
  navItems,
  onToggleTheme,
  onOpenWizard,
  onStartTour,
  onOpenPageGuide,
  onOpenCompanion,
  activeTourLabel,
  isDark,
  demoModeEnabled,
  triggerRef,
}: Omit<CommandPaletteProps, 'open'>) {
  const baseId = useId();
  const listboxId = `${baseId}-listbox`;
  const inputRef = useRef<HTMLInputElement | null>(null);
  const itemRefs = useRef<Array<HTMLAnchorElement | HTMLButtonElement | null>>(
    [],
  );
  const onCloseRef = useRef(onClose);
  const skipFocusRestoreRef = useRef(false);

  useEffect(() => {
    onCloseRef.current = onClose;
  }, [onClose]);

  const [query, setQuery] = useState('');
  const [activeIndex, setActiveIndex] = useState(0);

  const allEntries = useMemo(
    () =>
      buildCommandEntries(navItems, {
        canToggleTheme: Boolean(onToggleTheme),
        isDark,
        canOpenWizard: Boolean(onOpenWizard),
        canStartTour: Boolean(onStartTour),
        canOpenPageGuide: Boolean(onOpenPageGuide),
        canOpenCompanion: Boolean(onOpenCompanion),
        activeTourLabel,
        demoModeEnabled,
      }),
    [
      navItems,
      onToggleTheme,
      isDark,
      onOpenWizard,
      onStartTour,
      onOpenPageGuide,
      onOpenCompanion,
      activeTourLabel,
      demoModeEnabled,
    ],
  );

  const filteredEntries = useMemo(
    () => filterCommandEntries(allEntries, query),
    [allEntries, query],
  );

  const clampedIndex =
    filteredEntries.length === 0
      ? -1
      : Math.min(activeIndex, filteredEntries.length - 1);

  useEffect(() => {
    if (typeof document === 'undefined') {
      return;
    }

    const previousFocus =
      document.activeElement instanceof HTMLElement
        ? document.activeElement
        : null;
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';

    inputRef.current?.focus();

    const handleGlobalKeyDown = (event: globalThis.KeyboardEvent) => {
      if (event.key === 'Escape') {
        event.preventDefault();
        onCloseRef.current();
      }
    };

    document.addEventListener('keydown', handleGlobalKeyDown);
    const triggerEl = triggerRef?.current ?? null;

    return () => {
      document.removeEventListener('keydown', handleGlobalKeyDown);
      document.body.style.overflow = previousOverflow;
      if (skipFocusRestoreRef.current) {
        return;
      }
      window.requestAnimationFrame(() => {
        const hasOtherModalOpen = Boolean(
          document.querySelector('[role="dialog"][aria-modal="true"]'),
        );
        if (hasOtherModalOpen) {
          return;
        }
        if (triggerEl && triggerEl.isConnected) {
          triggerEl.focus();
        } else if (previousFocus && previousFocus.isConnected) {
          previousFocus.focus();
        }
      });
    };
  }, [triggerRef]);

  function closeForDeferredAction() {
    skipFocusRestoreRef.current = true;
    onCloseRef.current();
  }

  function activateEntry(
    entry: (typeof filteredEntries)[number] | undefined,
    index: number,
  ) {
    if (!entry) {
      return;
    }

    if (entry.kind === 'route') {
      skipFocusRestoreRef.current = true;
      const targetEl = itemRefs.current[index];
      if (targetEl) {
        targetEl.click();
      } else {
        onCloseRef.current();
      }
      return;
    }

    if (entry.actionId === 'toggle-theme') {
      onCloseRef.current();
      onToggleTheme?.();
    } else if (entry.actionId === 'open-wizard') {
      closeForDeferredAction();
      window.setTimeout(() => {
        onOpenWizard?.();
      }, 0);
    } else if (entry.actionId === 'start-tour') {
      closeForDeferredAction();
      window.setTimeout(() => {
        onStartTour?.();
      }, 0);
    } else if (entry.actionId === 'open-page-guide') {
      closeForDeferredAction();
      window.setTimeout(() => {
        onOpenPageGuide?.();
      }, 0);
    } else if (entry.actionId === 'open-companion') {
      closeForDeferredAction();
      window.setTimeout(() => {
        onOpenCompanion?.('integrated_tutor');
      }, 0);
    } else if (entry.actionId === 'open-copilot') {
      closeForDeferredAction();
      window.setTimeout(() => {
        onOpenCompanion?.('external_copilot');
      }, 0);
    }
  }

  function handleQueryChange(nextValue: string) {
    setQuery(nextValue);
    setActiveIndex(0);
  }

  function handleInputKeyDown(event: KeyboardEvent<HTMLInputElement>) {
    if (event.key === 'Escape') {
      event.preventDefault();
      onClose();
      return;
    }

    if (event.key === 'Enter' && clampedIndex >= 0) {
      event.preventDefault();
      activateEntry(filteredEntries[clampedIndex], clampedIndex);
      return;
    }

    const nextIdx = getNextRovingIndex(
      Math.max(0, clampedIndex),
      event.key,
      filteredEntries.length,
      'vertical',
    );
    if (nextIdx !== null) {
      event.preventDefault();
      setActiveIndex(nextIdx);
      itemRefs.current[nextIdx]?.scrollIntoView({ block: 'nearest' });
    }
  }

  const activeEntry =
    clampedIndex >= 0 ? filteredEntries[clampedIndex] : undefined;

  return (
    <div
      className="fixed inset-0 z-[var(--z-modal)] flex items-start justify-center px-3 py-3 sm:px-4 sm:pt-12 sm:pb-4 [@media(max-height:520px)]:py-2"
      role="presentation"
    >
      <div
        aria-hidden="true"
        onClick={onClose}
        className="sb-overlay-backdrop fixed inset-0 bg-[var(--color-text)]/45 backdrop-blur-[1px]"
      />

      <div
        role="dialog"
        aria-modal="true"
        aria-label="Quick navigation and commands"
        className="sb-overlay-panel relative flex max-h-[calc(100dvh-1.5rem)] w-full max-w-xl flex-col overflow-hidden rounded-[var(--radius-lg)] border border-[var(--color-border)] bg-[var(--color-overlay)] text-[var(--color-text)] shadow-[var(--shadow-overlay)] sm:max-h-[calc(100dvh-4rem)] [@media(max-height:520px)]:max-h-[calc(100dvh-1rem)]"
      >
        {/* Search Input Header */}
        <div className="flex shrink-0 items-center gap-2.5 border-b border-[var(--color-divider)] px-4 py-3">
          <WorkspaceIcon
            id="search"
            size={18}
            className="text-[var(--color-text-muted)]"
          />
          <input
            ref={inputRef}
            type="text"
            value={query}
            onChange={(event) => handleQueryChange(event.target.value)}
            onKeyDown={handleInputKeyDown}
            placeholder="Jump to workspace, tool, or action..."
            role="combobox"
            aria-label="Search workspaces and commands"
            aria-autocomplete="list"
            aria-expanded="true"
            aria-controls={listboxId}
            aria-activedescendant={
              activeEntry ? `${baseId}-opt-${activeEntry.id}` : undefined
            }
            className="min-w-0 flex-1 bg-transparent text-sm text-[var(--color-text)] placeholder:text-[var(--color-text-muted)] focus:outline-none"
          />
          <button
            type="button"
            onClick={onClose}
            aria-label="Close command palette"
            className="inline-flex min-h-8 items-center rounded-[var(--radius-sm)] border border-[var(--color-border)] bg-[var(--color-surface-raised)] px-2 py-0.5 font-mono text-[11px] font-medium text-[var(--color-text-muted)] transition-colors hover:text-[var(--color-text)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--color-focus)]"
          >
            Esc
          </button>
        </div>

        {/* Search Results Listbox */}
        <div
          id={listboxId}
          role="listbox"
          aria-label="Matching workspaces and actions"
          className="sb-scroll-surface min-h-0 flex-1 overflow-y-auto p-2 sm:max-h-[58dvh]"
        >
          {filteredEntries.length === 0 ? (
            <div className="px-4 py-8 text-center">
              <p className="text-sm font-medium text-[var(--color-text)]">
                No matching workspaces or commands
              </p>
              <p className="mt-1 text-xs text-[var(--color-text-muted)]">
                Try searching for planner, prompt, error, exams, or theme.
              </p>
            </div>
          ) : (
            <div className="space-y-1">
              {filteredEntries.map((entry, index) => {
                const isActive = index === clampedIndex;
                const optionId = `${baseId}-opt-${entry.id}`;

                const rowContent = (
                  <>
                    <span
                      className={cn(
                        'inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-[var(--radius-md)] border',
                        isActive
                          ? 'border-[var(--color-brand-primary)]/30 bg-[var(--color-surface)] text-[var(--color-brand-primary-ink)]'
                          : 'border-[var(--color-border)] bg-[var(--color-surface-raised)] text-[var(--color-text-muted)]',
                      )}
                    >
                      <WorkspaceIcon id={entry.iconId} size={16} />
                    </span>

                    <span className="min-w-0 flex-1">
                      <span className="flex items-center gap-2">
                        <span className="truncate text-sm font-semibold text-[var(--color-text)]">
                          {entry.label}
                        </span>
                        {entry.badge ? (
                          <span className="shrink-0 rounded-[var(--radius-sm)] bg-[var(--color-brand-secondary-subtle)] px-1.5 py-0.5 text-[11px] font-medium text-[var(--color-brand-secondary-ink)]">
                            {entry.badge}
                          </span>
                        ) : null}
                      </span>
                      <span className="block truncate text-xs text-[var(--color-text-muted)]">
                        {entry.groupLabel} · {entry.description}
                      </span>
                    </span>
                  </>
                );

                const sharedClassName = cn(
                  'flex min-h-11 w-full items-center gap-3 rounded-[var(--radius-md)] px-3 py-2 text-left transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--color-focus)] motion-reduce:transition-none',
                  isActive
                    ? 'bg-[var(--color-brand-primary-subtle)]'
                    : 'hover:bg-[var(--color-surface-raised)]',
                );

                if (entry.kind === 'route' && entry.href) {
                  return (
                    <Link
                      key={entry.id}
                      ref={(el) => {
                        itemRefs.current[index] = el;
                      }}
                      id={optionId}
                      role="option"
                      aria-selected={isActive}
                      href={entry.href}
                      onMouseEnter={() => setActiveIndex(index)}
                      onClick={() => {
                        skipFocusRestoreRef.current = true;
                        window.setTimeout(() => {
                          onCloseRef.current();
                        }, 0);
                      }}
                      className={sharedClassName}
                    >
                      {rowContent}
                    </Link>
                  );
                }

                return (
                  <button
                    key={entry.id}
                    ref={(el) => {
                      itemRefs.current[index] = el;
                    }}
                    id={optionId}
                    type="button"
                    role="option"
                    aria-selected={isActive}
                    onMouseEnter={() => setActiveIndex(index)}
                    onClick={() => activateEntry(entry, index)}
                    className={sharedClassName}
                  >
                    {rowContent}
                  </button>
                );
              })}
            </div>
          )}
        </div>

        {/* Footer keyboard hints */}
        <div className="flex shrink-0 flex-wrap items-center justify-between gap-2 border-t border-[var(--color-divider)] bg-[var(--color-surface-raised)] px-4 py-2 text-[11px] text-[var(--color-text-muted)]">
          <span>
            {filteredEntries.length}{' '}
            {filteredEntries.length === 1 ? 'result' : 'results'}
          </span>
          <div className="hidden items-center gap-3 sm:flex">
            <span>↑↓ Navigate</span>
            <span>↵ Open</span>
            <span>Esc Close</span>
          </div>
        </div>
      </div>
    </div>
  );
}

export function CommandPalette(props: CommandPaletteProps) {
  if (!props.open) {
    return null;
  }

  return (
    <CommandPaletteDialog
      onClose={props.onClose}
      navItems={props.navItems}
      onToggleTheme={props.onToggleTheme}
      onOpenWizard={props.onOpenWizard}
      onStartTour={props.onStartTour}
      onOpenPageGuide={props.onOpenPageGuide}
      onOpenCompanion={props.onOpenCompanion}
      activeTourLabel={props.activeTourLabel}
      isDark={props.isDark}
      demoModeEnabled={props.demoModeEnabled}
      triggerRef={props.triggerRef}
    />
  );
}
