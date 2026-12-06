import type { Metadata } from 'next';
import Link from 'next/link';
import { ArrowRight } from 'lucide-react';
import { DemoLaunchButton } from '@/components/demo/DemoLaunchButton';
import { FeaturesExplorer } from '@/components/public';
import { isPublicDemoModeEnabled } from '@/lib/env/public';

export const metadata: Metadata = {
  title: 'Features — Study Buddy by DD oodle',
  description:
    'Explore syllabus trees, living personal study plans, zero-credit external AI Prompt Studio, immutable timed exams, creator marketplace bundles, and developer APIs.',
};

export default function FeaturesPage() {
  const demoEnabled = isPublicDemoModeEnabled();

  return (
    <main className="bg-[var(--color-bg)]">
      {/* Page Hero */}
      <section className="border-b border-[var(--color-divider)] bg-[var(--color-surface)] py-12 sm:py-16">
        <div className="mx-auto w-full max-w-7xl px-4 sm:px-6 lg:px-8">
          <div className="max-w-3xl">
            <p className="text-sm font-semibold text-[var(--color-brand-primary-ink)]">
              Platform capabilities
            </p>
            <h1 className="mt-2 text-3xl font-bold tracking-tight text-[var(--color-text)] sm:text-4xl lg:text-[2.65rem] lg:leading-[1.12]">
              Every module built to work independently — and stronger together
            </h1>
            <p className="mt-4 text-base leading-7 text-[var(--color-text-muted)] sm:text-lg">
              Organise syllabuses, build living schedules, run zero-credit
              external AI imports, deliver locked timed assessments, and extend
              across cohorts or partner apps without giving up personal
              ownership.
            </p>
          </div>
        </div>
      </section>

      {/* Interactive 4-Pillar Deep Dive */}
      <section className="py-12 sm:py-16">
        <div className="mx-auto w-full max-w-7xl px-4 sm:px-6 lg:px-8">
          <FeaturesExplorer />
        </div>
      </section>

      {/* Closing CTA */}
      <section className="border-t border-[var(--color-divider)] bg-[var(--color-surface)] py-12 sm:py-16">
        <div className="mx-auto flex w-full max-w-5xl flex-col items-center rounded-[var(--radius-lg)] border border-[var(--color-border)] bg-[var(--color-bg)] px-6 py-10 text-center shadow-[var(--shadow-sm)] sm:px-10">
          <h2 className="text-2xl font-bold tracking-tight text-[var(--color-text)] sm:text-3xl">
            See every pillar inside the live workspace
          </h2>
          <p className="mt-3 max-w-xl text-sm leading-6 text-[var(--color-text-muted)] sm:text-base">
            Launch Maya Sen&apos;s workspace in one click or walk through the
            5-step self-guided product tour.
          </p>
          <div className="mt-7 flex flex-wrap items-center justify-center gap-3">
            {demoEnabled ? (
              <DemoLaunchButton
                personaId="independent_learner"
                label="Launch Demo as Maya Sen"
                variant="primary"
              />
            ) : null}
            <Link
              href="/tour"
              className="inline-flex min-h-11 items-center gap-2 rounded-[var(--radius-md)] border border-[var(--color-border)] bg-[var(--color-surface)] px-5 py-2.5 text-sm font-semibold text-[var(--color-text)] transition-colors hover:bg-[var(--color-surface-raised)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--color-focus)] motion-reduce:transition-none"
            >
              <span>Take the Interactive Tour</span>
              <ArrowRight className="h-4 w-4" aria-hidden="true" />
            </Link>
            <Link
              href="/auth/sign-in"
              className="inline-flex min-h-11 items-center rounded-[var(--radius-md)] border border-[var(--color-border)] bg-[var(--color-surface)] px-5 py-2.5 text-sm font-semibold text-[var(--color-text)] transition-colors hover:bg-[var(--color-surface-raised)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--color-focus)] motion-reduce:transition-none"
            >
              Sign In
            </Link>
          </div>
        </div>
      </section>
    </main>
  );
}
