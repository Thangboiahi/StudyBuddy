import {
  isDeveloperPersistenceNotConfiguredError,
  sanitizePortalCredential,
  sanitizePortalWebhookEndpoint,
} from '@/app/api/workspace/developers/_helpers';
import { SignOutButton } from '@/components/auth/SignOutButton';
import { AppShell } from '@/components/layout/AppShell';
import { WorkspaceAccessBoundary } from '@/components/layout/WorkspaceAccessBoundary';
import { DeveloperPortalView } from '@/components/workspace/DeveloperPortalView';
import type {
  DeveloperAppClient,
  DeveloperCredentialClient,
  DeveloperUsageMeterClient,
  DeveloperWebhookEndpointClient,
  WebhookDeliveryClient,
} from '@/components/workspace/developerClientTypes';
import { requireWorkspaceAccess } from '@/server/auth/session-guard';
import {
  getActiveDeveloperRepository,
  getDeveloperUsageSummary,
  listDeveloperAppsForUser,
} from '@/server/developer-platform/developer-platform-service';

export const dynamic = 'force-dynamic';

export default async function DeveloperPortalPage() {
  const access = await requireWorkspaceAccess('learner', {
    returnTo: '/app/developers',
  });

  if (!access.allowed) {
    return (
      <WorkspaceAccessBoundary
        workspaceLabel="Developer Portal & API v1"
        status={access.status}
        reason={access.reason}
        reasonCode={access.reasonCode}
        signInUrl={access.signInUrl}
      />
    );
  }

  const repo = getActiveDeveloperRepository();
  const persistenceConfigured = repo.isConfigured();

  let initialApps: DeveloperAppClient[] = [];
  const initialCredentialsByApp: Record<string, DeveloperCredentialClient[]> =
    {};
  const initialWebhooksByApp: Record<string, DeveloperWebhookEndpointClient[]> =
    {};
  const initialDeliveriesByApp: Record<string, WebhookDeliveryClient[]> = {};
  const initialUsageByApp: Record<string, DeveloperUsageMeterClient> = {};
  let initialError: string | null = null;

  if (persistenceConfigured) {
    try {
      const apps = await listDeveloperAppsForUser(
        access.session.userId,
        null,
        repo,
      );
      initialApps = apps as DeveloperAppClient[];

      for (const app of apps) {
        const [creds, webhooks, deliveries, usage] = await Promise.all([
          repo.listCredentialsByApp(app.id),
          repo.listWebhookEndpointsByApp(app.id),
          repo.listWebhookDeliveriesByApp(app.id),
          getDeveloperUsageSummary(app.id, undefined, repo),
        ]);

        initialCredentialsByApp[app.id] = creds.map(
          sanitizePortalCredential,
        ) as DeveloperCredentialClient[];
        initialWebhooksByApp[app.id] = webhooks.map(
          sanitizePortalWebhookEndpoint,
        ) as DeveloperWebhookEndpointClient[];
        initialDeliveriesByApp[app.id] = deliveries as WebhookDeliveryClient[];
        initialUsageByApp[app.id] = usage as DeveloperUsageMeterClient;
      }
    } catch (error) {
      if (isDeveloperPersistenceNotConfiguredError(error)) {
        initialError =
          'Developer platform persistence is not configured in this environment.';
      } else {
        initialError = 'Unable to load Developer Portal applications right now.';
      }
    }
  }

  return (
    <AppShell
      contextLabel="Personal Learner"
      navLabel="Learner workspace navigation"
      workspaceMode="learner"
      sessionNav={{
        roles: access.session.roles,
        memberships: access.session.memberships,
      }}
      activePath="/app/developers"
      headerActions={<SignOutButton />}
    >
      <DeveloperPortalView
        userId={access.session.userId}
        initialApps={initialApps}
        initialCredentialsByApp={initialCredentialsByApp}
        initialWebhooksByApp={initialWebhooksByApp}
        initialDeliveriesByApp={initialDeliveriesByApp}
        initialUsageByApp={initialUsageByApp}
        persistenceConfigured={persistenceConfigured}
        initialError={initialError}
      />
    </AppShell>
  );
}
