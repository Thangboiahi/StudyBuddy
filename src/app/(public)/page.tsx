import Link from 'next/link';
import { ArrowRight, Layers, Palette, ShieldCheck, Users } from 'lucide-react';
import { DemoLaunchButton } from '@/components/demo/DemoLaunchButton';
import { ThemeQuickSwitcher } from '@/components/theme/ThemeQuickSwitcher';

const FOUNDATION_PILLARS = [
  {
    title: 'Universal Learner Account',
    description:
      'One personal account supporting concurrent learner, educator, creator, guardian, developer, and institution roles without losing personal data ownership.',
    icon: Users,
    accentToken: 'var(--color-brand-primary-ink)',
    subtleToken: 'var(--color-brand-primary-subtle)',
  },
  {
    title: 'Server-Enforced Boundaries',
    description:
      'Isolated public and protected route groups backed by fail-closed server-side session and tenant guards.',
    icon: ShieldCheck,
    accentToken: 'var(--color-brand-secondary-ink)',
    subtleToken: 'var(--color-brand-secondary-subtle)',
  },
  {
    title: 'Three-Channel Design System',
    description:
      'Clean separation between UI routes, domain logic, and configurable three-primary-colour semantic tokens validated for WCAG 2.2 AA contrast.',
    icon: Layers,
    accentToken: 'var(--color-brand-accent-ink)',
    subtleToken: 'var(--color-brand-accent-subtle)',
  },
] as const;

const PROTECTED_WORKSPACE_STUBS = [
  { href: '/app', label: 'Learner (/app)' },
  { href: '/institution', label: 'Institution (/institution)' },
  { href: '/creator', label: 'Creator (/creator)' },
  { href: '/admin', label: 'Platform Admin (/admin)' },
] as const;

export default function PublicLandingPage() {
  return (
    <main className="mx-auto w-full max-w-5xl px-4 py-10 sm:px-6 sm:py-16">
      <section aria-labelledby="hero-heading" className="max-w-3xl">
        <p className="text-xs font-semibold tracking-wider text-[var(--color-text-muted)] uppercase">
          Study Buddy · by DD oodle
        </p>
        <h1
          id="hero-heading"
          className="mt-3 text-3xl font-bold tracking-tight text-[var(--color-text)] sm:text-5xl"
        >
          Study Buddy — your universal learning workspace, built on strict ownership boundaries.
        </h1>
        <p className="mt-4 text-base leading-7 text-[var(--color-text-muted)] sm:text-lg">
          Study Buddy is an independent learner platform by DD oodle designed
          for structured study planning, zero-credit external AI prompt
          workflows, assessments, and optional institutional collaboration under
          one account.
        </p>

        <div className="mt-8 flex flex-wrap gap-3">
          <DemoLaunchButton />

          <Link
            href="/app"
            className="inline-flex min-h-11 items-center justify-center gap-2 rounded-lg px-5 py-2.5 text-sm font-semibold whitespace-nowrap transition-opacity hover:opacity-95"
            style={{
              backgroundColor: 'var(--color-brand-primary)',
              color: 'var(--color-brand-primary-fg)',
            }}
          >
            <span>Open Learner Workspace</span>
            <ArrowRight className="h-4 w-4" aria-hidden="true" />
          </Link>

          <Link
            href="/theme"
            className="inline-flex min-h-11 items-center justify-center gap-2 rounded-lg border border-[var(--color-border)] bg-[var(--color-surface)] px-5 py-2.5 text-sm font-medium whitespace-nowrap text-[var(--color-text)] transition-colors hover:bg-[var(--color-surface-raised)]"
          >
            <Palette
              className="h-4 w-4 text-[var(--color-brand-secondary-ink)]"
              aria-hidden="true"
            />
            <span>Open Theme Studio</span>
          </Link>
        </div>
      </section>

      <div className="mt-12">
        <ThemeQuickSwitcher />
      </div>

      <section
        aria-labelledby="pillars-heading"
        className="mt-12 border-t border-[var(--color-divider)] pt-10"
      >
        <h2
          id="pillars-heading"
          className="text-lg font-semibold tracking-tight text-[var(--color-text)]"
        >
          Architectural Foundation
        </h2>
        <div className="mt-6 grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {FOUNDATION_PILLARS.map((pillar) => {
            const Icon = pillar.icon;
            return (
              <article
                key={pillar.title}
                className="rounded-xl border border-[var(--color-border)] bg-[var(--color-surface)] p-5 shadow-[var(--shadow-sm)]"
              >
                <div
                  className="inline-flex h-10 w-10 items-center justify-center rounded-lg border border-[var(--color-border)]"
                  style={{
                    backgroundColor: pillar.subtleToken,
                    color: pillar.accentToken,
                  }}
                >
                  <Icon className="h-5 w-5" aria-hidden="true" />
                </div>
                <h3 className="mt-4 text-base font-semibold text-[var(--color-text)]">
                  {pillar.title}
                </h3>
                <p className="mt-2 text-sm leading-6 text-[var(--color-text-muted)]">
                  {pillar.description}
                </p>
              </article>
            );
          })}
        </div>
      </section>

      <section
        aria-labelledby="boundaries-heading"
        className="mt-12 rounded-xl border border-[var(--color-border)] bg-[var(--color-surface)] p-6 shadow-[var(--shadow-sm)]"
      >
        <h2
          id="boundaries-heading"
          className="text-base font-semibold text-[var(--color-text)]"
        >
          Protected Route-Group Boundaries
        </h2>
        <p className="mt-2 text-sm leading-6 text-[var(--color-text-muted)]">
          Each workspace route group runs its own server-side session guard and
          fails closed before rendering protected content.
        </p>
        <ul className="mt-4 flex flex-wrap gap-2">
          {PROTECTED_WORKSPACE_STUBS.map((stub) => (
            <li key={stub.href}>
              <Link
                href={stub.href}
                className="inline-flex min-h-11 items-center rounded-lg border border-[var(--color-border)] bg-[var(--color-surface-raised)] px-3.5 py-2 text-sm font-medium text-[var(--color-text)] transition-colors hover:bg-[var(--color-bg)]"
              >
                {stub.label}
              </Link>
            </li>
          ))}
        </ul>
      </section>
    </main>
  );
}
