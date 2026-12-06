import Link from 'next/link';
import { StudyBuddyLogo } from '@/components/brand/StudyBuddyLogo';

const PLATFORM_LINKS = [
  { href: '/features', label: 'Features' },
  { href: '/tour', label: 'Interactive Tour' },
  { href: '/pricing', label: 'Pricing' },
  { href: '/auth/sign-in', label: 'Sign In' },
  { href: '/app', label: 'Learner Workspace' },
] as const;

const AUDIENCE_LINKS = [
  { href: '/#roles', label: 'Independent Learners' },
  { href: '/for-institutions', label: 'Institutions & Teachers' },
  { href: '/for-creators', label: 'Edu-Creators' },
  { href: '/app/developers', label: 'Developers' },
] as const;

const DESIGN_QA_LINKS = [
  { href: '/theme', label: 'Theme Studio' },
  { href: '/ui-preview', label: 'Component Preview' },
  { href: '/loading-preview', label: 'Loading States' },
] as const;

export function PublicFooter() {
  return (
    <footer className="border-t border-[var(--color-border)] bg-[var(--color-surface)]">
      <div className="mx-auto w-full max-w-7xl px-4 py-12 sm:px-6 lg:px-8">
        <div className="grid grid-cols-1 gap-8 sm:grid-cols-2 lg:grid-cols-12">
          <div className="lg:col-span-5">
            <StudyBuddyLogo size={28} showWordmark showParentBrand />
            <p className="mt-4 max-w-sm text-sm leading-6 text-[var(--color-text-muted)]">
              Study Buddy by DD oodle — Structured learning, independent
              ownership.
            </p>
            <p className="mt-2 max-w-sm text-xs leading-5 text-[var(--color-text-muted)]">
              One universal account across personal study planning, timed
              assessments, creator bundles, and institutional cohorts.
            </p>
          </div>

          <div className="lg:col-span-2">
            <h2 className="text-sm font-semibold text-[var(--color-text)]">
              Platform
            </h2>
            <ul className="mt-3 space-y-1.5">
              {PLATFORM_LINKS.map((item) => (
                <li key={item.label}>
                  <Link
                    href={item.href}
                    className="inline-flex min-h-9 items-center text-sm text-[var(--color-text-muted)] transition-colors hover:text-[var(--color-text)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--color-focus)] motion-reduce:transition-none"
                  >
                    {item.label}
                  </Link>
                </li>
              ))}
            </ul>
          </div>

          <div className="lg:col-span-3">
            <h2 className="text-sm font-semibold text-[var(--color-text)]">
              Built For
            </h2>
            <ul className="mt-3 space-y-1.5">
              {AUDIENCE_LINKS.map((item) => (
                <li key={item.label}>
                  <Link
                    href={item.href}
                    className="inline-flex min-h-9 items-center text-sm text-[var(--color-text-muted)] transition-colors hover:text-[var(--color-text)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--color-focus)] motion-reduce:transition-none"
                  >
                    {item.label}
                  </Link>
                </li>
              ))}
            </ul>
          </div>

          <div className="lg:col-span-2">
            <h2 className="text-sm font-semibold text-[var(--color-text)]">
              Design &amp; Developer Tools
            </h2>
            <ul className="mt-3 space-y-1.5">
              {DESIGN_QA_LINKS.map((item) => (
                <li key={item.href}>
                  <Link
                    href={item.href}
                    className="inline-flex min-h-9 items-center text-sm text-[var(--color-text-muted)] transition-colors hover:text-[var(--color-text)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--color-focus)] motion-reduce:transition-none"
                  >
                    {item.label}
                  </Link>
                </li>
              ))}
            </ul>
          </div>
        </div>

        <div className="mt-10 flex flex-col gap-2 border-t border-[var(--color-divider)] pt-6 text-xs text-[var(--color-text-muted)] sm:flex-row sm:items-center sm:justify-between">
          <p>Study Buddy — a product of DD oodle.</p>
          <p>Three-channel adaptive themes · Zero-credit external AI workflows</p>
        </div>
      </div>
    </footer>
  );
}
