import Link from 'next/link';
import type { ReactNode } from 'react';
import { LayoutGrid, Loader2, Palette } from 'lucide-react';
import { StudyBuddyLogo } from '@/components/brand/StudyBuddyLogo';

export default function PublicLayout({
  children,
}: Readonly<{
  children: ReactNode;
}>) {
  return (
    <div className="flex min-h-dvh flex-col">
      <a href="#main-content" className="sb-skip-link">
        Skip to main content
      </a>

      <header className="sb-safe-top sticky top-0 z-[var(--z-sticky)] border-b border-[var(--color-border)] bg-[var(--color-surface)]/95 backdrop-blur">
        <div className="mx-auto flex w-full max-w-5xl flex-wrap items-center justify-between gap-2 px-3 py-2.5 sm:gap-4 sm:px-6 sm:py-3">
          <Link
            href="/"
            className="inline-flex min-h-11 shrink-0 items-center rounded-lg text-sm font-semibold tracking-tight whitespace-nowrap text-[var(--color-text)] sm:text-base"
          >
            <StudyBuddyLogo size={28} showWordmark />
          </Link>

          <nav
            aria-label="Primary navigation"
            className="flex flex-wrap items-center gap-1.5 sm:gap-2"
          >
            <Link
              href="/"
              className="hidden min-h-11 shrink-0 items-center rounded-lg px-3 py-2 text-sm font-medium whitespace-nowrap text-[var(--color-text-muted)] transition-colors hover:bg-[var(--color-surface-raised)] hover:text-[var(--color-text)] md:inline-flex"
            >
              Overview
            </Link>
            <Link
              href="/loading-preview"
              className="inline-flex min-h-11 shrink-0 items-center gap-1.5 rounded-lg border border-[var(--color-border)] bg-[var(--color-surface)] px-2.5 py-2 text-xs font-medium whitespace-nowrap text-[var(--color-text)] transition-colors hover:bg-[var(--color-surface-raised)] sm:px-3 sm:text-sm"
            >
              <Loader2
                className="hidden h-4 w-4 text-[var(--color-brand-secondary-ink)] sm:inline"
                aria-hidden="true"
              />
              <span>
                Loading<span className="hidden md:inline"> &amp; States</span>
              </span>
            </Link>
            <Link
              href="/ui-preview"
              className="inline-flex min-h-11 shrink-0 items-center gap-1.5 rounded-lg border border-[var(--color-border)] bg-[var(--color-surface)] px-2.5 py-2 text-xs font-medium whitespace-nowrap text-[var(--color-text)] transition-colors hover:bg-[var(--color-surface-raised)] sm:px-3 sm:text-sm"
            >
              <LayoutGrid
                className="hidden h-4 w-4 text-[var(--color-brand-accent-ink)] sm:inline"
                aria-hidden="true"
              />
              <span>
                UI<span className="hidden md:inline"> Kit</span>
              </span>
            </Link>
            <Link
              href="/theme"
              className="inline-flex min-h-11 shrink-0 items-center gap-1.5 rounded-lg border border-[var(--color-border)] bg-[var(--color-surface)] px-2.5 py-2 text-xs font-medium whitespace-nowrap text-[var(--color-text)] transition-colors hover:bg-[var(--color-surface-raised)] sm:px-3.5 sm:text-sm"
            >
              <Palette
                className="hidden h-4 w-4 text-[var(--color-brand-primary-ink)] sm:inline"
                aria-hidden="true"
              />
              <span>
                Theme<span className="hidden md:inline"> Studio</span>
              </span>
            </Link>
            <Link
              href="/auth/sign-in"
              className="inline-flex min-h-11 shrink-0 items-center rounded-lg border border-[var(--color-border)] bg-[var(--color-surface)] px-2.5 py-2 text-xs font-medium whitespace-nowrap text-[var(--color-text)] transition-colors hover:bg-[var(--color-surface-raised)] sm:px-3.5 sm:text-sm"
            >
              Sign in
            </Link>
            <Link
              href="/app"
              className="inline-flex min-h-11 shrink-0 items-center justify-center rounded-lg px-2.5 py-2 text-xs font-semibold whitespace-nowrap transition-opacity hover:opacity-95 sm:px-4 sm:text-sm"
              style={{
                backgroundColor: 'var(--color-brand-primary)',
                color: 'var(--color-brand-primary-fg)',
              }}
            >
              <span>
                <span className="hidden sm:inline">Learner </span>Workspace
              </span>
            </Link>
          </nav>
        </div>
      </header>

      <div id="main-content" className="flex-1">
        {children}
      </div>

      <footer className="border-t border-[var(--color-border)] bg-[var(--color-surface)]">
        <div className="mx-auto flex w-full max-w-5xl flex-col gap-2 px-4 py-6 text-xs text-[var(--color-text-muted)] sm:flex-row sm:items-center sm:justify-between sm:px-6">
          <p>Study Buddy — a product of DD oodle</p>
          <p>Greenfield V1.0 · Three-channel design system</p>
        </div>
      </footer>
    </div>
  );
}
