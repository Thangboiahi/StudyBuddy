import type { Metadata } from 'next';
import Link from 'next/link';
import {
  ArrowRight,
  BookOpenCheck,
  CheckCircle2,
  Coins,
  Layers,
  Lock,
  ShieldCheck,
} from 'lucide-react';
import { DemoLaunchButton } from '@/components/demo/DemoLaunchButton';
import { isPublicDemoModeEnabled } from '@/lib/env/public';

export const metadata: Metadata = {
  title: 'For Creators — Study Buddy by DD oodle',
  description:
    'Publish structured syllabuses, mock test series, and study plans with clear ownership, strict per-item entitlement isolation, and transparent revenue tracking.',
};

const CREATOR_LIFECYCLE = [
  {
    step: '01',
    title: 'Author Reusable Assets',
    description:
      'Build verified topic trees, attach resources once across multiple courses, and curate multi-format question banks.',
    icon: BookOpenCheck,
  },
  {
    step: '02',
    title: 'Package Test Series & Plans',
    description:
      'Combine syllabuses, locked timed mock series, and study plans into clear marketplace bundles with versioned updates.',
    icon: Layers,
  },
  {
    step: '03',
    title: 'Per-Item Entitlement Isolation',
    description:
      'Unlocking one pack never leaks unrelated paid bundles, and refunds or cancellations revoke protected access immediately.',
    icon: ShieldCheck,
  },
  {
    step: '04',
    title: 'Transparent Payout Ledger',
    description:
      'Review immutable double-entry sales, coupon discounts, and settlement balances in your dedicated Creator Studio.',
    icon: Coins,
  },
] as const;

export default function ForCreatorsPage() {
  const demoEnabled = isPublicDemoModeEnabled();

  return (
    <main className="bg-[var(--color-bg)]">
      {/* Hero */}
      <section className="border-b border-[var(--color-divider)] bg-[var(--color-surface)] py-12 sm:py-16">
        <div className="mx-auto grid w-full max-w-7xl grid-cols-1 items-center gap-10 px-4 sm:px-6 lg:grid-cols-12 lg:px-8">
          <div className="lg:col-span-7">
            <p className="text-sm font-semibold text-[var(--color-brand-accent-ink)]">
              For educators, mentors &amp; publishers
            </p>
            <h1 className="mt-2 text-3xl font-bold tracking-tight text-[var(--color-text)] sm:text-4xl lg:text-[2.65rem] lg:leading-[1.12]">
              Publish structured syllabuses, mock test series, and study plans
              with clear ownership and per-item access control.
            </h1>
            <p className="mt-4 max-w-2xl text-base leading-7 text-[var(--color-text-muted)] sm:text-lg">
              Turn your domain expertise into verifiable learning packs.
              Learners derive personal schedules from your plans without losing
              their edits, while paid test banks stay cleanly gated.
            </p>

            <div className="mt-8 flex flex-wrap items-center gap-3">
              {demoEnabled ? (
                <DemoLaunchButton
                  personaId="creator"
                  label="Try as Edu-Creator (Devika Nair)"
                  variant="primary"
                />
              ) : null}
              <Link
                href="/auth/sign-in"
                className="inline-flex min-h-11 items-center gap-2 rounded-[var(--radius-md)] border border-[var(--color-border)] bg-[var(--color-surface)] px-5 py-2.5 text-sm font-semibold text-[var(--color-text)] transition-colors hover:bg-[var(--color-surface-raised)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--color-focus)] motion-reduce:transition-none"
              >
                <span>Open Creator Sign In</span>
                <ArrowRight className="h-4 w-4" aria-hidden="true" />
              </Link>
            </div>
          </div>

          {/* Creator Studio Preview Card */}
          <div className="lg:col-span-5">
            <div className="overflow-hidden rounded-[var(--radius-lg)] border border-[var(--color-border)] bg-[var(--color-bg)] shadow-[var(--shadow-sm)]">
              <div className="flex items-center justify-between border-b border-[var(--color-divider)] bg-[var(--color-surface-raised)] px-4 py-3">
                <span className="text-xs font-semibold text-[var(--color-text)]">
                  Devika Nair · Creator Studio
                </span>
                <span className="inline-flex items-center gap-1 rounded-[var(--radius-sm)] bg-[var(--color-success-subtle)] px-2 py-0.5 text-xs font-medium text-[var(--color-success-ink)]">
                  Verified creator
                </span>
              </div>
              <div className="divide-y divide-[var(--color-divider)] p-4 text-xs sm:text-sm">
                <div className="flex items-center justify-between py-2.5">
                  <span className="font-medium text-[var(--color-text)]">
                    Published Syllabuses &amp; Test Packs
                  </span>
                  <span className="font-semibold text-[var(--color-brand-primary-ink)]">
                    Versioned
                  </span>
                </div>
                <div className="flex items-center justify-between py-2.5">
                  <span className="font-medium text-[var(--color-text)]">
                    Non-Transitive Access Control
                  </span>
                  <span className="inline-flex items-center gap-1 text-[var(--color-brand-secondary-ink)]">
                    <Lock className="h-3.5 w-3.5" aria-hidden="true" />
                    <span>Per-item gated</span>
                  </span>
                </div>
                <div className="flex items-center justify-between py-2.5">
                  <span className="font-medium text-[var(--color-text)]">
                    Revenue &amp; Payout Ledger
                  </span>
                  <span className="font-semibold text-[var(--color-text)]">
                    Double-entry audited
                  </span>
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* 4-Step Creator Studio Lifecycle */}
      <section className="py-12 sm:py-16">
        <div className="mx-auto w-full max-w-7xl px-4 sm:px-6 lg:px-8">
          <h2 className="text-2xl font-bold tracking-tight text-[var(--color-text)] sm:text-3xl">
            From structured draft to audited creator payouts
          </h2>
          <div className="mt-8 grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-4">
            {CREATOR_LIFECYCLE.map((item) => {
              const Icon = item.icon;
              return (
                <article
                  key={item.step}
                  className="flex flex-col rounded-[var(--radius-lg)] border border-[var(--color-border)] bg-[var(--color-surface)] p-6 shadow-[var(--shadow-sm)]"
                >
                  <div className="flex items-center justify-between">
                    <span className="inline-flex h-10 w-10 items-center justify-center rounded-[var(--radius-md)] bg-[var(--color-brand-accent-subtle)] text-[var(--color-brand-accent-ink)]">
                      <Icon className="h-5 w-5" aria-hidden="true" />
                    </span>
                    <span className="font-mono text-xs font-semibold text-[var(--color-text-muted)]">
                      {item.step}
                    </span>
                  </div>
                  <h3 className="mt-4 text-base font-bold text-[var(--color-text)]">
                    {item.title}
                  </h3>
                  <p className="mt-2 text-sm leading-6 text-[var(--color-text-muted)]">
                    {item.description}
                  </p>
                </article>
              );
            })}
          </div>

          <div className="mt-10 rounded-[var(--radius-lg)] border border-[var(--color-border)] bg-[var(--color-surface)] p-6 shadow-[var(--shadow-sm)]">
            <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
              <div className="flex items-start gap-3">
                <CheckCircle2
                  className="mt-0.5 h-5 w-5 shrink-0 text-[var(--color-brand-secondary-ink)]"
                  aria-hidden="true"
                />
                <div>
                  <h3 className="text-base font-semibold text-[var(--color-text)]">
                    Source updates never break subscriber schedules
                  </h3>
                  <p className="mt-1 text-sm text-[var(--color-text-muted)]">
                    Learners receive clean update proposals they can review and
                    merge without wiping completed blocks or personal notes.
                  </p>
                </div>
              </div>
              {demoEnabled ? (
                <DemoLaunchButton
                  personaId="creator"
                  label="Try as Edu-Creator (Devika Nair)"
                  variant="secondary"
                />
              ) : null}
            </div>
          </div>
        </div>
      </section>
    </main>
  );
}
