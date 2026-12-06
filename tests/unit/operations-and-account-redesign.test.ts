import { readdirSync, readFileSync, statSync } from 'node:fs';
import path from 'node:path';
import { createElement, type ComponentType, type ReactNode } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it, vi } from 'vitest';

vi.mock('next/navigation', () => ({
  useRouter: () => ({
    push: vi.fn(),
    replace: vi.fn(),
    refresh: vi.fn(),
    prefetch: vi.fn(),
    back: vi.fn(),
  }),
  usePathname: () => '/app/account',
  useSearchParams: () => new URLSearchParams(),
}));

import { ThemeProvider } from '@/components/theme/ThemeProvider';
import { Select } from '@/components/ui/FormControls';
import { ToastProvider } from '@/components/ui/Toast';
import { AccountPreferencesPanel } from '@/components/account/AccountPreferencesPanel';
import { AssignmentsWorkspaceView } from '@/components/workspace/AssignmentsWorkspaceView';
import { DeveloperPortalView } from '@/components/workspace/DeveloperPortalView';
import { InstitutionWorkspaceView } from '@/components/workspace/InstitutionWorkspaceView';
import { IntegrationsPortalView } from '@/components/workspace/IntegrationsPortalView';
import { LiveLearningWorkspaceView } from '@/components/workspace/LiveLearningWorkspaceView';
import { PlatformOpsWorkspaceView } from '@/components/workspace/PlatformOpsWorkspaceView';
import type { DeveloperAppClient, DeveloperCredentialClient, DeveloperUsageMeterClient, DeveloperWebhookEndpointClient } from '@/components/workspace/developerClientTypes';
import type {
  AcademicAssignmentClient,
  InstitutionCohortClient,
  InstitutionalDistributionClient,
  UserInstitutionSummaryClient,
} from '@/components/workspace/institutionClientTypes';
import type {
  InstitutionIntegrationConnectionClient,
  IntegrationDistributionDispatchClient,
  IntegrationMonitoringSummaryClient,
  PartnerAccountLinkClient,
} from '@/components/workspace/integrationClientTypes';
import type {
  LiveSessionAttendanceSummaryClient,
  LiveSessionDirectoryItemClient,
} from '@/components/workspace/liveLearningClientTypes';
import type {
  DataLifecycleJobClient,
  DataResidencyPolicyClient,
  DisasterRecoveryDrillClient,
  FeatureFlagClient,
  PlatformAggregateAnalyticsClient,
  PlatformHealthProbeClient,
  PlatformIncidentClient,
  PlatformSloDefinitionClient,
  ReleaseReadinessEvaluationClient,
  SloEvaluationResultClient,
} from '@/components/workspace/platformOpsClientTypes';

function renderWithToast(node: React.ReactElement): string {
  const Provider = ToastProvider as ComponentType<{
    readonly includeViewport?: boolean;
    readonly children?: ReactNode;
  }>;
  return renderToStaticMarkup(
    createElement(Provider, { includeViewport: false }, node),
  );
}

function renderWithThemeAndToast(node: React.ReactElement): string {
  const ThemeWrap = ThemeProvider as ComponentType<{
    readonly children?: ReactNode;
  }>;
  return renderWithToast(createElement(ThemeWrap, null, node));
}

function collectFiles(dir: string, exts: readonly string[]): string[] {
  const out: string[] = [];
  for (const entry of readdirSync(dir)) {
    const full = path.join(dir, entry);
    const st = statSync(full);
    if (st.isDirectory()) {
      out.push(...collectFiles(full, exts));
    } else if (exts.some((ext) => entry.endsWith(ext))) {
      out.push(full);
    }
  }
  return out;
}

const sampleInstitutionSummary: UserInstitutionSummaryClient = {
  institution: {
    id: 'inst-nalanda-1',
    schemaVersion: 1,
    slug: 'nalanda-academy',
    name: 'Nalanda Senior Academy',
    description: 'Independent NEET and JEE science coaching.',
    status: 'active',
    createdByUserId: 'rohan-1',
    createdAt: '2026-11-15T09:00:00.000Z',
    updatedAt: '2026-11-15T09:00:00.000Z',
  },
  membership: {
    id: 'mem-1',
    schemaVersion: 1,
    institutionId: 'inst-nalanda-1',
    userId: 'rohan-1',
    roles: ['institution_admin', 'teacher'],
    status: 'active',
    invitedByUserId: null,
    joinedAt: '2026-11-15T09:00:00.000Z',
    leftAt: null,
    createdAt: '2026-11-15T09:00:00.000Z',
    updatedAt: '2026-11-15T09:00:00.000Z',
  },
};

const sampleCohort: InstitutionCohortClient = {
  id: 'cohort-1',
  schemaVersion: 1,
  institutionId: 'inst-nalanda-1',
  kind: 'batch',
  name: 'Physics Rankers Batch',
  code: 'PHY-2027',
  description: 'Mechanics and electrostatics track.',
  academicTerm: '2026-27',
  teacherUserIds: ['kavita-1'],
  studentUserIds: ['maya-1'],
  status: 'active',
  createdAt: '2026-11-16T08:00:00.000Z',
  updatedAt: '2026-11-16T08:00:00.000Z',
};

const sampleNotice: InstitutionalDistributionClient = {
  id: 'dist-1',
  schemaVersion: 1,
  institutionId: 'inst-nalanda-1',
  publishedByUserId: 'rohan-1',
  title: 'Thermodynamics Lab Schedule',
  body: 'Bring lab notebooks for Saturday morning session.',
  resourceKind: 'notice',
  referenceResourceId: null,
  target: {
    scope: 'cohort',
    cohortIds: ['cohort-1'],
    learnerUserIds: [],
  },
  publishedAt: '2026-12-01T10:30:00.000Z',
  createdAt: '2026-12-01T10:30:00.000Z',
};

const sampleAssignment: AcademicAssignmentClient = {
  id: 'asg-1',
  schemaVersion: 1,
  institutionId: 'inst-nalanda-1',
  cohortId: 'cohort-1',
  assignedByUserId: 'kavita-1',
  evaluatorUserIds: ['kavita-1'],
  title: 'Rotational Dynamics Worksheet',
  instructions: 'Solve all 10 torque and angular momentum problems.',
  referenceKind: 'custom_task',
  referenceResourceId: null,
  externalResourceUrl: null,
  permittedCompletionMethods: ['written_response'],
  dueAt: '2026-12-12T18:00:00.000Z',
  lateSubmissionAllowed: false,
  maxPoints: 50,
  distributionTarget: {
    scope: 'cohort',
    cohortIds: ['cohort-1'],
    learnerUserIds: [],
  },
  status: 'distributed',
  distributedAt: '2026-12-01T08:00:00.000Z',
  createdAt: '2026-12-01T08:00:00.000Z',
  updatedAt: '2026-12-01T08:00:00.000Z',
};

const sampleLiveItem: LiveSessionDirectoryItemClient = {
  session: {
    id: 'live-1',
    schemaVersion: 1,
    workspaceScope: 'institution',
    hostUserId: 'kavita-1',
    coHostUserIds: [],
    institutionId: 'inst-nalanda-1',
    cohortId: 'cohort-1',
    title: 'Electromagnetism Doubt Clinic',
    description: 'Live walkthrough of Gauss law problems.',
    sessionKind: 'doubt_clearing',
    status: 'live',
    provisioningMode: 'external_https_link',
    providerKind: 'unconfigured',
    externalRoomId: null,
    scheduledStartAt: '2026-12-05T14:00:00.000Z',
    scheduledEndAt: '2026-12-05T15:00:00.000Z',
    timezone: 'UTC',
    maxParticipants: 100,
    accessModel: 'institution_targeted',
    linkedResourceType: null,
    linkedResourceId: null,
    targetCohortIds: ['cohort-1'],
    targetLearnerUserIds: [],
    linkedAssignmentId: null,
    linkedStudyPlanId: null,
    linkedTopicIds: [],
    startedAt: '2026-12-05T14:00:00.000Z',
    endedAt: null,
    cancelledAt: null,
    createdAt: '2026-12-01T09:00:00.000Z',
    updatedAt: '2026-12-05T14:00:00.000Z',
  },
  canJoin: true,
  accessReason: 'Cohort member access granted',
  recordingsCount: 1,
  attachmentsCount: 1,
  myAttendance: null,
  personalScheduleBoundaryNote: 'Joining live sessions never overwrites personal study schedules.',
};

const sampleLiveAttendanceSummary: LiveSessionAttendanceSummaryClient = {
  sessionId: 'live-1',
  institutionId: 'inst-nalanda-1',
  sessionTitle: 'Electromagnetism Doubt Clinic',
  status: 'live',
  targetedOrRegisteredCount: 24,
  joinedCount: 18,
  attendedCount: 16,
  absentCount: 2,
  excusedCount: 0,
  averageDurationSeconds: 1800,
  records: [],
  boundaryNotice: 'Attendance records stay scoped to institutional reporting.',
};

const sampleDeveloperApp: DeveloperAppClient = {
  id: 'app-1',
  schemaVersion: 1,
  ownerUserId: 'nikhil-1',
  tenantId: null,
  name: 'DD-oodle Sync Companion',
  description: 'Read-only study plan and assessment webhook bridge.',
  environment: 'sandbox',
  tier: 'developer_pro',
  redirectUris: ['https://partner.example.org/oauth/callback'],
  allowedScopes: ['study-plans:read', 'tests:read'],
  rateLimitPerMinute: 300,
  status: 'active',
  createdAt: '2026-11-20T12:00:00.000Z',
  updatedAt: '2026-12-02T12:00:00.000Z',
};

const sampleDevCred: DeveloperCredentialClient = {
  id: 'cred-1',
  schemaVersion: 1,
  appId: 'app-1',
  ownerUserId: 'nikhil-1',
  tenantId: null,
  keyPrefix: 'sb_live_demo1',
  scopes: ['study-plans:read'],
  status: 'active',
  expiresAt: null,
  lastUsedAt: '2026-12-04T09:15:00.000Z',
  rotatedFromCredentialId: null,
  createdAt: '2026-11-20T12:05:00.000Z',
  revokedAt: null,
};

const sampleWebhook: DeveloperWebhookEndpointClient = {
  id: 'wh-1',
  schemaVersion: 1,
  appId: 'app-1',
  ownerUserId: 'nikhil-1',
  tenantId: null,
  url: 'https://partner.example.org/webhooks/studybuddy',
  subscribedEvents: ['test_attempt.submitted'],
  signingSecretLast4: '9a2b',
  status: 'active',
  createdAt: '2026-11-21T10:00:00.000Z',
  updatedAt: '2026-11-21T10:00:00.000Z',
};

const sampleUsageMeter: DeveloperUsageMeterClient = {
  id: 'usage-1',
  schemaVersion: 1,
  appId: 'app-1',
  tenantId: null,
  periodKey: '2026-12',
  environment: 'sandbox',
  counts: {
    api_requests: 12450,
    completed_attempts: 410,
    ai_evaluated_answers: 85,
    webhook_deliveries: 620,
    active_learners: 190,
  },
  monthlyRequestQuota: 250000,
  updatedAt: '2026-12-05T11:00:00.000Z',
};

const sampleConnection: InstitutionIntegrationConnectionClient = {
  id: 'conn-1',
  schemaVersion: 1,
  institutionId: 'inst-nalanda-1',
  partnerKind: 'ddoodle',
  partnerDisplayName: 'DD-oodle Companion LMS',
  externalTenantId: 'ddoodle-tenant-9',
  developerAppId: 'app-1',
  webhookEndpointId: 'wh-1',
  enabledModules: ['assignments', 'assessments'],
  allowedReportingScopes: ['assignment_submissions', 'assessment_scores'],
  pilotMode: true,
  pilotConsentAcceptedByUserId: 'rohan-1',
  pilotConsentAcceptedAt: '2026-11-28T10:00:00.000Z',
  pilotConsentPolicyVersion: '1.0.0',
  status: 'active',
  createdByUserId: 'rohan-1',
  createdAt: '2026-11-28T10:00:00.000Z',
  updatedAt: '2026-11-28T10:00:00.000Z',
  revokedAt: null,
  revokedByUserId: null,
  revocationReason: null,
};

const samplePartnerLink: PartnerAccountLinkClient = {
  id: 'link-1',
  schemaVersion: 1,
  connectionId: 'conn-1',
  institutionId: 'inst-nalanda-1',
  userId: 'maya-1',
  partnerKind: 'ddoodle',
  externalTenantId: 'ddoodle-tenant-9',
  partnerExternalUserId: 'ddoodle-user-42',
  linkMethod: 'sso_oauth',
  learnerConsentAccepted: true,
  learnerConsentGrantedAt: '2026-11-29T09:00:00.000Z',
  learnerConsentPolicyVersion: '1.0.0',
  status: 'active',
  linkedAt: '2026-11-29T09:00:00.000Z',
  revokedAt: null,
  revokedByUserId: null,
  updatedAt: '2026-11-29T09:00:00.000Z',
};

const sampleDispatch: IntegrationDistributionDispatchClient = {
  id: 'disp-1',
  schemaVersion: 1,
  connectionId: 'conn-1',
  institutionId: 'inst-nalanda-1',
  kind: 'assignment',
  sourceAssignmentId: 'asg-1',
  sourceTestId: null,
  publishedSnapshotId: null,
  targetCohortIds: ['cohort-1'],
  targetLearnerUserIds: [],
  targetedLearnerCount: 12,
  webhookDeliveryId: null,
  dispatchedByUserId: 'rohan-1',
  dispatchedAt: '2026-12-02T08:00:00.000Z',
  notes: 'Physics Mock Assignment Dispatch',
};

const sampleMonitoring: IntegrationMonitoringSummaryClient = {
  connectionId: 'conn-1',
  institutionId: 'inst-nalanda-1',
  partnerKind: 'ddoodle',
  status: 'active',
  pilotMode: true,
  activeAccountLinksCount: 1,
  revokedAccountLinksCount: 0,
  dispatchesCount: 1,
  webhookDeliveryCounts: {
    pending: 0,
    retrying: 0,
    delivered: 3,
    deadLetter: 2,
  },
  recentEvents: [],
};

const sampleHealthProbe: PlatformHealthProbeClient = {
  checkedAt: '2026-12-06T09:00:00.000Z',
  overallStatus: 'degraded',
  persistenceConfigured: true,
  paymentGatewayConfigured: false,
  liveProviderConfigured: false,
  openCriticalIncidentsCount: 0,
  activeKillSwitchesCount: 1,
  boundaryNote: 'Boolean flags only.',
};

const sampleResidencyPolicy: DataResidencyPolicyClient = {
  id: 'res-1',
  schemaVersion: 1,
  scope: 'platform_default',
  institutionId: null,
  primaryRegion: 'asia-south1',
  backupRegion: 'europe-west1',
  crossRegionExportAllowed: false,
  auditRetentionDays: 365,
  webhookLogRetentionDays: 30,
  softDeleteGraceDays: 30,
  updatedByUserId: 'aarav-1',
  createdAt: '2026-11-28T00:00:00.000Z',
  updatedAt: '2026-12-01T10:00:00.000Z',
};

const sampleAnalytics: PlatformAggregateAnalyticsClient = {
  generatedAt: '2026-12-06T09:00:00.000Z',
  scope: 'platform',
  institutionId: null,
  totalActiveFlags: 2,
  activeKillSwitches: 1,
  openIncidentsBySeverity: { sev1: 0, sev2: 1, sev3: 0, sev4: 0 },
  completedDrDrillsCount: 1,
  queuedLifecycleJobsCount: 1,
  commerceReconciliationBalanced: true,
  zeroPiiBoundaryNote: 'Zero PII included.',
};

const sampleReadiness: ReleaseReadinessEvaluationClient = {
  id: 'eval-1',
  schemaVersion: 1,
  evaluatedByUserId: 'aarav-1',
  verdict: 'NO_GO',
  gates: [
    {
      gateId: 'no_open_sev1_incidents',
      label: 'Zero Open SEV-1 Incidents',
      requiredForProduction: true,
      status: 'pass',
      detail: 'No SEV-1 open.',
    },
    {
      gateId: 'payment_adapter',
      label: 'Payment Gateway Configured',
      requiredForProduction: true,
      status: 'fail',
      detail: 'Payment adapter missing.',
    },
  ],
  blockingGateIds: ['payment_adapter'],
  evaluatedAt: '2026-12-06T09:05:00.000Z',
};

const sampleSlo: PlatformSloDefinitionClient = {
  id: 'slo-1',
  schemaVersion: 1,
  subsystem: 'exam_delivery',
  targetAvailabilityPct: 99.9,
  targetP95LatencyMs: 400,
  windowDays: 30,
  maxErrorBudgetBurnRate: 2,
  updatedByUserId: 'aarav-1',
  updatedAt: '2026-12-01T12:00:00.000Z',
};

const sampleSloEval: SloEvaluationResultClient = {
  subsystem: 'exam_delivery',
  targetAvailabilityPct: 99.9,
  observedAvailabilityPct: 99.95,
  targetP95LatencyMs: 400,
  observedP95LatencyMs: 220,
  errorBudgetConsumedPct: 10,
  burnRate: 0.5,
  status: 'healthy',
};

const sampleFlag: FeatureFlagClient = {
  id: 'flag-1',
  schemaVersion: 1,
  key: 'ai_assisted_bulk_import_auto_publish',
  description: 'Auto publish AI assisted imports',
  enabled: false,
  killSwitchActive: true,
  rolloutPercentage: 0,
  allowedTenantIds: [],
  allowedUserIds: [],
  updatedByUserId: 'aarav-1',
  createdAt: '2026-11-28T00:00:00.000Z',
  updatedAt: '2026-12-01T08:00:00.000Z',
};

const sampleIncident: PlatformIncidentClient = {
  id: 'inc-1',
  schemaVersion: 1,
  title: 'Elevated checkout webhook retry latency',
  subsystem: 'commerce_ledger',
  severity: 'sev2',
  status: 'open',
  openedByUserId: 'aarav-1',
  timeline: [
    {
      status: 'open',
      actorUserId: 'aarav-1',
      note: 'Investigating queue backlog.',
      recordedAt: '2026-12-06T08:30:00.000Z',
    },
  ],
  openedAt: '2026-12-06T08:30:00.000Z',
  resolvedAt: null,
  updatedAt: '2026-12-06T08:30:00.000Z',
};

const sampleDrDrill: DisasterRecoveryDrillClient = {
  id: 'dr-1',
  schemaVersion: 1,
  region: 'asia-south1',
  targetRpoSeconds: 300,
  targetRtoSeconds: 900,
  observedRpoSeconds: 120,
  observedRtoSeconds: 420,
  backupChecksum: 'sha256:dr-verified-2026',
  passed: true,
  conductedByUserId: 'aarav-1',
  notes: 'Staging restore verified.',
  conductedAt: '2026-12-03T06:00:00.000Z',
};

const sampleLifecycleJob: DataLifecycleJobClient = {
  id: 'job-1',
  schemaVersion: 1,
  idempotencyKey: 'idem-1',
  kind: 'learner_personal_export',
  requestedByUserId: 'maya-1',
  subjectUserId: 'maya-1',
  institutionId: null,
  status: 'queued',
  region: 'asia-south1',
  preserveUniversalPersonalAccount: true,
  artifactChecksum: null,
  summaryNote: 'Export requested.',
  createdAt: '2026-12-05T10:15:00.000Z',
  updatedAt: '2026-12-05T10:15:00.000Z',
  completedAt: null,
};

describe('Phase 22 P22-04 operations, integrations, developer, live, institution & account redesign', () => {
  it('renders Select without duplicate chevron overlay (single native browser arrow)', () => {
    const html = renderToStaticMarkup(
      createElement(Select, {
        label: 'Region',
        options: [
          { value: 'asia-south1', label: 'Asia South 1' },
          { value: 'europe-west1', label: 'Europe West 1' },
        ],
        value: 'asia-south1',
        onChange: () => {},
      }),
    );

    expect(html).toContain('<select');
    expect(html).not.toContain('lucide-chevron-down');
    expect(html).not.toContain('appearance-none');
  });

  it('renders redesigned InstitutionWorkspaceView (populated & empty) with drawers, KPIs, and boundary', () => {
    const html = renderWithToast(
      createElement(InstitutionWorkspaceView, {
        userId: 'rohan-1',
        initialInstitutions: [sampleInstitutionSummary],
        initialCohorts: [sampleCohort],
        initialDistributions: [sampleNotice],
        initialActiveTab: 'cohorts',
        persistenceConfigured: true,
      }),
    );
    expect(html).toContain('Nalanda Senior Academy');
    expect(html).toContain('New Institution');
    expect(html).toContain('Add Member');
    expect(html).toContain('Create Cohort');
    expect(html).toContain('Publish Notice');
    expect(html).toContain('Institutions');
    expect(html).toContain('Active Roles');
    expect(html).toContain('Personal vs. Institutional Boundary');

    const emptyHtml = renderWithToast(
      createElement(InstitutionWorkspaceView, {
        userId: 'rohan-1',
        initialInstitutions: [],
        persistenceConfigured: true,
      }),
    );
    expect(emptyHtml).toContain('No institutional memberships yet');
  });

  it('renders redesigned AssignmentsWorkspaceView (populated & empty) with KPIs, drawers, and deterministic UTC dates', () => {
    const html = renderWithToast(
      createElement(AssignmentsWorkspaceView, {
        userId: 'kavita-1',
        initialInstitutions: [sampleInstitutionSummary],
        initialAssignments: [sampleAssignment],
        initialCohorts: [sampleCohort],
        initialManagedAssignments: [sampleAssignment],
        initialActiveTab: 'learner',
        persistenceConfigured: true,
      }),
    );
    expect(html).toContain('Personal Schedule Protected');
    expect(html).toContain('New Assignment');
    expect(html).toContain('Distribute');
    expect(html).toContain('Active Assignments');
    expect(html).toContain('2026-12-12 18:00 UTC');

    const emptyHtml = renderWithToast(
      createElement(AssignmentsWorkspaceView, {
        userId: 'kavita-1',
        initialInstitutions: [],
        persistenceConfigured: true,
      }),
    );
    expect(emptyHtml).toContain('No assignments selectively distributed to you');
  });

  it('renders redesigned LiveLearningWorkspaceView (populated & empty) with ADR-0012 banner and UTC window', () => {
    const html = renderWithToast(
      createElement(LiveLearningWorkspaceView, {
        userId: 'kavita-1',
        institutions: [{ id: 'inst-nalanda-1', name: 'Nalanda Senior Academy', roles: ['teacher'] }],
        initialSessions: [sampleLiveItem],
        initialAccessView: null,
        initialAttendanceSummary: sampleLiveAttendanceSummary,
        providerConfigured: false,
        persistenceConfigured: true,
      }),
    );
    expect(html).toContain('Schedule Live Session');
    expect(html).toContain('Live Now');
    expect(html).toContain('LIVE_PROVIDER_NOT_CONFIGURED');
    expect(html).toContain('2026-12-05 14:00 UTC');

    const emptyHtml = renderWithToast(
      createElement(LiveLearningWorkspaceView, {
        userId: 'kavita-1',
        institutions: [],
        initialSessions: [],
        initialAccessView: null,
        initialAttendanceSummary: null,
        providerConfigured: false,
        persistenceConfigured: true,
      }),
    );
    expect(emptyHtml).toContain('No live learning sessions available yet');
  });

  it('renders redesigned DeveloperPortalView (populated & empty) with quota MasteryBar, drawers, and UTC timestamps', () => {
    const html = renderWithToast(
      createElement(DeveloperPortalView, {
        userId: 'nikhil-1',
        initialApps: [sampleDeveloperApp],
        initialCredentialsByApp: { 'app-1': [sampleDevCred] },
        initialWebhooksByApp: { 'app-1': [sampleWebhook] },
        initialDeliveriesByApp: { 'app-1': [] },
        initialUsageByApp: { 'app-1': sampleUsageMeter },
        initialActiveTab: 'usage',
        persistenceConfigured: true,
      }),
    );
    expect(html).toContain('Register App');
    expect(html).toContain('Add Webhook');
    expect(html).toContain('OAuth 2.0 PKCE Guide');
    expect(html).toContain('Monthly API Quota');
    expect(html).toContain('2026-11-20 12:05 UTC');
    expect(html).toContain('role="progressbar"');

    const emptyHtml = renderWithToast(
      createElement(DeveloperPortalView, {
        userId: 'nikhil-1',
        initialApps: [],
        initialCredentialsByApp: {},
        initialWebhooksByApp: {},
        initialDeliveriesByApp: {},
        initialUsageByApp: {},
        persistenceConfigured: true,
      }),
    );
    expect(emptyHtml).toContain('Register your first Developer Platform application');
  });

  it('renders redesigned IntegrationsPortalView (populated & empty) with KPI strip, drawers, and UTC dates', () => {
    const html = renderWithToast(
      createElement(IntegrationsPortalView, {
        userId: 'nikhil-1',
        institutions: [
          {
            id: 'inst-nalanda-1',
            name: 'Nalanda Senior Academy',
            roles: ['institution_admin'],
          },
        ],
        initialConnections: [sampleConnection],
        initialLinks: [samplePartnerLink],
        initialDispatches: [sampleDispatch],
        initialMonitoring: sampleMonitoring,
        persistenceConfigured: true,
      }),
    );
    expect(html).toContain('Ecosystem Partners');
    expect(html).toContain('SSO Links');
    expect(html).toContain('Register Partner');
    expect(html).toContain('Link Partner SSO');
    expect(html).toContain('New Selective Dispatch');
    expect(html).toContain('2026-11-28 10:00 UTC');

    const emptyHtml = renderWithToast(
      createElement(IntegrationsPortalView, {
        userId: 'nikhil-1',
        institutions: [],
        initialConnections: [],
        initialLinks: [],
        initialDispatches: [],
        initialMonitoring: null,
        persistenceConfigured: true,
      }),
    );
    expect(emptyHtml).toContain('No institutional DD-oodle or LMS integrations yet');
  });

  it('renders redesigned PlatformOpsWorkspaceView (operator & non-operator boundary + governance MasteryBars)', () => {
    const operatorHtml = renderWithToast(
      createElement(PlatformOpsWorkspaceView, {
        userId: 'aarav-1',
        isOperator: true,
        runtimeMode: 'demo',
        institutions: [
          {
            id: 'inst-nalanda-1',
            name: 'Nalanda Senior Academy',
            roles: ['institution_admin'],
          },
        ],
        initialHealthProbe: sampleHealthProbe,
        initialResidencyPolicy: sampleResidencyPolicy,
        initialAnalytics: sampleAnalytics,
        initialReadinessEvaluation: sampleReadiness,
        initialSlos: [sampleSlo],
        initialFlags: [sampleFlag],
        initialIncidents: [sampleIncident],
        initialDrDrills: [sampleDrDrill],
        initialLifecycleJobs: [sampleLifecycleJob],
        initialSloEvaluations: [sampleSloEval],
        initialActiveTab: 'governance',
        persistenceConfigured: true,
      }),
    );
    expect(operatorHtml).toContain('Operations &amp; Governance');
    expect(operatorHtml).toContain('Runtime: demo');
    expect(operatorHtml).toContain('Active Kill Switches');
    expect(operatorHtml).toContain('Feature Flag / Kill Switch');
    expect(operatorHtml).toContain('Log Incident');
    expect(operatorHtml).toContain('Record DR Drill');
    expect(operatorHtml).toContain('Save SLO');
    expect(operatorHtml).toContain('ai_assisted_bulk_import_auto_publish');
    expect(operatorHtml).toContain('role="progressbar"');
    expect(operatorHtml).toContain('<circle');

    const learnerHtml = renderWithToast(
      createElement(PlatformOpsWorkspaceView, {
        userId: 'maya-1',
        isOperator: false,
        runtimeMode: 'demo',
        institutions: [],
        initialHealthProbe: sampleHealthProbe,
        initialResidencyPolicy: sampleResidencyPolicy,
        initialAnalytics: null,
        initialReadinessEvaluation: null,
        initialSlos: [],
        initialFlags: [],
        initialIncidents: [],
        initialDrDrills: [],
        initialLifecycleJobs: [sampleLifecycleJob],
        initialActiveTab: 'readiness',
        persistenceConfigured: true,
      }),
    );
    expect(learnerHtml).toContain('ADR-0013 Operator Boundary');
    expect(learnerHtml).toContain('2026-12-05 10:15 UTC');
    expect(learnerHtml).not.toContain('Run Release Readiness Evaluation');
    expect(learnerHtml).not.toContain('Feature Flag / Kill Switch');
  });

  it('renders redesigned AccountPreferencesPanel (populated & unconfigured) with header, roles, sign-out controls, and UTC dates', () => {
    const html = renderWithThemeAndToast(
      createElement(AccountPreferencesPanel, {
        initialProfile: {
          userId: 'maya-1',
          ownerUserId: 'maya-1',
          workspaceScope: 'personal',
          schemaVersion: 1,
          email: 'maya.sen@studybuddy.demo',
          emailVerified: true,
          displayName: 'Maya Sen',
          preferredLocale: 'en-IN',
          timezone: 'Asia/Kolkata',
          updatedAt: '2026-12-04T15:45:00.000Z',
        },
        initialSavedTheme: {
          schemaVersion: 1,
          mode: 'dark',
          presetId: 'ocean',
          channels: {
            primary: '#1E3A8A',
            secondary: '#0F766E',
            accent: '#D97706',
          },
          updatedAt: '2026-12-04T16:00:00.000Z',
        },
        persistenceConfigured: true,
        sessionRoles: ['independent_learner', 'student'],
        memberships: [{ institutionId: 'inst-nalanda-1', roles: ['student'] }],
      }),
    );
    expect(html).toContain('Account &amp; Security');
    expect(html).toContain('href="/theme"');
    expect(html).toContain('Active Roles');
    expect(html).toContain('Institution Links');
    expect(html).toContain('Sign out current session');
    expect(html).toContain('Revoke all devices');
    expect(html).toContain('2026-12-04 15:45 UTC');
    expect(html).toContain('2026-12-04 16:00 UTC');

    const unconfiguredHtml = renderWithThemeAndToast(
      createElement(AccountPreferencesPanel, {
        initialProfile: null,
        initialSavedTheme: null,
        persistenceConfigured: false,
      }),
    );
    expect(unconfiguredHtml).toContain('Firestore persistence is not configured in this environment');
  });

  it('satisfies static hygiene across src/app, src/components, and src/', () => {
    const root = process.cwd();
    const uiFiles = [
      ...collectFiles(path.join(root, 'src', 'app'), ['.ts', '.tsx']),
      ...collectFiles(path.join(root, 'src', 'components'), ['.ts', '.tsx']),
    ];

    for (const filePath of uiFiles) {
      const content = readFileSync(filePath, 'utf8');
      const rel = path.relative(root, filePath).replace(/\\/g, '/');

      if (!rel.endsWith('src/app/globals.css')) {
        expect(content, `${rel} must not contain inline #hex literals`).not.toMatch(
          /#[0-9a-fA-F]{3,8}\b/,
        );
      }
      expect(content, `${rel} must not reference invalid --color-status-*`).not.toContain(
        '--color-status-',
      );
      expect(content, `${rel} must not reference invalid --color-brand-primary-contrast`).not.toContain(
        '--color-brand-primary-contrast',
      );
      expect(content, `${rel} must not reference invalid --radius-xl`).not.toContain(
        '--radius-xl',
      );
    }

    const componentFiles = collectFiles(path.join(root, 'src', 'components'), ['.ts', '.tsx']);
    for (const filePath of componentFiles) {
      const content = readFileSync(filePath, 'utf8');
      const rel = path.relative(root, filePath).replace(/\\/g, '/');
      expect(content, `${rel} must not import @/server/`).not.toContain('@/server/');
    }

    const allSrcFiles = collectFiles(path.join(root, 'src'), ['.ts', '.tsx']);
    for (const filePath of allSrcFiles) {
      const content = readFileSync(filePath, 'utf8');
      const rel = path.relative(root, filePath).replace(/\\/g, '/');
      expect(content, `${rel} must not link/redirect to /login`).not.toMatch(
        /(['"`])\/login\1/,
      );
    }
  });
});
