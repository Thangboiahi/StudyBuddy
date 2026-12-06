import type { Metadata } from 'next';
import Link from 'next/link';
import { CheckCircle2, Info } from 'lucide-react';
import { DemoLaunchButton } from '@/components/demo/DemoLaunchButton';
import { PricingFaqAccordion } from '@/components/public';
import { isPublicDemoModeEnabled } from '@/lib/env/public';

export const metadata: Metadata = {
  title: 'Pricing & Packaging — Study Buddy by DD oodle',
  description:
    'Transparent launch packaging structure for Independent Learners, Learner Plus, Edu-Creators, and Institutions — keeping zero-credit external AI prompts separate from paid entitlements.',
};

const PACKAGING_TIERS = [
  {
    name: 'Independent Learner',
    tierLabel: 'Core — Free',
    highlight: true,
    summary:
      'Everything a self-directed student needs to plan syllabuses, take practice drills, and retain lifetime ownership.',
    included: [
      'Personal syllabuses, study plans, goals, notes & bookmarks',
      'Unlimited Zero-Credit External-AI Prompt Studio & JSON Import',
      'Error Notebook & personal practice history',
      'Free community syllabuses & public practice packs',
    ],
  },
  {
    name: 'Learner Plus',
    tierLabel: 'Optional Add-On',
    highlight: false,
    summary:
      'Optional metered integrated Study Buddy AI assistance and higher storage limits — add paid creator bundles individually anytime.',
    included: [
      'Metered integrated Study Buddy AI study & rubric assistance',
      'Extended file & resource library storage capacity',
      'Individual creator marketplace bundle unlocks (pay per item)',
      'Zero impact on core zero-credit External-AI Prompt Studio',
    ],
  },
  {
    name: 'Edu-Creator Studio',
    tierLabel: 'Creator Packaging',
    highlight: false,
    summary:
      'Dedicated storefront and authoring workflow for independent teachers, mentors, and educational publishers.',
    included: [
      'Verified creator storefront & versioned syllabus publishing',
      'Reusable multi-type question banks & locked mock test series',
      'Strict per-item access control on paid bundles',
      'Transparent revenue ledger & payout settlement history',
    ],
  },
  {
    name: 'Institutions & Developer API',
    tierLabel: 'Custom',
    highlight: false,
    summary:
      'Multi-cohort academic operations, regional residency controls, and versioned API access for schools and DD-oodle partners.',
    included: [
      'Multi-cohort memberships with selective non-broadcast notices',
      'Human-first evaluation workflows & consented guardian views',
      'Regional data residency & learner-preserving cohort archival',
      'Metered /api/v1 REST API, OAuth2 PKCE, SDKs & signed webhooks',
    ],
  },
] as const;

const SEPARATION_MATRIX = [
  {
    surface: 'External-AI Prompt Studio & JSON Import',
    mechanism: '0 credits',
    detail:
      'Copy structured prompts for ChatGPT, Gemini, or Claude and validate JSON drafts at zero platform credit cost.',
  },
  {
    surface: 'Creator Syllabuses, Test Series & Bundles',
    mechanism: 'Access Entitlements',
    detail:
      'Granted strictly per item or subscription bundle — never consumed by AI prompts or granted transitively across unrelated items.',
  },
  {
    surface: 'Optional Integrated Study Buddy AI',
    mechanism: 'Metered AI Credits',
    detail:
      'Explicitly metered integrated inference allowance, cleanly decoupled from marketplace content purchases.',
  },
  {
    surface: 'Partner REST API & Webhooks',
    mechanism: 'API Quotas',
    detail:
      'Per-app rate limits and monthly request quotas isolated from learner and creator entitlements.',
  },
] as const;

export default function PricingPage() {
  const demoEnabled = isPublicDemoModeEnabled();

  return (
    <main className="bg-[var(--color-bg)]">
      {/* Header + Transparent Launch Notice */}
      <section className="border-b border-[var(--color-divider)] bg-[var(--color-surface)] py-12 sm:py-16">
        <div className="mx-auto w-full max-w-7xl px-4 sm:px-6 lg:px-8">
          <div className="max-w-3xl">
            <p className="text-sm font-semibold text-[var(--color-brand-primary-ink)]">
              Transparent packaging
            </p>
            <h1 className="mt-2 text-3xl font-bold tracking-tight text-[var(--color-text)] sm:text-4xl lg:text-[2.65rem] lg:leading-[1.12]">
              Clear tiers with zero hidden AI credit traps
            </h1>
            <p className="mt-4 text-base leading-7 text-[var(--color-text-muted)] sm:text-lg">
              Core study planning, personal notes, and External-AI Prompt Studio
              workflows stay free and un-metered. Paid bundles, optional
              integrated AI, and API quotas remain strictly separate.
            </p>
          </div>

          <div
            role="note"
            className="mt-7 flex items-start gap-3 rounded-[var(--radius-lg)] border border-[var(--color-info)]/40 bg-[var(--color-info-subtle)] px-4 py-3.5 text-sm text-[var(--color-info-ink)]"
          >
            <Info className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
            <p>
              <strong>Launch Packaging Preview</strong> — Final regional pricing
              published at general availability. Explore all 8 role workflows
              free right now in Interactive Demo Mode.
            </p>
          </div>
        </div>
      </section>

      {/* 4 Packaging Tiers */}
      <section className="border-b border-[var(--color-divider)] py-12 sm:py-16">
        <div className="mx-auto w-full max-w-7xl px-4 sm:px-6 lg:px-8">
          <div className="grid grid-cols-1 gap-5 md:grid-cols-2 lg:grid-cols-4">
            {PACKAGING_TIERS.map((tier) => (
              <article
                key={tier.name}
                className={
                  tier.highlight
                    ? 'flex flex-col justify-between rounded-[var(--radius-lg)] border-2 border-[var(--color-brand-primary)] bg-[var(--color-surface)] p-6 shadow-[var(--shadow-md)]'
                    : 'flex flex-col justify-between rounded-[var(--radius-lg)] border border-[var(--color-border)] bg-[var(--color-surface)] p-6 shadow-[var(--shadow-sm)]'
                }
              >
                <div>
                  <span
                    className={
                      tier.highlight
                        ? 'inline-flex rounded-[var(--radius-sm)] bg-[var(--color-brand-primary-subtle)] px-2.5 py-0.5 text-xs font-semibold text-[var(--color-brand-primary-ink)]'
                        : 'inline-flex rounded-[var(--radius-sm)] border border-[var(--color-border)] bg-[var(--color-surface-raised)] px-2.5 py-0.5 text-xs font-semibold text-[var(--color-text-muted)]'
                    }
                  >
                    {tier.tierLabel}
                  </span>
                  <h2 className="mt-3 text-lg font-bold text-[var(--color-text)]">
                    {tier.name}
                  </h2>
                  <p className="mt-2 text-sm leading-6 text-[var(--color-text-muted)]">
                    {tier.summary}
                  </p>
                  <ul className="mt-5 space-y-2.5 border-t border-[var(--color-divider)] pt-4">
                    {tier.included.map((point) => (
                      <li
                        key={point}
                        className="flex items-start gap-2 text-xs leading-5 text-[var(--color-text)] sm:text-sm"
                      >
                        <CheckCircle2
                          className="mt-0.5 h-4 w-4 shrink-0 text-[var(--color-brand-secondary-ink)]"
                          aria-hidden="true"
                        />
                        <span>{point}</span>
                      </li>
                    ))}
                  </ul>
                </div>

                <div className="mt-6 pt-2">
                  {demoEnabled ? (
                    <DemoLaunchButton
                      personaId={
                        tier.name === 'Edu-Creator Studio'
                          ? 'creator'
                          : tier.name === 'Institutions & Developer API'
                            ? 'institution_admin'
                            : 'independent_learner'
                      }
                      label="Explore in Live Demo"
                      variant={tier.highlight ? 'primary' : 'secondary'}
                      fullWidth
                    />
                  ) : (
                    <Link
                      href="/auth/sign-in"
                      className="flex min-h-11 w-full items-center justify-center rounded-[var(--radius-md)] border border-[var(--color-border)] bg-[var(--color-bg)] px-4 py-2 text-sm font-semibold text-[var(--color-text)] transition-colors hover:bg-[var(--color-surface-raised)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--color-focus)] motion-reduce:transition-none"
                    >
                      Get Started
                    </Link>
                  )}
                </div>
              </article>
            ))}
          </div>
        </div>
      </section>

      {/* Credits & Entitlements Separation Matrix */}
      <section
        id="credits-matrix"
        aria-labelledby="credits-matrix-heading"
        className="border-b border-[var(--color-divider)] bg-[var(--color-surface)] py-12 sm:py-16"
      >
        <div className="mx-auto w-full max-w-7xl px-4 sm:px-6 lg:px-8">
          <div className="max-w-2xl">
            <h2
              id="credits-matrix-heading"
              className="text-2xl font-bold tracking-tight text-[var(--color-text)] sm:text-3xl"
            >
              How Credits &amp; Entitlements Stay Separate
            </h2>
            <p className="mt-3 text-base leading-7 text-[var(--color-text-muted)]">
              Content access, external prompts, integrated AI, and partner API
              calls each follow their own transparent boundary.
            </p>
          </div>

          <div className="mt-8 grid grid-cols-1 gap-4 md:grid-cols-2">
            {SEPARATION_MATRIX.map((row) => (
              <div
                key={row.surface}
                className="rounded-[var(--radius-lg)] border border-[var(--color-border)] bg-[var(--color-bg)] p-5 shadow-[var(--shadow-sm)]"
              >
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <h3 className="text-base font-semibold text-[var(--color-text)]">
                    {row.surface}
                  </h3>
                  <span className="rounded-[var(--radius-sm)] bg-[var(--color-brand-secondary-subtle)] px-2.5 py-0.5 font-mono text-xs font-semibold text-[var(--color-brand-secondary-ink)]">
                    {row.mechanism}
                  </span>
                </div>
                <p className="mt-2 text-sm leading-6 text-[var(--color-text-muted)]">
                  {row.detail}
                </p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* Interactive FAQ Accordion */}
      <section
        id="pricing-questions"
        aria-labelledby="pricing-questions-heading"
        className="py-12 sm:py-16"
      >
        <div className="mx-auto w-full max-w-4xl px-4 sm:px-6 lg:px-8">
          <h2
            id="pricing-questions-heading"
            className="text-2xl font-bold tracking-tight text-[var(--color-text)] sm:text-3xl"
          >
            Packaging &amp; ownership questions
          </h2>
          <div className="mt-6">
            <PricingFaqAccordion />
          </div>
        </div>
      </section>
    </main>
  );
}
