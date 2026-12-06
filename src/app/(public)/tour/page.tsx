import type { Metadata } from 'next';
import Link from 'next/link';
import { InteractiveProductTour } from '@/components/public';

export const metadata: Metadata = {
  title: 'Interactive Product Tour — Study Buddy by DD oodle',
  description:
    'Walk through Study Buddy in five self-guided steps: syllabus mapping, zero-credit AI prompts, immutable timed tests, human-first cohort grading, and marketplace publishing.',
};

export default function ProductTourPage() {
  return (
    <main className="bg-[var(--color-bg)] py-12 sm:py-16">
      <div className="mx-auto w-full max-w-7xl px-4 sm:px-6 lg:px-8">
        <div className="flex flex-col gap-4 border-b border-[var(--color-divider)] pb-8 sm:flex-row sm:items-end sm:justify-between">
          <div className="max-w-2xl">
            <p className="text-sm font-semibold text-[var(--color-brand-primary-ink)]">
              Self-guided walkthrough
            </p>
            <h1 className="mt-2 text-3xl font-bold tracking-tight text-[var(--color-text)] sm:text-4xl">
              Explore the complete Study Buddy loop in 5 steps
            </h1>
            <p className="mt-3 text-base leading-7 text-[var(--color-text-muted)]">
              Step through how independent learners, students, teachers,
              creators, and operators connect — and jump into any live role
              workspace whenever you want.
            </p>
          </div>

          <div className="flex flex-wrap gap-2">
            <Link
              href="/features"
              className="inline-flex min-h-11 items-center rounded-[var(--radius-md)] border border-[var(--color-border)] bg-[var(--color-surface)] px-4 py-2 text-sm font-medium text-[var(--color-text)] transition-colors hover:bg-[var(--color-surface-raised)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--color-focus)] motion-reduce:transition-none"
            >
              All Features
            </Link>
            <Link
              href="/pricing"
              className="inline-flex min-h-11 items-center rounded-[var(--radius-md)] border border-[var(--color-border)] bg-[var(--color-surface)] px-4 py-2 text-sm font-medium text-[var(--color-text)] transition-colors hover:bg-[var(--color-surface-raised)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--color-focus)] motion-reduce:transition-none"
            >
              View Packaging
            </Link>
          </div>
        </div>

        <div className="mt-8">
          <InteractiveProductTour />
        </div>
      </div>
    </main>
  );
}
