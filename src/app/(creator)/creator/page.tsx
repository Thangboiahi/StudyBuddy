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

  const { session, decision } = access;
  const creatorAssignments = session.assignments.filter(
    (item) => item.role === 'creator',
  );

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
          <div className="min-w-0 space-y-1.5">
            <p className="inline-flex items-center gap-1.5 rounded-[var(--radius-sm)] bg-[var(--color-brand-accent-subtle)] px-2.5 py-1 text-xs font-semibold text-[var(--color-brand-accent-ink)]">
              <Palette className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
              <span>Authorized Creator Role</span>
            </p>
            <h1
              id="creator-workspace-heading"
              className="text-2xl font-semibold tracking-tight text-[var(--color-text)]"
            >
              Creator Studio Workspace
            </h1>
            <p className="text-sm text-[var(--color-text-muted)]">
              Protected authoring and marketplace workspace for universal account{' '}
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
                Active Creator Grants
              </dt>
              <dd className="mt-1 font-mono text-sm text-[var(--color-text)]">
                {creatorAssignments.map((item) => item.scopeType).join(', ') || 'creator'}
              </dd>
            </div>
          </dl>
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
              Creator Isolation &amp; Provenance Boundary
            </h2>
            <p className="text-sm leading-6 text-[var(--color-text-muted)]">
              Creator authoring drafts remain isolated from institutional tenant
              rosters and learners&apos; private personal workspaces.
            </p>
          </div>
        </section>
      </div>
    </AppShell>
  );
}
