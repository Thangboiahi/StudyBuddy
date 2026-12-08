import Link from 'next/link';
import { Building2, LockKeyhole, ShieldCheck } from 'lucide-react';
import { SignOutButton } from '@/components/auth/SignOutButton';
import { AppShell } from '@/components/layout/AppShell';
import { WorkspaceAccessBoundary } from '@/components/layout/WorkspaceAccessBoundary';
import { requireWorkspaceAccess } from '@/server/auth/session-guard';

export const dynamic = 'force-dynamic';

export default async function InstitutionWorkspacePage({
  searchParams,
}: {
  readonly searchParams: Promise<{ tenantId?: string }>;
}) {
  const params = await searchParams;
  const requestedTenantId =
    typeof params.tenantId === 'string' && params.tenantId.trim().length > 0
      ? params.tenantId.trim()
      : undefined;

  const access = await requireWorkspaceAccess('institution', {
    tenantId: requestedTenantId,
    returnTo: requestedTenantId
      ? `/institution?tenantId=${encodeURIComponent(requestedTenantId)}`
      : '/institution',
  });

  if (!access.allowed) {
    return (
      <WorkspaceAccessBoundary
        workspaceLabel="Institution Workspace"
        status={access.status}
        reason={access.reason}
        reasonCode={access.reasonCode}
        signInUrl={access.signInUrl}
      />
    );
  }

  const { session, decision } = access;
  const activeTenantId = decision.tenantId ?? session.activeTenantId;
  const activeMemberships = session.memberships.filter(
    (item) => item.membershipStatus === 'active',
  );
  const institutionsById = new Map(
    session.institutions.map((item) => [item.id, item]),
  );
  const activeInstitution = activeTenantId
    ? institutionsById.get(activeTenantId)
    : undefined;

  const tenantAssignments = session.assignments.filter(
    (item) => item.tenantId === activeTenantId,
  );
  const isInstitutionAdmin = tenantAssignments.some(
    (item) =>
      item.role === 'institution_admin' &&
      item.scopeType === 'institution' &&
      item.scopeId === activeTenantId,
  );

  return (
    <AppShell
      contextLabel={
        activeInstitution
          ? `Institution · ${activeInstitution.name}`
          : 'Institution Workspace'
      }
      navLabel="Institution workspace navigation"
      sessionNav={{ roles: session.roles, memberships: session.memberships }}
      activePath="/institution"
      headerActions={<SignOutButton />}
    >
      <div className="mx-auto w-full max-w-4xl space-y-6 px-4 py-8 sm:px-6">
        <section
          aria-labelledby="institution-workspace-heading"
          className="rounded-xl border border-[var(--color-border)] bg-[var(--color-surface)] p-6 shadow-[var(--shadow-sm)]"
        >
          <div className="flex flex-wrap items-start justify-between gap-4">
            <div className="min-w-0 space-y-1.5">
              <p className="inline-flex items-center gap-1.5 rounded-[var(--radius-sm)] bg-[var(--color-brand-secondary-subtle)] px-2.5 py-1 text-xs font-semibold text-[var(--color-brand-secondary-ink)]">
                <Building2 className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                <span>Institution Space</span>
              </p>
              <h1
                id="institution-workspace-heading"
                className="text-2xl font-semibold tracking-tight text-[var(--color-text)]"
              >
                {activeInstitution?.name ?? activeTenantId ?? 'Institution Workspace'}
              </h1>
              <p className="text-sm text-[var(--color-text-muted)]">
                Manage classes, rosters, announcements, and shared assignments for this institution.
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <Link
                href="/app/institutions"
                className="inline-flex min-h-10 items-center rounded-[var(--radius-md)] bg-[var(--color-brand-primary)] px-3.5 py-2 text-xs font-semibold text-[var(--color-brand-primary-foreground)] transition-opacity hover:opacity-90 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--color-focus)]"
              >
                Open Institutions
              </Link>
              <Link
                href="/app/assignments"
                className="inline-flex min-h-10 items-center rounded-[var(--radius-md)] border border-[var(--color-border)] bg-[var(--color-surface-raised)] px-3.5 py-2 text-xs font-semibold text-[var(--color-text)] transition-colors hover:border-[var(--color-brand-primary)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--color-focus)]"
              >
                Assignments
              </Link>
            </div>
          </div>

          <dl className="mt-6 grid gap-4 border-t border-[var(--color-border)] pt-5 sm:grid-cols-2">
            <div className="rounded-lg border border-[var(--color-border)] bg-[var(--color-surface-raised)] p-4">
              <dt className="text-xs font-medium text-[var(--color-text-muted)]">
                Your Access Level
              </dt>
              <dd className="mt-1 text-sm font-semibold text-[var(--color-text)]">
                {isInstitutionAdmin
                  ? 'Institution Administrator'
                  : 'Member Access'}
              </dd>
            </div>
            <div className="rounded-lg border border-[var(--color-border)] bg-[var(--color-surface-raised)] p-4">
              <dt className="text-xs font-medium text-[var(--color-text-muted)]">
                Your Roles Here
              </dt>
              <dd className="mt-1 text-sm text-[var(--color-text)]">
                {tenantAssignments
                  .map((item) => item.role.replace(/_/g, ' '))
                  .join(', ') || 'Member'}
              </dd>
            </div>
          </dl>

          {activeMemberships.length > 0 ? (
            <div className="mt-5 border-t border-[var(--color-border)] pt-4">
              <p className="text-xs font-semibold uppercase tracking-wide text-[var(--color-text-muted)]">
                Switch Institution
              </p>
              <div className="mt-2.5 flex flex-wrap gap-2">
                {activeMemberships.map((membership) => {
                  const inst = institutionsById.get(membership.institutionId);
                  const isCurrent = membership.institutionId === activeTenantId;
                  return (
                    <Link
                      key={membership.institutionId}
                      href={`/institution?tenantId=${encodeURIComponent(membership.institutionId)}`}
                      aria-current={isCurrent ? 'page' : undefined}
                      className={
                        isCurrent
                          ? 'inline-flex min-h-11 items-center gap-2 rounded-[var(--radius-md)] border border-[var(--color-brand-primary)] bg-[var(--color-brand-primary-subtle)] px-3.5 py-2 text-xs font-semibold text-[var(--color-brand-primary-ink)]'
                          : 'inline-flex min-h-11 items-center gap-2 rounded-[var(--radius-md)] border border-[var(--color-border)] bg-[var(--color-surface-raised)] px-3.5 py-2 text-xs font-medium text-[var(--color-text)] hover:bg-[var(--color-surface)]'
                      }
                    >
                      <span>{inst?.name ?? membership.institutionId}</span>
                    </Link>
                  );
                })}
              </div>
            </div>
          ) : null}
        </section>

        {!isInstitutionAdmin ? (
          <section
            aria-labelledby="non-admin-boundary-heading"
            className="flex items-start gap-3 rounded-xl border border-[var(--color-border)] bg-[var(--color-surface)] p-5 shadow-[var(--shadow-sm)]"
          >
            <LockKeyhole
              className="mt-0.5 h-5 w-5 shrink-0 text-[var(--color-warning-ink)]"
              aria-hidden="true"
            />
            <div className="min-w-0 space-y-1">
              <h2
                id="non-admin-boundary-heading"
                className="text-sm font-semibold text-[var(--color-text)]"
              >
                Admin Controls Are Limited to Assigned Admins
              </h2>
              <p className="text-sm leading-6 text-[var(--color-text-muted)]">
                Your current role lets you view classes and coursework, while
                roster management and billing stay reserved for institution
                administrators.
              </p>
            </div>
          </section>
        ) : null}

        <section
          aria-labelledby="institution-personal-separation-heading"
          className="flex items-start gap-3 rounded-xl border border-[var(--color-border)] bg-[var(--color-surface)] p-5 shadow-[var(--shadow-sm)]"
        >
          <ShieldCheck
            className="mt-0.5 h-5 w-5 shrink-0 text-[var(--color-brand-primary-ink)]"
            aria-hidden="true"
          />
          <div className="min-w-0 space-y-1">
            <h2
              id="institution-personal-separation-heading"
              className="text-sm font-semibold text-[var(--color-text)]"
            >
              Your Personal Study Space Stays Private
            </h2>
            <p className="text-sm leading-6 text-[var(--color-text-muted)]">
              School and coaching memberships never expose your private personal
              goals, notes, bookmarks, or study plans, and leaving an
              institution never deletes your Study Buddy account.
            </p>
          </div>
        </section>
      </div>
    </AppShell>
  );
}
