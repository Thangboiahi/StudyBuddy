'use client';

import Link from 'next/link';
import { useState, type ReactNode } from 'react';
import { Menu, PanelLeftClose, PanelLeftOpen } from 'lucide-react';
import { StudyBuddyLogo } from '@/components/brand/StudyBuddyLogo';
import { Drawer } from '@/components/ui/Drawer';
import { cn } from '@/lib/cn';

export interface AppShellNavItem {
  readonly href: string;
  readonly label: string;
  readonly active?: boolean;
  readonly badge?: string;
  readonly shortLabel?: string;
}

export interface AppShellProps {
  readonly navItems: readonly AppShellNavItem[];
  readonly headerActions?: ReactNode;
  readonly contextLabel?: string;
  readonly navLabel?: string;
  readonly mainTag?: 'main' | 'div';
  readonly mainId?: string;
  readonly showSkipLink?: boolean;
  readonly children?: ReactNode;
  readonly className?: string;
}

export function AppShell({
  navItems,
  headerActions,
  contextLabel,
  navLabel = 'Primary navigation',
  mainTag = 'main',
  mainId = 'main-content',
  showSkipLink,
  children,
  className,
}: AppShellProps) {
  const [mobileNavOpen, setMobileNavOpen] = useState(false);
  const [desktopCollapsed, setDesktopCollapsed] = useState(false);

  const shouldShowSkipLink = showSkipLink ?? mainTag === 'main';
  const MainContainer = mainTag;

  return (
    <div className={cn('flex min-h-dvh flex-col bg-[var(--color-bg)] text-[var(--color-text)]', className)}>
      {shouldShowSkipLink ? (
        <a href={`#${mainId}`} className="sb-skip-link">
          Skip to main content
        </a>
      ) : null}

      <header className="sb-safe-top sticky top-0 z-[var(--z-sticky)] border-b border-[var(--color-border)] bg-[var(--color-surface)]/95 backdrop-blur">
        <div className="flex min-h-[var(--header-height)] items-center justify-between gap-2 px-3 py-2 sm:gap-4 sm:px-5">
          <div className="flex min-w-0 items-center gap-2">
            <button
              type="button"
              onClick={() => setMobileNavOpen(true)}
              aria-label="Open navigation menu"
              aria-expanded={mobileNavOpen}
              className="inline-flex min-h-11 min-w-11 shrink-0 items-center justify-center rounded-[var(--radius-md)] border border-[var(--color-border)] bg-[var(--color-surface)] text-[var(--color-text)] transition-colors hover:bg-[var(--color-surface-raised)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--color-focus)] lg:hidden"
            >
              <Menu className="h-5 w-5" aria-hidden="true" />
            </button>

            <button
              type="button"
              onClick={() => setDesktopCollapsed((current) => !current)}
              aria-label={desktopCollapsed ? 'Expand sidebar navigation' : 'Collapse sidebar navigation'}
              aria-expanded={!desktopCollapsed}
              className="hidden min-h-11 min-w-11 shrink-0 items-center justify-center rounded-[var(--radius-md)] border border-[var(--color-border)] bg-[var(--color-surface)] text-[var(--color-text)] transition-colors hover:bg-[var(--color-surface-raised)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--color-focus)] lg:inline-flex"
            >
              {desktopCollapsed ? (
                <PanelLeftOpen className="h-4 w-4" aria-hidden="true" />
              ) : (
                <PanelLeftClose className="h-4 w-4" aria-hidden="true" />
              )}
            </button>

            <Link
              href="/"
              className="inline-flex min-h-11 min-w-0 items-center gap-2 rounded-[var(--radius-md)] px-1 text-sm font-semibold text-[var(--color-text)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--color-focus)] sm:text-base"
            >
              <StudyBuddyLogo size={26} showWordmark />
            </Link>

            {contextLabel ? (
              <span className="hidden truncate rounded-[var(--radius-sm)] border border-[var(--color-border)] bg-[var(--color-surface-raised)] px-2.5 py-1 text-xs font-medium text-[var(--color-text-muted)] sm:inline-block">
                {contextLabel}
              </span>
            ) : null}
          </div>

          {headerActions ? (
            <div className="flex shrink-0 flex-wrap items-center justify-end gap-2">
              {headerActions}
            </div>
          ) : null}
        </div>
      </header>

      <div className="flex min-w-0 flex-1">
        <aside
          aria-label="Workspace sidebar"
          className={cn(
            'sb-scroll-surface hidden shrink-0 flex-col overflow-y-auto border-r border-[var(--color-border)] bg-[var(--color-surface)] transition-[width] duration-150 lg:flex',
            desktopCollapsed ? 'w-20' : 'w-64',
          )}
        >
          <nav aria-label={navLabel} className="flex flex-1 flex-col gap-1 p-3">
            {navItems.map((item) => {
              const shortText =
                item.shortLabel ?? item.label.slice(0, 2).toUpperCase();
              return (
                <Link
                  key={item.href}
                  href={item.href}
                  aria-current={item.active ? 'page' : undefined}
                  title={desktopCollapsed ? item.label : undefined}
                  className={cn(
                    'flex min-h-11 items-center gap-3 rounded-[var(--radius-md)] px-3 py-2 text-sm font-medium transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--color-focus)]',
                    desktopCollapsed ? 'justify-center' : 'justify-between',
                    item.active
                      ? 'bg-[var(--color-brand-primary-subtle)] text-[var(--color-brand-primary-ink)]'
                      : 'text-[var(--color-text-muted)] hover:bg-[var(--color-surface-raised)] hover:text-[var(--color-text)]',
                  )}
                >
                  {desktopCollapsed ? (
                    <span className="text-xs font-bold tracking-wide">
                      {shortText}
                    </span>
                  ) : (
                    <>
                      <span className="truncate">{item.label}</span>
                      {item.badge ? (
                        <span className="shrink-0 rounded-[var(--radius-sm)] border border-[var(--color-border)] bg-[var(--color-surface)] px-2 py-0.5 text-xs font-semibold text-[var(--color-text-muted)]">
                          {item.badge}
                        </span>
                      ) : null}
                    </>
                  )}
                </Link>
              );
            })}
          </nav>
        </aside>

        <MainContainer
          id={mainTag === 'main' ? mainId : undefined}
          tabIndex={mainTag === 'main' ? -1 : undefined}
          className="min-w-0 flex-1 focus-visible:outline-none"
        >
          {children}
        </MainContainer>
      </div>

      <Drawer
        open={mobileNavOpen}
        onClose={() => setMobileNavOpen(false)}
        side="left"
        title={navLabel}
        description={contextLabel ?? 'Choose a destination'}
      >
        <nav aria-label={`${navLabel} mobile`} className="flex flex-col gap-1">
          {navItems.map((item) => (
            <Link
              key={item.href}
              href={item.href}
              aria-current={item.active ? 'page' : undefined}
              onClick={() => setMobileNavOpen(false)}
              className={cn(
                'flex min-h-11 items-center justify-between gap-3 rounded-[var(--radius-md)] px-3 py-2 text-sm font-medium transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--color-focus)]',
                item.active
                  ? 'bg-[var(--color-brand-primary-subtle)] text-[var(--color-brand-primary-ink)]'
                  : 'text-[var(--color-text-muted)] hover:bg-[var(--color-surface-raised)] hover:text-[var(--color-text)]',
              )}
            >
              <span className="truncate">{item.label}</span>
              {item.badge ? (
                <span className="shrink-0 rounded-[var(--radius-sm)] border border-[var(--color-border)] bg-[var(--color-surface)] px-2 py-0.5 text-xs font-semibold text-[var(--color-text-muted)]">
                  {item.badge}
                </span>
              ) : null}
            </Link>
          ))}
        </nav>
      </Drawer>
    </div>
  );
}
