import { Accessibility, EyeOff, Scale, UserCheck } from 'lucide-react';

const TRUST_PILLARS = [
  {
    title: 'Universal Account Ownership',
    description:
      'Your study history stays yours even after you graduate. Leaving a school or coaching institute never deletes your personal study plans, notes, or revision history.',
    icon: UserCheck,
  },
  {
    title: 'Human-First Assessment Integrity',
    description:
      'Answer keys never leak before their configured release policy, published exams remain locked mid-attempt, and AI suggestions never silently overwrite teacher marks.',
    icon: Scale,
  },
  {
    title: 'Scoped Consent & Privacy',
    description:
      'Parents and institutions only see explicitly consented summaries and shared academic tasks — never your private personal study notes or unshared reflections.',
    icon: EyeOff,
  },
  {
    title: 'Built for Every Screen & Theme',
    description:
      'Keyboard-first navigation, screen-reader landmarks, light, dark, and three-channel custom themes, and automatic respect for reduced-motion preferences.',
    icon: Accessibility,
  },
] as const;

export function OwnershipTrustSection() {
  return (
    <section
      id="ownership"
      aria-labelledby="ownership-heading"
      className="border-b border-[var(--color-divider)] bg-[var(--color-bg)] py-14 sm:py-20"
    >
      <div className="mx-auto w-full max-w-7xl px-4 sm:px-6 lg:px-8">
        <div className="max-w-2xl">
          <p className="text-sm font-semibold text-[var(--color-brand-accent-ink)]">
            Trust &amp; ownership promise
          </p>
          <h2
            id="ownership-heading"
            className="mt-2 text-2xl font-bold tracking-tight text-[var(--color-text)] sm:text-3xl"
          >
            Privacy and learner ownership enforced by design
          </h2>
          <p className="mt-3 text-base leading-7 text-[var(--color-text-muted)]">
            Every permission boundary is enforced on the server before data ever
            reaches a screen, keeping personal effort and institutional records
            cleanly separated.
          </p>
        </div>

        <div className="mt-10 grid grid-cols-1 divide-y divide-[var(--color-divider)] overflow-hidden rounded-[var(--radius-lg)] border border-[var(--color-border)] bg-[var(--color-surface)] shadow-[var(--shadow-sm)] md:grid-cols-2 md:divide-x md:divide-y-0">
          {TRUST_PILLARS.map((pillar, index) => {
            const Icon = pillar.icon;
            return (
              <div
                key={pillar.title}
                className={
                  index >= 2
                    ? 'p-6 sm:p-8 md:border-t md:border-[var(--color-divider)]'
                    : 'p-6 sm:p-8'
                }
              >
                <div className="inline-flex h-10 w-10 items-center justify-center rounded-[var(--radius-md)] border border-[var(--color-border)] bg-[var(--color-surface-raised)] text-[var(--color-brand-primary-ink)]">
                  <Icon className="h-5 w-5" aria-hidden="true" />
                </div>
                <h3 className="mt-4 text-base font-bold text-[var(--color-text)] sm:text-lg">
                  {pillar.title}
                </h3>
                <p className="mt-2 text-sm leading-6 text-[var(--color-text-muted)]">
                  {pillar.description}
                </p>
              </div>
            );
          })}
        </div>
      </div>
    </section>
  );
}
