import Link from 'next/link';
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

  const { session } = access;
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
          <div className="flex flex-wrap items-start justify-between gap-4">
            <div className="min-w-0 space-y-1.5">
              <p className="inline-flex items-center gap-1.5 rounded-[var(--radius-sm)] bg-[var(--color-danger-subtle)] px-2.5 py-1 text-xs font-semibold text-[var(--color-danger-ink)]">
                <ShieldAlert className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                <span>Platform Administration</span>
              </p>
              <h1
                id="admin-workspace-heading"
                className="text-2xl font-semibold tracking-tight text-[var(--color-text)]"
              >
                Platform Operations Hub
              </h1>
              <p className="text-sm text-[var(--color-text-muted)]">
                Access platform health readiness, release gates, feature flags,
                emergency kill switches, and developer API controls.
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <Link
                href="/app/platform-ops"
                className="inline-flex min-h-10 items-center rounded-[var(--radius-md)] bg-[var(--color-brand-primary)] px-3.5 py-2 text-xs font-semibold text-[var(--color-brand-primary-foreground)] transition-opacity hover:opacity-90 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--color-focus)]"
              >
                Open Platform Ops
              </Link>
              <Link
                href="/app/developers"
                className="inline-flex min-h-10 items-center rounded-[var(--radius-md)] border border-[var(--color-border)] bg-[var(--color-surface-raised)] px-3.5 py-2 text-xs font-semibold text-[var(--color-text)] transition-colors hover:border-[var(--color-brand-primary)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--color-focus)]"
              >
                Developer Portal
              </Link>
            </div>
          </div>

          <div className="mt-6 grid gap-4 border-t border-[var(--color-border)] pt-5 sm:grid-cols-2">
            <div className="rounded-lg border border-[var(--color-border)] bg-[var(--color-surface-raised)] p-4">
              <h2 className="text-sm font-semibold text-[var(--color-text)]">
                Reliability &amp; Release Controls
              </h2>
              <p className="mt-1 text-xs leading-5 text-[var(--color-text-muted)]">
                Review service health checks, SLO targets, disaster recovery
                drills, and incident timelines in Platform Ops.
              </p>
            </div>
            <div className="rounded-lg border border-[var(--color-border)] bg-[var(--color-surface-raised)] p-4">
              <h2 className="text-sm font-semibold text-[var(--color-text)]">
                Developer &amp; Partner Integrations
              </h2>
              <p className="mt-1 text-xs leading-5 text-[var(--color-text-muted)]">
                Inspect registered OAuth apps, webhook delivery status, and
                institutional partner connections.
              </p>
            </div>
          </div>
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
              Strict Privilege Separation
            </h2>
            <p className="text-sm leading-6 text-[var(--color-text-muted)]">
              Institution administrators never inherit global platform operator
              access, and learners&apos; private personal study records remain
              isolated by default.
            </p>
          </div>
        </section>
      </div>
    </AppShell>
  );
}
