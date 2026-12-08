import Link from 'next/link';
import { ArrowRight, Check } from 'lucide-react';
import { DemoLaunchButton } from '@/components/demo/DemoLaunchButton';
import { isPublicDemoModeEnabled } from '@/lib/env/public';
import { HeroWorkspacePreview } from './HeroWorkspacePreview';

const PROOF_ITEMS = [
  'Use your own AI tools for free (0 credits)',
  'Your study plan stays yours',
  'One account for school, self-study & teaching',
  'Practice exams that turn mistakes into daily revision',
] as const;

export function HeroSection() {
  const demoEnabled = isPublicDemoModeEnabled();

  return (
    <section
      aria-labelledby="hero-heading"
      className="border-b border-[var(--color-divider)] bg-[var(--color-bg)]"
    >
      <div className="mx-auto grid w-full max-w-7xl grid-cols-1 items-center gap-10 px-4 py-12 sm:px-6 sm:py-16 lg:grid-cols-12 lg:gap-12 lg:px-8 lg:py-20">
        <div className="lg:col-span-5">
          <p className="inline-flex items-center gap-2 rounded-full border border-[var(--color-border)] bg-[var(--color-surface)] px-3 py-1 text-xs font-medium text-[var(--color-text-muted)] shadow-[var(--shadow-sm)]">
            <span
              className="h-2 w-2 rounded-full bg-[var(--color-brand-primary)]"
              aria-hidden="true"
            />
            <span>Built by DD oodle</span>
          </p>

          <h1
            id="hero-heading"
            className="mt-5 text-3xl font-bold tracking-tight text-[var(--color-text)] sm:text-4xl lg:text-[2.75rem] lg:leading-[1.12]"
          >
            Plan smarter, master weak spots, and own your entire learning
            journey.
          </h1>

          <p className="mt-5 max-w-xl text-base leading-7 text-[var(--color-text-muted)] sm:text-lg">
            Organise syllabuses, build living study schedules, and practice with
            realistic timed exams that turn every mistake into targeted revision.
            Collaborate with schools, coaching cohorts, and edu-creators under
            one universal account that never surrenders your personal history.
          </p>

          <div className="mt-8 flex flex-wrap items-center gap-3">
            {demoEnabled ? (
              <>
                <DemoLaunchButton
                  personaId="independent_learner"
                  label="Launch Interactive Demo"
                  variant="primary"
                />
                <Link
                  href="/auth/sign-in"
                  className="inline-flex min-h-11 items-center justify-center gap-2 rounded-[var(--radius-md)] border border-[var(--color-border)] bg-[var(--color-surface)] px-5 py-2.5 text-sm font-semibold whitespace-nowrap text-[var(--color-text)] transition-colors hover:bg-[var(--color-surface-raised)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--color-focus)] motion-reduce:transition-none"
                >
                  <span>Sign In / Create Account</span>
                </Link>
              </>
            ) : (
              <>
                <Link
                  href="/auth/sign-in"
                  className="inline-flex min-h-11 items-center justify-center gap-2 rounded-[var(--radius-md)] bg-[var(--color-brand-primary)] px-5 py-2.5 text-sm font-semibold whitespace-nowrap text-[var(--color-brand-primary-fg)] shadow-[var(--shadow-sm)] transition-opacity hover:opacity-95 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--color-focus)] motion-reduce:transition-none"
                >
                  <span>Get Started / Sign In</span>
                  <ArrowRight className="h-4 w-4" aria-hidden="true" />
                </Link>
                <Link
                  href="/#capabilities"
                  className="inline-flex min-h-11 items-center justify-center rounded-[var(--radius-md)] border border-[var(--color-border)] bg-[var(--color-surface)] px-5 py-2.5 text-sm font-semibold whitespace-nowrap text-[var(--color-text)] transition-colors hover:bg-[var(--color-surface-raised)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--color-focus)] motion-reduce:transition-none"
                >
                  Explore Platform
                </Link>
              </>
            )}
          </div>

          {demoEnabled ? (
            <p className="mt-3 text-xs text-[var(--color-text-muted)]">
              No account needed in demo — switch across 8 live roles anytime.
            </p>
          ) : null}

          <ul
            aria-label="Core platform guarantees"
            className="mt-8 grid grid-cols-1 gap-2.5 border-t border-[var(--color-divider)] pt-6 sm:grid-cols-2"
          >
            {PROOF_ITEMS.map((item) => (
              <li
                key={item}
                className="flex items-center gap-2 text-xs font-medium text-[var(--color-text)] sm:text-sm"
              >
                <span className="inline-flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-[var(--color-brand-secondary-subtle)] text-[var(--color-brand-secondary-ink)]">
                  <Check className="h-3 w-3" aria-hidden="true" />
                </span>
                <span>{item}</span>
              </li>
            ))}
          </ul>
        </div>

        <div className="lg:col-span-7">
          <HeroWorkspacePreview />
        </div>
      </div>
    </section>
  );
}
