import { ShieldAlert } from 'lucide-react';
import { AccountPreferencesPanel } from '@/components/account/AccountPreferencesPanel';
import { SignOutButton } from '@/components/auth/SignOutButton';
import { AppShell } from '@/components/layout/AppShell';
import { WorkspaceAccessBoundary } from '@/components/layout/WorkspaceAccessBoundary';
import { loadAccountWorkspaceData } from '@/server/account/account-service';
import { AccountRepositoryError } from '@/server/account/types';
import { requireWorkspaceAccess } from '@/server/auth/session-guard';
import { isGuardianSupervisionEnabled } from '@/server/config/env';

export const dynamic = 'force-dynamic';

export default async function AccountPreferencesPage() {
  const access = await requireWorkspaceAccess('learner', {
    returnTo: '/app/account',
  });

  if (!access.allowed) {
    return (
      <WorkspaceAccessBoundary
        workspaceLabel="Personal Account & Preferences"
        status={access.status}
        reason={access.reason}
        reasonCode={access.reasonCode}
        signInUrl={access.signInUrl}
      />
    );
  }

  let persistenceConfigured = true;
  let initialError: string | null = null;
  let initialProfile = null;
  let initialSavedTheme = null;

  try {
    const data = await loadAccountWorkspaceData(access.session);
    initialProfile = {
      userId: data.profile.userId,
      ownerUserId: data.profile.ownerUserId,
      workspaceScope: data.profile.workspaceScope,
      schemaVersion: data.profile.schemaVersion,
      email: data.profile.email,
      emailVerified: data.profile.emailVerified,
      displayName: data.profile.displayName,
      preferredLocale: data.profile.preferredLocale,
      timezone: data.profile.timezone,
      updatedAt: data.profile.updatedAt,
    };
    initialSavedTheme = data.themePreference?.preference ?? null;
  } catch (error) {
    if (
      error instanceof AccountRepositoryError &&
      error.code === 'PERSISTENCE_NOT_CONFIGURED'
    ) {
      persistenceConfigured = false;
    } else {
      initialError = 'Unable to load your personal account profile right now.';
    }
  }

  const guardianSupervisionEnabled = isGuardianSupervisionEnabled();

  return (
    <AppShell
      contextLabel="Personal Learner"
      navLabel="Learner workspace navigation"
      sessionNav={{
        roles: access.session.roles,
        memberships: access.session.memberships,
      }}
      activePath="/app/account"
      headerActions={<SignOutButton />}
    >
      <div className="mx-auto w-full max-w-6xl space-y-6 px-4 py-8 sm:px-6">
        <AccountPreferencesPanel
          initialProfile={initialProfile}
          initialSavedTheme={initialSavedTheme}
          persistenceConfigured={persistenceConfigured}
          initialError={initialError}
          sessionRoles={access.session.roles}
          memberships={access.session.memberships}
        />

        <section
          aria-labelledby="guardian-supervision-status-heading"
          className="rounded-xl border border-[var(--color-border)] bg-[var(--color-surface)] p-5 shadow-[var(--shadow-sm)]"
        >
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div className="flex min-w-0 items-start gap-3">
              <ShieldAlert
                className="mt-0.5 h-5 w-5 shrink-0 text-[var(--color-warning-ink)]"
                aria-hidden="true"
              />
              <div className="min-w-0 space-y-1">
                <h2
                  id="guardian-supervision-status-heading"
                  className="text-sm font-semibold text-[var(--color-text)]"
                >
                  Class 12 &amp; Below Guardian Supervision
                </h2>
                <p className="text-sm leading-6 text-[var(--color-text-muted)]">
                  {guardianSupervisionEnabled
                    ? 'Guardian supervision policy checks are enabled for verified, legally signed-off jurisdiction links. Private personal notes, scratchpads, bookmarks, Error Notebook reflections, and unsubmitted practice drafts remain excluded.'
                    : 'Parent/guardian supervision and minor-link actions fail closed pending jurisdiction-specific legal sign-off. Private study notes, scratchpads, and drafts remain strictly personal.'}
                </p>
              </div>
            </div>

            <span className="inline-flex shrink-0 items-center rounded-[var(--radius-sm)] border border-[var(--color-border)] bg-[var(--color-warning-subtle)] px-2.5 py-1 font-mono text-xs font-semibold text-[var(--color-warning-ink)]">
              {guardianSupervisionEnabled
                ? 'ENABLED (Legal Gate Active — ADR-0008)'
                : 'DISABLED (Pending Legal Gate — ADR-0008)'}
            </span>
          </div>
        </section>
      </div>
    </AppShell>
  );
}
