import { ShieldAlert, ShieldCheck } from 'lucide-react';
import { SignOutButton } from '@/components/auth/SignOutButton';
import { AppShell } from '@/components/layout/AppShell';
import { WorkspaceAccessBoundary } from '@/components/layout/WorkspaceAccessBoundary';
import { requireWorkspaceAccess } from '@/server/auth/session-guard';

export const dynamic = 'force-dynamic';

export default async function AdminWorkspacePage() {
  const access = await requireWorkspaceAccess('admin', {
    returnTo: '/admin',
  });

  if (!access.allowed) {
    return (
      <WorkspaceAccessBoundary
        workspaceLabel="Platform Admin Workspace"
        status={access.status}
        reason={access.reason}
        reasonCode={access.reasonCode}
        signInUrl={access.signInUrl}
      />
    );
  }

  const { session, decision } = access;
  return (
    <AppShell
      contextLabel="Platform Operations"
      navLabel="Platform admin navigation"
      sessionNav={{ roles: session.roles, memberships: session.memberships }}
      activePath="/admin"
      headerActions={<SignOutButton />}
    >
      <div className="mx-auto w-full max-w-4xl space-y-6 px-4 py-8 sm:px-6">
        <section
          aria-labelledby="admin-workspace-heading"
          className="rounded-xl border border-[var(--color-border)] bg-[var(--color-surface)] p-6 shadow-[var(--shadow-sm)]"
        >
          <div className="min-w-0 space-y-1.5">
            <p className="inline-flex items-center gap-1.5 rounded-[var(--radius-sm)] bg-[var(--color-danger-subtle)] px-2.5 py-1 text-xs font-semibold text-[var(--color-danger-ink)]">
              <ShieldAlert className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
              <span>Global Platform Admin Boundary</span>
            </p>
            <h1
              id="admin-workspace-heading"
              className="text-2xl font-semibold tracking-tight text-[var(--color-text)]"
            >
              Platform Admin Workspace
            </h1>
            <p className="text-sm text-[var(--color-text-muted)]">
              Least-privilege global trust, safety, and operations workspace verified
              for{' '}
              <code className="font-mono text-xs text-[var(--color-text)]">
                {session.userId}
              </code>
              .
            </p>
          </div>

          <dl className="mt-6 grid gap-4 border-t border-[var(--color-border)] pt-5 sm:grid-cols-2">
            <div className="rounded-lg border border-[var(--color-border)] bg-[var(--color-surface-raised)] p-4">
              <dt className="text-xs font-medium text-[var(--color-text-muted)]">
                Policy Decision
              </dt>
              <dd className="mt-1 font-mono text-sm text-[var(--color-text)]">
                {decision.reasonCode}
              </dd>
            </div>
            <div className="rounded-lg border border-[var(--color-border)] bg-[var(--color-surface-raised)] p-4">
              <dt className="text-xs font-medium text-[var(--color-text-muted)]">
                Matched Grant IDs
              </dt>
              <dd className="mt-1 font-mono text-sm text-[var(--color-text)]">
                {decision.matchedAssignmentIds.join(', ') || 'global'}
              </dd>
            </div>
          </dl>
        </section>

        <section
          aria-labelledby="admin-audit-notice-heading"
          className="flex items-start gap-3 rounded-xl border border-[var(--color-border)] bg-[var(--color-surface)] p-5 shadow-[var(--shadow-sm)]"
        >
          <ShieldCheck
            className="mt-0.5 h-5 w-5 shrink-0 text-[var(--color-brand-primary-ink)]"
            aria-hidden="true"
          />
          <div className="min-w-0 space-y-1">
            <h2
              id="admin-audit-notice-heading"
              className="text-sm font-semibold text-[var(--color-text)]"
            >
              Explicit Global Grant &amp; Audit Requirement
            </h2>
            <p className="text-sm leading-6 text-[var(--color-text-muted)]">
              Institutional administrators never inherit global platform admin
              rights, and learners&apos; private personal workspace records remain
              isolated by default.
            </p>
          </div>
        </section>
      </div>
    </AppShell>
  );
}
