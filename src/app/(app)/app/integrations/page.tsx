import { isIntegrationPersistenceNotConfiguredError } from '@/app/api/workspace/integrations/_helpers';
import { SignOutButton } from '@/components/auth/SignOutButton';
import { AppShell } from '@/components/layout/AppShell';
import { WorkspaceAccessBoundary } from '@/components/layout/WorkspaceAccessBoundary';
import { IntegrationsPortalView } from '@/components/workspace/IntegrationsPortalView';
import type {
  InstitutionIntegrationConnectionClient,
  IntegrationDistributionDispatchClient,
  IntegrationInstitutionOptionClient,
  IntegrationMonitoringSummaryClient,
  PartnerAccountLinkClient,
} from '@/components/workspace/integrationClientTypes';
import { requireWorkspaceAccess } from '@/server/auth/session-guard';
import {
  getActiveInstitutionRepository,
  listInstitutionsForUser,
} from '@/server/institutions/institution-service';
import {
  getActiveIntegrationRepository,
  getIntegrationMonitoringSummary,
  listDispatchesForConnection,
  listIntegrationConnectionsForInstitution,
  listPartnerAccountLinksForUser,
} from '@/server/integrations/integration-service';

export const dynamic = 'force-dynamic';

export default async function IntegrationsPortalPage() {
  const access = await requireWorkspaceAccess('learner', {
    returnTo: '/app/integrations',
  });

  if (!access.allowed) {
    return (
      <WorkspaceAccessBoundary
        workspaceLabel="DD-oodle & Ecosystem Integrations"
        status={access.status}
        reason={access.reason}
        reasonCode={access.reasonCode}
        signInUrl={access.signInUrl}
      />
    );
  }

  const integrationRepo = getActiveIntegrationRepository();
  const institutionRepo = getActiveInstitutionRepository();
  const persistenceConfigured =
    integrationRepo.isConfigured() && institutionRepo.isConfigured();
  const actorUserId = access.session.userId;

  let institutions: IntegrationInstitutionOptionClient[] = [];
  let initialConnections: InstitutionIntegrationConnectionClient[] = [];
  let initialLinks: PartnerAccountLinkClient[] = [];
  let initialDispatches: IntegrationDistributionDispatchClient[] = [];
  let initialMonitoring: IntegrationMonitoringSummaryClient | null = null;
  let initialError: string | null = null;

  if (persistenceConfigured) {
    try {
      const [userInstitutions, userLinks] = await Promise.all([
        listInstitutionsForUser(actorUserId, institutionRepo),
        listPartnerAccountLinksForUser(actorUserId, integrationRepo),
      ]);

      initialLinks = userLinks as PartnerAccountLinkClient[];
      institutions = userInstitutions
        .filter(
          (entry) =>
            entry.membership.roles.includes('institution_admin') ||
            entry.membership.roles.includes('teacher'),
        )
        .map((entry) => ({
          id: entry.institution.id,
          name: entry.institution.name,
          roles: [...entry.membership.roles],
        }));

      const connectionLists = await Promise.all(
        institutions.map((inst) =>
          listIntegrationConnectionsForInstitution(
            inst.id,
            actorUserId,
            integrationRepo,
            institutionRepo,
          ),
        ),
      );
      initialConnections =
        connectionLists.flat() as InstitutionIntegrationConnectionClient[];

      const firstConnection = initialConnections[0];
      if (firstConnection) {
        const [dispatches, monitoring] = await Promise.all([
          listDispatchesForConnection(
            firstConnection.id,
            actorUserId,
            integrationRepo,
            institutionRepo,
          ),
          getIntegrationMonitoringSummary(
            firstConnection.id,
            actorUserId,
            integrationRepo,
            institutionRepo,
          ),
        ]);
        initialDispatches =
          dispatches as IntegrationDistributionDispatchClient[];
        initialMonitoring =
          monitoring as IntegrationMonitoringSummaryClient;
      }
    } catch (error) {
      if (isIntegrationPersistenceNotConfiguredError(error)) {
        initialError =
          'Integration persistence is not configured in this environment.';
      } else {
        initialError =
          'Unable to load DD-oodle and ecosystem integration data right now.';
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
      activePath="/app/integrations"
      headerActions={<SignOutButton />}
    >
      <IntegrationsPortalView
        userId={actorUserId}
        institutions={institutions}
        initialConnections={initialConnections}
        initialLinks={initialLinks}
        initialDispatches={initialDispatches}
        initialMonitoring={initialMonitoring}
        persistenceConfigured={persistenceConfigured}
        initialError={initialError}
      />
    </AppShell>
  );
}
