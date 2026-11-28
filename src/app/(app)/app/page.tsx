import { ShieldCheck, UserCheck } from 'lucide-react';
import { SignOutButton } from '@/components/auth/SignOutButton';
import { AppShell } from '@/components/layout/AppShell';
import { WorkspaceAccessBoundary } from '@/components/layout/WorkspaceAccessBoundary';
import { requireWorkspaceAccess } from '@/server/auth/session-guard';

export const dynamic = 'force-dynamic';

export default async function LearnerWorkspacePage() {
  const access = await requireWorkspaceAccess('learner');

  if (!access.allowed) {
    return (
      <WorkspaceAccessBoundary
        workspaceLabel="Learner Workspace"
        status={access.status}
        reason={access.reason}
        signInUrl={access.signInUrl}
      />
    );
  }

  const { actor } = access;
  const accountLabel = actor.displayName ?? actor.email ?? actor.userId;

  return (
    <AppShell
      contextLabel="Personal Learner"
      navLabel="Learner workspace navigation"
      navItems={[
        {
          href: '/app',
          label: 'Account Overview',
          shortLabel: 'OV',
          active: true,
        },
        {
          href: '/theme',
          label: 'Theme Studio',
          shortLabel: 'TH',
        },
      ]}
      headerActions={<SignOutButton />}
    >
      <div className="mx-auto w-full max-w-4xl space-y-6 px-4 py-8 sm:px-6">
        <section
          aria-labelledby="learner-workspace-heading"
          className="rounded-xl border border-[var(--color-border)] bg-[var(--color-surface)] p-6 shadow-[var(--shadow-sm)]"
        >
          <div className="flex flex-wrap items-start justify-between gap-4">
            <div className="min-w-0 space-y-1.5">
              <p className="inline-flex items-center gap-1.5 rounded-[var(--radius-sm)] bg-[var(--color-brand-primary-subtle)] px-2.5 py-1 text-xs font-semibold text-[var(--color-brand-primary-ink)]">
                <UserCheck className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                <span>Verified Universal Account</span>
              </p>
              <h1
                id="learner-workspace-heading"
                className="text-2xl font-semibold tracking-tight text-[var(--color-text)]"
              >
                Welcome, {accountLabel}
              </h1>
              <p className="text-sm text-[var(--color-text-muted)]">
                Your server-verified session is active for the personal learner
                workspace.
              </p>
            </div>
            <SignOutButton revokeAllDevices label="Sign out everywhere" variant="ghost" />
          </div>

          <dl className="mt-6 grid gap-4 border-t border-[var(--color-border)] pt-5 sm:grid-cols-2">
            <div className="rounded-lg border border-[var(--color-border)] bg-[var(--color-surface-raised)] p-4">
              <dt className="text-xs font-medium text-[var(--color-text-muted)]">
                Universal Account ID
              </dt>
              <dd className="mt-1 truncate font-mono text-sm text-[var(--color-text)]">
                {actor.userId}
              </dd>
            </div>
            <div className="rounded-lg border border-[var(--color-border)] bg-[var(--color-surface-raised)] p-4">
              <dt className="text-xs font-medium text-[var(--color-text-muted)]">
                Verified Email
              </dt>
              <dd className="mt-1 truncate text-sm text-[var(--color-text)]">
                {actor.email ?? 'Not provided'}{' '}
                {actor.emailVerified ? '(Verified)' : '(Unverified)'}
              </dd>
            </div>
            <div className="rounded-lg border border-[var(--color-border)] bg-[var(--color-surface-raised)] p-4">
              <dt className="text-xs font-medium text-[var(--color-text-muted)]">
                Baseline Server Role
              </dt>
              <dd className="mt-1 font-mono text-sm text-[var(--color-text)]">
                {actor.roles.join(', ')}
              </dd>
            </div>
            <div className="rounded-lg border border-[var(--color-border)] bg-[var(--color-surface-raised)] p-4">
              <dt className="text-xs font-medium text-[var(--color-text-muted)]">
                Session Issued (UTC)
              </dt>
              <dd className="mt-1 truncate font-mono text-sm text-[var(--color-text)]">
                {actor.sessionIssuedAt}
              </dd>
            </div>
          </dl>
        </section>

        <section
          aria-labelledby="data-isolation-heading"
          className="flex items-start gap-3 rounded-xl border border-[var(--color-border)] bg-[var(--color-surface)] p-5 shadow-[var(--shadow-sm)]"
        >
          <ShieldCheck
            className="mt-0.5 h-5 w-5 shrink-0 text-[var(--color-brand-secondary-ink)]"
            aria-hidden="true"
          />
          <div className="min-w-0 space-y-1">
            <h2
              id="data-isolation-heading"
              className="text-sm font-semibold text-[var(--color-text)]"
            >
              Personal Workspace Isolation
            </h2>
            <p className="text-sm leading-6 text-[var(--color-text-muted)]">
              Personal goals, study plans, notes, bookmarks, and preferences belong
              strictly to your Universal Account and remain separate from any
              institutional records.
            </p>
          </div>
        </section>
      </div>
    </AppShell>
  );
}
