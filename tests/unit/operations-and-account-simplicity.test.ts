import fs from 'node:fs';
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
  usePathname: () => '/app/institutions',
  useSearchParams: () => new URLSearchParams(),
}));

import { ThemeProvider } from '@/components/theme/ThemeProvider';
import { ToastProvider } from '@/components/ui/Toast';
import { AccountPreferencesPanel } from '@/components/account/AccountPreferencesPanel';
import { AssignmentsWorkspaceView } from '@/components/workspace/AssignmentsWorkspaceView';
import { DeveloperPortalView } from '@/components/workspace/DeveloperPortalView';
import { InstitutionWorkspaceView } from '@/components/workspace/InstitutionWorkspaceView';
import { IntegrationsPortalView } from '@/components/workspace/IntegrationsPortalView';
import { LiveLearningWorkspaceView } from '@/components/workspace/LiveLearningWorkspaceView';
import { PlatformOpsWorkspaceView } from '@/components/workspace/PlatformOpsWorkspaceView';
import type {
  DeveloperAppClient,
  DeveloperCredentialClient,
  DeveloperUsageMeterClient,
  DeveloperWebhookEndpointClient,
} from '@/components/workspace/developerClientTypes';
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

const ROOT_DIR = process.cwd();

const EVERYDAY_VIEW_AND_PORTAL_FILES = [
  'src/components/workspace/InstitutionWorkspaceView.tsx',
  'src/components/workspace/AssignmentsWorkspaceView.tsx',
  'src/components/workspace/LiveLearningWorkspaceView.tsx',
  'src/components/account/AccountPreferencesPanel.tsx',
  'src/app/(app)/app/account/page.tsx',
  'src/app/(institution)/institution/page.tsx',
  'src/app/(creator)/creator/page.tsx',
  'src/app/(admin)/admin/page.tsx',
] as const;

const TECHNICAL_ZONE_VIEW_FILES = [
  'src/components/workspace/DeveloperPortalView.tsx',
  'src/components/workspace/IntegrationsPortalView.tsx',
  'src/components/workspace/PlatformOpsWorkspaceView.tsx',
] as const;

const ALL_PHASE_26_04_CLIENT_FILES = [
  'src/components/workspace/InstitutionWorkspaceView.tsx',
  'src/components/workspace/AssignmentsWorkspaceView.tsx',
  'src/components/workspace/LiveLearningWorkspaceView.tsx',
  'src/components/account/AccountPreferencesPanel.tsx',
  'src/components/workspace/DeveloperPortalView.tsx',
  'src/components/workspace/IntegrationsPortalView.tsx',
  'src/components/workspace/PlatformOpsWorkspaceView.tsx',
] as const;

const FORBIDDEN_EVERYDAY_JARGON =
  /ADR-00\d*|Principle 15|PersonalPlanInstance|LIVE_PROVIDER_NOT_CONFIGURED|membership !== admin|fail[- ]closed|Zero-PII|zero learner PII|tenant_id|workspaceScope:\s*personal/i;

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
  personalScheduleBoundaryNote:
    'Joining live sessions never overwrites personal study schedules.',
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
  artifactChecksum:
    'sha256:0123456789abcdef0123456789abcdef0123456789abcdef0123456789abcdef',
  summaryNote: 'Export requested.',
  createdAt: '2026-12-05T10:15:00.000Z',
  updatedAt: '2026-12-05T10:15:00.000Z',
  completedAt: null,
};

describe('P26-04 Institutions, Assignments, Live Classes, Account, Developers, Integrations & Platform Ops — Simplicity & Progressive Disclosure', () => {
  it('renders all 4 everyday workspaces in populated and empty states with WorkspacePageHeader, infoPopover, More menu, and zero internal jargon', () => {
    // 1. /app/institutions (InstitutionWorkspaceView)
    const instPopulated = renderWithToast(
      createElement(InstitutionWorkspaceView, {
        userId: 'rohan-1',
        initialInstitutions: [sampleInstitutionSummary],
        initialCohorts: [sampleCohort],
        initialDistributions: [sampleNotice],
        initialActiveTab: 'cohorts',
        persistenceConfigured: true,
      }),
    );
    expect(instPopulated).toContain('New Institution');
    expect(instPopulated).toContain('Your personal data stays yours');
    expect(instPopulated).toContain('aria-label="More actions"');
    expect(instPopulated).not.toMatch(FORBIDDEN_EVERYDAY_JARGON);

    const instEmpty = renderWithToast(
      createElement(InstitutionWorkspaceView, {
        userId: 'rohan-1',
        initialInstitutions: [],
        persistenceConfigured: true,
      }),
    );
    expect(instEmpty).toContain('Your personal data stays yours');
    expect(instEmpty).not.toMatch(FORBIDDEN_EVERYDAY_JARGON);

    // 2. /app/assignments (AssignmentsWorkspaceView)
    const asgPopulated = renderWithToast(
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
    expect(asgPopulated).toContain('New Assignment');
    expect(asgPopulated).toContain('Your study plan stays yours');
    expect(asgPopulated).toContain('aria-label="More actions"');
    expect(asgPopulated).not.toMatch(FORBIDDEN_EVERYDAY_JARGON);

    const asgEmpty = renderWithToast(
      createElement(AssignmentsWorkspaceView, {
        userId: 'kavita-1',
        initialInstitutions: [],
        persistenceConfigured: true,
      }),
    );
    expect(asgEmpty).toContain('Your study plan stays yours');
    expect(asgEmpty).not.toMatch(FORBIDDEN_EVERYDAY_JARGON);

    // 3. /app/live (LiveLearningWorkspaceView)
    const livePopulated = renderWithToast(
      createElement(LiveLearningWorkspaceView, {
        userId: 'kavita-1',
        institutions: [
          { id: 'inst-nalanda-1', name: 'Nalanda Senior Academy', roles: ['teacher'] },
        ],
        initialSessions: [sampleLiveItem],
        initialAccessView: null,
        initialAttendanceSummary: sampleLiveAttendanceSummary,
        providerConfigured: false,
        persistenceConfigured: true,
      }),
    );
    expect(livePopulated).toContain('Schedule Session');
    expect(livePopulated).toContain('How class access &amp; replays work');
    expect(livePopulated).toContain('External meeting links active');
    expect(livePopulated).toContain('aria-label="More actions"');
    expect(livePopulated).not.toMatch(FORBIDDEN_EVERYDAY_JARGON);

    const liveEmpty = renderWithToast(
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
    expect(liveEmpty).toContain('How class access &amp; replays work');
    expect(liveEmpty).not.toMatch(FORBIDDEN_EVERYDAY_JARGON);

    // 4. /app/account (AccountPreferencesPanel)
    const accountPopulated = renderWithThemeAndToast(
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
    expect(accountPopulated).toContain('Your account &amp; privacy');
    expect(accountPopulated).toContain('aria-label="More actions"');
    expect(accountPopulated).not.toMatch(FORBIDDEN_EVERYDAY_JARGON);

    const accountEmpty = renderWithThemeAndToast(
      createElement(AccountPreferencesPanel, {
        initialProfile: null,
        initialSavedTheme: null,
        persistenceConfigured: false,
      }),
    );
    expect(accountEmpty).toContain('Firestore persistence is not configured');
    expect(accountEmpty).not.toMatch(FORBIDDEN_EVERYDAY_JARGON);
  });

  it('renders all 3 technical-zone workspaces decluttered while retaining accurate technical terms and security boundaries', () => {
    // 5. /app/developers (DeveloperPortalView)
    const devPopulated = renderWithToast(
      createElement(DeveloperPortalView, {
        userId: 'nikhil-1',
        initialApps: [sampleDeveloperApp],
        initialCredentialsByApp: { 'app-1': [sampleDevCred] },
        initialWebhooksByApp: { 'app-1': [sampleWebhook] },
        initialDeliveriesByApp: { 'app-1': [] },
        initialUsageByApp: { 'app-1': sampleUsageMeter },
        initialActiveTab: 'apps',
        persistenceConfigured: true,
      }),
    );
    expect(devPopulated).toContain('Register App');
    expect(devPopulated).toContain('OAuth 2.0, API keys &amp; signed webhooks');
    expect(devPopulated).toContain('aria-label="More actions"');
    expect(devPopulated).toContain('sb_live_demo1');

    const devEmpty = renderWithToast(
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
    expect(devEmpty).toContain('OAuth 2.0, API keys &amp; signed webhooks');

    // 6. /app/integrations (IntegrationsPortalView)
    const intPopulated = renderWithToast(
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
    expect(intPopulated).toContain('Link Partner SSO');
    expect(intPopulated).toContain('Scoped partner sign-in &amp; consent');
    expect(intPopulated).toContain('aria-label="More actions"');
    expect(intPopulated).toContain('DD-oodle Companion LMS');

    const intEmpty = renderWithToast(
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
    expect(intEmpty).toContain('Scoped partner sign-in &amp; consent');

    // 7. /app/platform-ops (PlatformOpsWorkspaceView)
    const opsOperator = renderWithToast(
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
        initialActiveTab: 'lifecycle',
        persistenceConfigured: true,
      }),
    );
    expect(opsOperator).toContain('Feature Flag / Kill Switch');
    expect(opsOperator).toContain('Release readiness, SLOs &amp; privacy lifecycle');
    expect(opsOperator).toContain('aria-label="More actions"');
    expect(opsOperator).toContain('break-all');

    const opsLearner = renderWithToast(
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
    expect(opsLearner).toContain('ADR-0013 Operator Boundary');
    expect(opsLearner).not.toContain('Feature Flag / Kill Switch');
  });

  it('enforces static hygiene across all P26-04 files and zero leaked jargon in everyday views & role portals', () => {
    const emojiPattern = /[\u{1F300}-\u{1FAFF}\u{2600}-\u{27BF}]/u;

    for (const relPath of [...EVERYDAY_VIEW_AND_PORTAL_FILES, ...TECHNICAL_ZONE_VIEW_FILES]) {
      const content = fs.readFileSync(path.join(ROOT_DIR, relPath), 'utf8');
      expect(content, `${relPath} must not contain #hex literals`).not.toMatch(
        /#[0-9a-fA-F]{3,8}\b/,
      );
      expect(
        content,
        `${relPath} must not reference non-existent --color-status-* tokens`,
      ).not.toContain('--color-status-');
      expect(
        content,
        `${relPath} must not use emoji characters as UI icons`,
      ).not.toMatch(emojiPattern);
    }

    for (const relPath of ALL_PHASE_26_04_CLIENT_FILES) {
      const content = fs.readFileSync(path.join(ROOT_DIR, relPath), 'utf8');
      expect(content, `${relPath} must not import @/server/`).not.toContain('@/server/');
    }

    for (const relPath of EVERYDAY_VIEW_AND_PORTAL_FILES) {
      const content = fs.readFileSync(path.join(ROOT_DIR, relPath), 'utf8');
      expect(
        content,
        `${relPath} must not leak internal engineering jargon`,
      ).not.toMatch(FORBIDDEN_EVERYDAY_JARGON);
    }
  });
});
