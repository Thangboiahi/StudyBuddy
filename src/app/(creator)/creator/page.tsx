import Link from 'next/link';
import { Palette, ShieldCheck } from 'lucide-react';
import { SignOutButton } from '@/components/auth/SignOutButton';
import { AppShell } from '@/components/layout/AppShell';
import { WorkspaceAccessBoundary } from '@/components/layout/WorkspaceAccessBoundary';
import { requireWorkspaceAccess } from '@/server/auth/session-guard';

export const dynamic = 'force-dynamic';

export default async function CreatorWorkspacePage() {
  const access = await requireWorkspaceAccess('creator', {
    returnTo: '/creator',
  });

  if (!access.allowed) {
    return (
      <WorkspaceAccessBoundary
        workspaceLabel="Creator Workspace"
        status={access.status}
        reason={access.reason}
        reasonCode={access.reasonCode}
        signInUrl={access.signInUrl}
      />
    );
  }

  const { session } = access;

  return (
    <AppShell
      contextLabel="Creator Studio"
      navLabel="Creator workspace navigation"
      sessionNav={{ roles: session.roles, memberships: session.memberships }}
      activePath="/creator"
      headerActions={<SignOutButton />}
    >
      <div className="mx-auto w-full max-w-4xl space-y-6 px-4 py-8 sm:px-6">
        <section
          aria-labelledby="creator-workspace-heading"
          className="rounded-xl border border-[var(--color-border)] bg-[var(--color-surface)] p-6 shadow-[var(--shadow-sm)]"
        >
          <div className="flex flex-wrap items-start justify-between gap-4">
            <div className="min-w-0 space-y-1.5">
              <p className="inline-flex items-center gap-1.5 rounded-[var(--radius-sm)] bg-[var(--color-brand-accent-subtle)] px-2.5 py-1 text-xs font-semibold text-[var(--color-brand-accent-ink)]">
                <Palette className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                <span>Creator Studio</span>
              </p>
              <h1
                id="creator-workspace-heading"
                className="text-2xl font-semibold tracking-tight text-[var(--color-text)]"
              >
                Creator Publishing Hub
              </h1>
              <p className="text-sm text-[var(--color-text-muted)]">
                Publish study plans, mock tests, and discounted bundles for
                learners while keeping your own personal study workspace
                separate.
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <Link
                href="/app/creator"
                className="inline-flex min-h-10 items-center rounded-[var(--radius-md)] bg-[var(--color-brand-primary)] px-3.5 py-2 text-xs font-semibold text-[var(--color-brand-primary-foreground)] transition-opacity hover:opacity-90 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--color-focus)]"
              >
                Open Creator Studio
              </Link>
              <Link
                href="/app/creator/payouts"
                className="inline-flex min-h-10 items-center rounded-[var(--radius-md)] border border-[var(--color-border)] bg-[var(--color-surface-raised)] px-3.5 py-2 text-xs font-semibold text-[var(--color-text)] transition-colors hover:border-[var(--color-brand-primary)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--color-focus)]"
              >
                Bundles &amp; Payouts
              </Link>
            </div>
          </div>

          <div className="mt-6 grid gap-4 border-t border-[var(--color-border)] pt-5 sm:grid-cols-2">
            <div className="rounded-lg border border-[var(--color-border)] bg-[var(--color-surface-raised)] p-4">
              <h2 className="text-sm font-semibold text-[var(--color-text)]">
                Listings &amp; Test Series
              </h2>
              <p className="mt-1 text-xs leading-5 text-[var(--color-text-muted)]">
                Create free or paid study packs, set pricing in INR, and track
                learner enrollments.
              </p>
            </div>
            <div className="rounded-lg border border-[var(--color-border)] bg-[var(--color-surface-raised)] p-4">
              <h2 className="text-sm font-semibold text-[var(--color-text)]">
                Bundles &amp; Earnings
              </h2>
              <p className="mt-1 text-xs leading-5 text-[var(--color-text-muted)]">
                Combine plans and mock tests into bundles, review net earnings,
                and request payouts anytime.
              </p>
            </div>
          </div>
        </section>

        <section
          aria-labelledby="creator-boundary-heading"
          className="flex items-start gap-3 rounded-xl border border-[var(--color-border)] bg-[var(--color-surface)] p-5 shadow-[var(--shadow-sm)]"
        >
          <ShieldCheck
            className="mt-0.5 h-5 w-5 shrink-0 text-[var(--color-brand-primary-ink)]"
            aria-hidden="true"
          />
          <div className="min-w-0 space-y-1">
            <h2
              id="creator-boundary-heading"
              className="text-sm font-semibold text-[var(--color-text)]"
            >
              Clear Separation from Personal Study Data
            </h2>
            <p className="text-sm leading-6 text-[var(--color-text-muted)]">
              Your creator drafts and published listings stay completely
              separate from school rosters and learners&apos; private notes and
              study history.
            </p>
          </div>
        </section>
      </div>
    </AppShell>
  );
}
