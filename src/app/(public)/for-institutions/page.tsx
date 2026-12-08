import type { Metadata } from 'next';
import Link from 'next/link';
import {
  ArrowRight,
  Building2,
  CheckCircle2,
  Lock,
  ShieldCheck,
  UserCheck,
} from 'lucide-react';
import { DemoLaunchButton } from '@/components/demo/DemoLaunchButton';
import { isPublicDemoModeEnabled } from '@/lib/env/public';

export const metadata: Metadata = {
  title: 'For Institutions — Study Buddy by DD oodle',
  description:
    'Institutional workflows that respect student ownership: selective cohort distributions, human-first grading, regional residency, and non-destructive learner offboarding.',
};

const INSTITUTION_OWNED_ITEMS = [
  'Batch & cohort rosters with scoped role inheritance',
  'Selective assignment and academic notice distributions',
  'Authorised teacher reports & descriptive evaluation queues',
  'Regional data residency policies and institutional cohort archival',
] as const;

const LEARNER_OWNED_ITEMS = [
  'Personal goals, reflections, and private study notes',
  'Personal derived study calendars never silently overwritten',
  'Self-initiated Error Notebook entries and mock practice history',
  'Universal account preserved intact even after graduation or leaving',
] as const;

export default function ForInstitutionsPage() {
  const demoEnabled = isPublicDemoModeEnabled();

  return (
    <main className="bg-[var(--color-bg)]">
      {/* Hero */}
      <section className="border-b border-[var(--color-divider)] bg-[var(--color-surface)] py-12 sm:py-16">
        <div className="mx-auto w-full max-w-7xl px-4 sm:px-6 lg:px-8">
          <div className="max-w-3xl">
            <p className="text-sm font-semibold text-[var(--color-brand-secondary-ink)]">
              For schools, colleges &amp; coaching academies
            </p>
            <h1 className="mt-2 text-3xl font-bold tracking-tight text-[var(--color-text)] sm:text-4xl lg:text-[2.65rem] lg:leading-[1.12]">
              Institutional workflows that respect student ownership.
            </h1>
            <p className="mt-4 text-base leading-7 text-[var(--color-text-muted)] sm:text-lg">
              Coordinate cohorts, distribute targeted assessments, and run
              human-first evaluations while keeping institutional administration
              strictly separated from each learner&apos;s private personal study
              records.
            </p>

            <div className="mt-8 flex flex-wrap items-center gap-3">
              {demoEnabled ? (
                <>
                  <DemoLaunchButton
                    personaId="teacher"
                    label="Try as Teacher (Dr. Kavita Rao)"
                    variant="primary"
                  />
                  <DemoLaunchButton
                    personaId="institution_admin"
                    label="Try as Institution Admin (Rohan Mehta)"
                    variant="secondary"
                  />
                </>
              ) : (
                <Link
                  href="/auth/sign-in"
                  className="inline-flex min-h-11 items-center gap-2 rounded-[var(--radius-md)] bg-[var(--color-brand-primary)] px-5 py-2.5 text-sm font-semibold text-[var(--color-brand-primary-fg)] transition-opacity hover:opacity-95 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--color-focus)] motion-reduce:transition-none"
                >
                  <span>Sign In for Institutional Access</span>
                  <ArrowRight className="h-4 w-4" aria-hidden="true" />
                </Link>
              )}
            </div>
          </div>
        </div>
      </section>

      {/* Architectural Separation Comparison */}
      <section
        aria-labelledby="separation-heading"
        className="border-b border-[var(--color-divider)] py-12 sm:py-16"
      >
        <div className="mx-auto w-full max-w-7xl px-4 sm:px-6 lg:px-8">
          <div className="max-w-2xl">
            <h2
              id="separation-heading"
              className="text-2xl font-bold tracking-tight text-[var(--color-text)] sm:text-3xl"
            >
              Two clear spaces under one universal account
            </h2>
            <p className="mt-3 text-base leading-7 text-[var(--color-text-muted)]">
              Membership in an institution never grants staff access to a
              student&apos;s private notes, and institutional changes never
              silently erase personal schedules.
            </p>
          </div>

          <div className="mt-8 grid grid-cols-1 gap-6 lg:grid-cols-2">
            {/* Institution-Owned Space */}
            <article className="rounded-[var(--radius-lg)] border border-[var(--color-border)] bg-[var(--color-surface)] p-6 shadow-[var(--shadow-sm)] sm:p-8">
              <div className="flex items-center justify-between gap-2">
                <span className="inline-flex items-center gap-2 text-base font-bold text-[var(--color-text)]">
                  <Building2
                    className="h-5 w-5 text-[var(--color-brand-primary-ink)]"
                    aria-hidden="true"
                  />
                  <span>Institution-Owned Space</span>
                </span>
                <span className="rounded-[var(--radius-sm)] bg-[var(--color-brand-primary-subtle)] px-2.5 py-0.5 text-xs font-semibold text-[var(--color-brand-primary-ink)]">
                  Tenant-scoped
                </span>
              </div>
              <ul className="mt-5 space-y-3">
                {INSTITUTION_OWNED_ITEMS.map((item) => (
                  <li
                    key={item}
                    className="flex items-start gap-2.5 text-sm leading-6 text-[var(--color-text)]"
                  >
                    <CheckCircle2
                      className="mt-1 h-4 w-4 shrink-0 text-[var(--color-brand-primary-ink)]"
                      aria-hidden="true"
                    />
                    <span>{item}</span>
                  </li>
                ))}
              </ul>
            </article>

            {/* Learner-Owned Space */}
            <article className="rounded-[var(--radius-lg)] border border-[var(--color-border)] bg-[var(--color-surface)] p-6 shadow-[var(--shadow-sm)] sm:p-8">
              <div className="flex items-center justify-between gap-2">
                <span className="inline-flex items-center gap-2 text-base font-bold text-[var(--color-text)]">
                  <UserCheck
                    className="h-5 w-5 text-[var(--color-brand-secondary-ink)]"
                    aria-hidden="true"
                  />
                  <span>Learner-Owned Space</span>
                </span>
                <span className="inline-flex items-center gap-1 rounded-[var(--radius-sm)] bg-[var(--color-brand-secondary-subtle)] px-2.5 py-0.5 text-xs font-semibold text-[var(--color-brand-secondary-ink)]">
                  <Lock className="h-3 w-3" aria-hidden="true" />
                  <span>Private by default</span>
                </span>
              </div>
              <ul className="mt-5 space-y-3">
                {LEARNER_OWNED_ITEMS.map((item) => (
                  <li
                    key={item}
                    className="flex items-start gap-2.5 text-sm leading-6 text-[var(--color-text)]"
                  >
                    <CheckCircle2
                      className="mt-1 h-4 w-4 shrink-0 text-[var(--color-brand-secondary-ink)]"
                      aria-hidden="true"
                    />
                    <span>{item}</span>
                  </li>
                ))}
              </ul>
            </article>
          </div>
        </div>
      </section>

      {/* Role Workflow Cards */}
      <section className="py-12 sm:py-16">
        <div className="mx-auto w-full max-w-7xl px-4 sm:px-6 lg:px-8">
          <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
            <article className="rounded-[var(--radius-lg)] border border-[var(--color-border)] bg-[var(--color-surface)] p-6 shadow-[var(--shadow-sm)] sm:p-8">
              <div className="inline-flex h-10 w-10 items-center justify-center rounded-[var(--radius-md)] bg-[var(--color-brand-secondary-subtle)] text-[var(--color-brand-secondary-ink)]">
                <ShieldCheck className="h-5 w-5" aria-hidden="true" />
              </div>
              <h2 className="mt-4 text-xl font-bold text-[var(--color-text)]">
                Teachers &amp; Evaluators
              </h2>
              <p className="mt-2 text-sm leading-6 text-[var(--color-text-muted)]">
                Distribute assignments selectively to exact cohorts instead of
                spamming entire schools. Review objective, numerical, and
                descriptive submissions with human-override grading that never
                loses original answers.
              </p>
              {demoEnabled ? (
                <div className="mt-6">
                  <DemoLaunchButton
                    personaId="teacher"
                    label="Try as Teacher (Dr. Kavita Rao)"
                    variant="secondary"
                  />
                </div>
              ) : null}
            </article>

            <article className="rounded-[var(--radius-lg)] border border-[var(--color-border)] bg-[var(--color-surface)] p-6 shadow-[var(--shadow-sm)] sm:p-8">
              <div className="inline-flex h-10 w-10 items-center justify-center rounded-[var(--radius-md)] bg-[var(--color-brand-primary-subtle)] text-[var(--color-brand-primary-ink)]">
                <Building2 className="h-5 w-5" aria-hidden="true" />
              </div>
              <h2 className="mt-4 text-xl font-bold text-[var(--color-text)]">
                Institution Admins
              </h2>
              <p className="mt-2 text-sm leading-6 text-[var(--color-text-muted)]">
                Manage clear school memberships where joining an institute
                never grants admin privilege, configure regional data residency
                rules, and archive graduated cohorts without deleting student
                accounts.
              </p>
              {demoEnabled ? (
                <div className="mt-6">
                  <DemoLaunchButton
                    personaId="institution_admin"
                    label="Try as Institution Admin (Rohan Mehta)"
                    variant="secondary"
                  />
                </div>
              ) : null}
            </article>
          </div>
        </div>
      </section>
    </main>
  );
}
