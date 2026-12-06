'use client';

import { useState } from 'react';
import Link from 'next/link';
import { Menu, Moon, Sun } from 'lucide-react';
import { StudyBuddyLogo } from '@/components/brand/StudyBuddyLogo';
import { DemoLaunchButton } from '@/components/demo/DemoLaunchButton';
import { useTheme } from '@/components/theme/ThemeProvider';
import { Drawer } from '@/components/ui/Drawer';
import { isPublicDemoModeEnabled } from '@/lib/env/public';

const PRIMARY_NAV_LINKS = [
  { href: '/#capabilities', label: 'Features' },
  { href: '/#roles', label: 'For Roles' },
  { href: '/#workflow', label: 'How It Works' },
  { href: '/#ownership', label: 'Trust & Privacy' },
] as const;

export function PublicHeader() {
  const { resolvedMode, mounted, setMode } = useTheme();
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  const demoEnabled = isPublicDemoModeEnabled();
  const isDark = mounted && resolvedMode === 'dark';

  function handleToggleTheme() {
    setMode(isDark ? 'light' : 'dark');
  }

  return (
    <>
      <header className="sb-safe-top sticky top-[var(--sb-demo-bar-height,0px)] z-[var(--z-sticky)] border-b border-[var(--color-border)] bg-[var(--color-surface)]/95 backdrop-blur">
        <div className="mx-auto flex min-h-16 w-full max-w-7xl items-center justify-between gap-3 px-4 py-2 sm:px-6 lg:px-8">
          <Link
            href="/"
            className="inline-flex min-h-11 shrink-0 items-center rounded-[var(--radius-md)] px-1 text-sm font-semibold tracking-tight whitespace-nowrap text-[var(--color-text)] transition-opacity hover:opacity-90 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--color-focus)] sm:text-base"
          >
            <StudyBuddyLogo size={28} showWordmark showParentBrand />
          </Link>

          <nav
            aria-label="Primary navigation"
            className="hidden items-center gap-1 lg:flex"
          >
            {PRIMARY_NAV_LINKS.map((item) => (
              <Link
                key={item.href}
                href={item.href}
                className="inline-flex min-h-11 items-center rounded-[var(--radius-md)] px-3 py-2 text-sm font-medium whitespace-nowrap text-[var(--color-text-muted)] transition-colors hover:bg-[var(--color-surface-raised)] hover:text-[var(--color-text)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--color-focus)] motion-reduce:transition-none"
              >
                {item.label}
              </Link>
            ))}
          </nav>

          <div className="flex shrink-0 items-center gap-2">
            <button
              type="button"
              onClick={handleToggleTheme}
              aria-label={isDark ? 'Switch to light theme' : 'Switch to dark theme'}
              aria-pressed={isDark}
              title={isDark ? 'Light mode' : 'Dark mode'}
              className="inline-flex min-h-11 min-w-11 shrink-0 items-center justify-center rounded-[var(--radius-md)] border border-[var(--color-border)] bg-[var(--color-surface)] text-[var(--color-text)] transition-colors hover:bg-[var(--color-surface-raised)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--color-focus)] motion-reduce:transition-none"
            >
              {isDark ? (
                <Sun className="h-4 w-4" aria-hidden="true" />
              ) : (
                <Moon className="h-4 w-4" aria-hidden="true" />
              )}
            </button>

            <Link
              href="/auth/sign-in"
              className="hidden min-h-11 shrink-0 items-center rounded-[var(--radius-md)] border border-[var(--color-border)] bg-[var(--color-surface)] px-3.5 py-2 text-sm font-medium whitespace-nowrap text-[var(--color-text)] transition-colors hover:bg-[var(--color-surface-raised)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--color-focus)] sm:inline-flex motion-reduce:transition-none"
            >
              Sign in
            </Link>

            <div className="hidden lg:inline-flex">
              {demoEnabled ? (
                <DemoLaunchButton
                  personaId="independent_learner"
                  label="Try Live Demo"
                  variant="compact"
                />
              ) : (
                <Link
                  href="/app"
                  className="inline-flex min-h-11 shrink-0 items-center justify-center rounded-[var(--radius-md)] bg-[var(--color-brand-primary)] px-4 py-2 text-sm font-semibold whitespace-nowrap text-[var(--color-brand-primary-fg)] shadow-[var(--shadow-sm)] transition-opacity hover:opacity-95 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--color-focus)] motion-reduce:transition-none"
                >
                  Open Workspace
                </Link>
              )}
            </div>

            <button
              type="button"
              onClick={() => setMobileMenuOpen(true)}
              aria-expanded={mobileMenuOpen}
              aria-controls="public-mobile-nav"
              aria-label="Open navigation menu"
              className="inline-flex min-h-11 min-w-11 shrink-0 items-center justify-center rounded-[var(--radius-md)] border border-[var(--color-border)] bg-[var(--color-surface)] text-[var(--color-text)] transition-colors hover:bg-[var(--color-surface-raised)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--color-focus)] lg:hidden motion-reduce:transition-none"
            >
              <Menu className="h-5 w-5" aria-hidden="true" />
            </button>
          </div>
        </div>
      </header>

      <Drawer
        open={mobileMenuOpen}
        onClose={() => setMobileMenuOpen(false)}
        side="right"
        title="Study Buddy"
        description="Structured learning and assessment by DD oodle."
      >
        <nav
          id="public-mobile-nav"
          aria-label="Mobile navigation"
          className="flex flex-col gap-1"
        >
          {PRIMARY_NAV_LINKS.map((item) => (
            <Link
              key={item.href}
              href={item.href}
              onClick={() => setMobileMenuOpen(false)}
              className="flex min-h-11 items-center rounded-[var(--radius-md)] px-3 py-2.5 text-base font-medium text-[var(--color-text)] transition-colors hover:bg-[var(--color-surface-raised)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--color-focus)] motion-reduce:transition-none"
            >
              {item.label}
            </Link>
          ))}

          <div className="my-3 border-t border-[var(--color-divider)]" />

          <Link
            href="/auth/sign-in"
            onClick={() => setMobileMenuOpen(false)}
            className="flex min-h-11 items-center justify-center rounded-[var(--radius-md)] border border-[var(--color-border)] bg-[var(--color-surface)] px-4 py-2.5 text-sm font-semibold text-[var(--color-text)] transition-colors hover:bg-[var(--color-surface-raised)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--color-focus)] motion-reduce:transition-none"
          >
            Sign in
          </Link>

          <div className="mt-2">
            {demoEnabled ? (
              <DemoLaunchButton
                personaId="independent_learner"
                label="Try Live Demo"
                variant="primary"
                fullWidth
                onLaunched={() => setMobileMenuOpen(false)}
              />
            ) : (
              <Link
                href="/app"
                onClick={() => setMobileMenuOpen(false)}
                className="flex min-h-11 w-full items-center justify-center rounded-[var(--radius-md)] bg-[var(--color-brand-primary)] px-4 py-2.5 text-sm font-semibold text-[var(--color-brand-primary-fg)] transition-opacity hover:opacity-95 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--color-focus)] motion-reduce:transition-none"
              >
                Open Workspace
              </Link>
            )}
          </div>
        </nav>
      </Drawer>
    </>
  );
}
