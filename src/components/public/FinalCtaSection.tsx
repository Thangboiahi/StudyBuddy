import Link from 'next/link';
import { ArrowRight } from 'lucide-react';
import { DemoLaunchButton } from '@/components/demo/DemoLaunchButton';
import { isPublicDemoModeEnabled } from '@/lib/env/public';

export function FinalCtaSection() {
  const demoEnabled = isPublicDemoModeEnabled();

  return (
    <section
      aria-labelledby="final-cta-heading"
      className="bg-[var(--color-surface)] py-14 sm:py-20"
    >
      <div className="mx-auto w-full max-w-5xl px-4 sm:px-6 lg:px-8">
        <div className="overflow-hidden rounded-[var(--radius-lg)] border border-[var(--color-border)] bg-[var(--color-bg)] shadow-[var(--shadow-md)]">
          {/* Subtle 3-channel brand signature bar */}
          <div className="grid h-1.5 w-full grid-cols-3" aria-hidden="true">
            <span className="bg-[var(--color-brand-primary)]" />
            <span className="bg-[var(--color-brand-secondary)]" />
            <span className="bg-[var(--color-brand-accent)]" />
          </div>

          <div className="px-6 py-10 text-center sm:px-10 sm:py-14">
            <h2
              id="final-cta-heading"
              className="mx-auto max-w-2xl text-2xl font-bold tracking-tight text-[var(--color-text)] sm:text-3xl"
            >
              Ready to build a calmer, accountable study system?
            </h2>
            <p className="mx-auto mt-3 max-w-xl text-base leading-7 text-[var(--color-text-muted)]">
              Explore Study Buddy live across all eight roles in the sandbox or
              sign in with your universal account.
            </p>

            <div className="mt-8 flex flex-wrap items-center justify-center gap-3">
              {demoEnabled ? (
                <DemoLaunchButton
                  personaId="independent_learner"
                  label="Launch Interactive Demo"
                  variant="primary"
                />
              ) : null}

              <Link
                href="/auth/sign-in"
                className="inline-flex min-h-11 items-center justify-center gap-2 rounded-[var(--radius-md)] border border-[var(--color-border)] bg-[var(--color-surface)] px-5 py-2.5 text-sm font-semibold whitespace-nowrap text-[var(--color-text)] transition-colors hover:bg-[var(--color-surface-raised)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--color-focus)] motion-reduce:transition-none"
              >
                <span>Sign In to Study Buddy</span>
                <ArrowRight className="h-4 w-4" aria-hidden="true" />
              </Link>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
