'use client';

import Link from 'next/link';
import { useMemo, useState, type FormEvent } from 'react';
import {
  Activity,
  AlertOctagon,
  AlertTriangle,
  Archive,
  ArrowUpRight,
  CheckCircle2,
  Clock,
  Database,
  Download,
  Flag,
  Gauge,
  Globe,
  HardDrive,
  Lock,
  PowerOff,
  RefreshCw,
  ShieldAlert,
  ShieldCheck,
  Trash2,
  X,
  XCircle,
} from 'lucide-react';
import { StateSurface } from '@/components/feedback/StateSurface';
import { WorkspaceIcon } from '@/components/layout/WorkspaceIcons';
import {
  Button,
  Collapsible,
  Input,
  Modal,
  Select,
  Tabs,
  Textarea,
  useToast,
  type SelectOption,
  type TabItem,
} from '@/components/ui';
import {
  MasteryBar,
  MetricStatTile,
  ProgressRing,
} from '@/components/ui/DataViz';
import {
  ActionDrawerForm,
  WorkspacePageHeader,
} from '@/components/workspace/WorkspaceChrome';
import { cn } from '@/lib/cn';
import {
  DATA_REGION_LABELS,
  INCIDENT_SEVERITY_LABELS,
  INCIDENT_STATUS_LABELS,
  LIFECYCLE_JOB_KIND_LABELS,
  LIFECYCLE_JOB_STATUS_LABELS,
  PLATFORM_SUBSYSTEM_LABELS,
  READINESS_VERDICT_LABELS,
  type DataLifecycleJobClient,
  type DataLifecycleJobStatusClient,
  type DataRegionCodeClient,
  type DataResidencyPolicyClient,
  type DisasterRecoveryDrillClient,
  type FeatureFlagClient,
  type FeatureFlagEvaluationClient,
  type IncidentSeverityClient,
  type IncidentStatusClient,
  type PlatformAggregateAnalyticsClient,
  type PlatformHealthProbeClient,
  type PlatformIncidentClient,
  type PlatformOpsInstitutionOptionClient,
  type PlatformSloDefinitionClient,
  type PlatformSubsystemClient,
  type ReadinessGateStatusClient,
  type ReleaseReadinessEvaluationClient,
  type SloEvaluationResultClient,
} from './platformOpsClientTypes';

const CSRF_HEADER_NAME = 'x-studybuddy-csrf';
const CSRF_HEADER_VALUE = '1';

export type PlatformOpsTabId = 'lifecycle' | 'readiness' | 'governance';

export interface PlatformOpsWorkspaceViewProps {
  readonly userId: string;
  readonly isOperator: boolean;
  readonly institutions: readonly PlatformOpsInstitutionOptionClient[];
  readonly initialHealthProbe: PlatformHealthProbeClient | null;
  readonly initialResidencyPolicy: DataResidencyPolicyClient | null;
  readonly initialAnalytics: PlatformAggregateAnalyticsClient | null;
  readonly initialReadinessEvaluation: ReleaseReadinessEvaluationClient | null;
  readonly initialSlos: readonly PlatformSloDefinitionClient[];
  readonly initialFlags: readonly FeatureFlagClient[];
  readonly initialIncidents: readonly PlatformIncidentClient[];
  readonly initialDrDrills: readonly DisasterRecoveryDrillClient[];
  readonly initialLifecycleJobs: readonly DataLifecycleJobClient[];
  readonly persistenceConfigured?: boolean;
  readonly initialError?: string | null;
  readonly initialActiveTab?: PlatformOpsTabId;
  readonly initialActionError?: string | null;
  readonly initialJobKindFilter?: string;
  readonly initialFlagFilter?: 'all' | 'enabled' | 'disabled' | 'kill_switch';
  readonly initialIncidentStatusFilter?: 'all' | IncidentStatusClient;
  readonly initialSloEvaluations?: readonly SloEvaluationResultClient[];
  readonly runtimeMode?: 'demo' | 'firebase_emulator' | 'firebase_live' | 'unconfigured';
}

interface ApiErrorPayload {
  readonly error?: {
    readonly code?: string;
    readonly message?: string;
  };
}

function formatIsoTimestamp(iso: string | null | undefined): string {
  if (!iso) {
    return 'Not recorded';
  }
  const ts = Date.parse(iso);
  if (Number.isNaN(ts)) {
    return iso;
  }
  return `${new Date(ts).toISOString().slice(0, 16).replace('T', ' ')} UTC`;
}

function generateClientIdempotencyKey(prefix: string): string {
  const randomSuffix =
    typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function'
      ? crypto.randomUUID().slice(0, 12)
      : Math.random().toString(36).slice(2, 12);
  return `${prefix}-${Date.now()}-${randomSuffix}`;
}

function StatusBadge({
  tone,
  icon,
  label,
}: {
  readonly tone: 'success' | 'warning' | 'danger' | 'info' | 'neutral';
  readonly icon: React.ReactNode;
  readonly label: string;
}) {
  const toneClasses = {
    success:
      'border-[var(--color-success)] bg-[var(--color-success-subtle)] text-[var(--color-success-ink)]',
    warning:
      'border-[var(--color-warning)] bg-[var(--color-warning-subtle)] text-[var(--color-warning-ink)]',
    danger:
      'border-[var(--color-danger)] bg-[var(--color-danger-subtle)] text-[var(--color-danger-ink)]',
    info: 'border-[var(--color-info)] bg-[var(--color-info-subtle)] text-[var(--color-info-ink)]',
    neutral:
      'border-[var(--color-border)] bg-[var(--color-surface-raised)] text-[var(--color-text-muted)]',
  }[tone];

  return (
    <span
      className={cn(
        'inline-flex max-w-full flex-wrap items-center gap-1.5 rounded-[var(--radius-sm)] border px-2 py-0.5 text-xs font-semibold whitespace-normal text-left leading-snug',
        toneClasses,
      )}
    >
      {icon}
      <span>{label}</span>
    </span>
  );
}

function lifecycleJobBadge(status: DataLifecycleJobStatusClient) {
  switch (status) {
    case 'completed':
      return (
        <StatusBadge
          tone="success"
          icon={<CheckCircle2 className="h-3.5 w-3.5" aria-hidden="true" />}
          label={LIFECYCLE_JOB_STATUS_LABELS[status]}
        />
      );
    case 'processing':
      return (
        <StatusBadge
          tone="info"
          icon={<RefreshCw className="h-3.5 w-3.5" aria-hidden="true" />}
          label={LIFECYCLE_JOB_STATUS_LABELS[status]}
        />
      );
    case 'queued':
      return (
        <StatusBadge
          tone="warning"
          icon={<Clock className="h-3.5 w-3.5" aria-hidden="true" />}
          label={LIFECYCLE_JOB_STATUS_LABELS[status]}
        />
      );
    case 'failed':
      return (
        <StatusBadge
          tone="danger"
          icon={<XCircle className="h-3.5 w-3.5" aria-hidden="true" />}
          label={LIFECYCLE_JOB_STATUS_LABELS[status]}
        />
      );
    case 'cancelled':
      return (
        <StatusBadge
          tone="neutral"
          icon={<X className="h-3.5 w-3.5" aria-hidden="true" />}
          label={LIFECYCLE_JOB_STATUS_LABELS[status]}
        />
      );
  }
}

function gateStatusBadge(status: ReadinessGateStatusClient) {
  switch (status) {
    case 'pass':
      return (
        <StatusBadge
          tone="success"
          icon={<CheckCircle2 className="h-3.5 w-3.5" aria-hidden="true" />}
          label="PASS"
        />
      );
    case 'warn':
      return (
        <StatusBadge
          tone="warning"
          icon={<AlertTriangle className="h-3.5 w-3.5" aria-hidden="true" />}
          label="WARN"
        />
      );
    case 'fail':
      return (
        <StatusBadge
          tone="danger"
          icon={<XCircle className="h-3.5 w-3.5" aria-hidden="true" />}
          label="FAIL"
        />
      );
  }
}

function sloStatusBadge(status: SloEvaluationResultClient['status']) {
  switch (status) {
    case 'healthy':
      return (
        <StatusBadge
          tone="success"
          icon={<CheckCircle2 className="h-3.5 w-3.5" aria-hidden="true" />}
          label="HEALTHY"
        />
      );
    case 'warning':
      return (
        <StatusBadge
          tone="warning"
          icon={<AlertTriangle className="h-3.5 w-3.5" aria-hidden="true" />}
          label="WARNING"
        />
      );
    case 'breached':
      return (
        <StatusBadge
          tone="danger"
          icon={<AlertOctagon className="h-3.5 w-3.5" aria-hidden="true" />}
          label="BREACHED"
        />
      );
  }
}

function incidentSeverityBadge(severity: IncidentSeverityClient) {
  switch (severity) {
    case 'sev1':
      return (
        <StatusBadge
          tone="danger"
          icon={<AlertOctagon className="h-3.5 w-3.5" aria-hidden="true" />}
          label={INCIDENT_SEVERITY_LABELS.sev1}
        />
      );
    case 'sev2':
      return (
        <StatusBadge
          tone="danger"
          icon={<ShieldAlert className="h-3.5 w-3.5" aria-hidden="true" />}
          label={INCIDENT_SEVERITY_LABELS.sev2}
        />
      );
    case 'sev3':
      return (
        <StatusBadge
          tone="warning"
          icon={<AlertTriangle className="h-3.5 w-3.5" aria-hidden="true" />}
          label={INCIDENT_SEVERITY_LABELS.sev3}
        />
      );
    case 'sev4':
      return (
        <StatusBadge
          tone="info"
          icon={<Activity className="h-3.5 w-3.5" aria-hidden="true" />}
          label={INCIDENT_SEVERITY_LABELS.sev4}
        />
      );
  }
}

function incidentStatusBadge(status: IncidentStatusClient) {
  switch (status) {
    case 'open':
      return (
        <StatusBadge
          tone="danger"
          icon={<AlertOctagon className="h-3.5 w-3.5" aria-hidden="true" />}
          label={INCIDENT_STATUS_LABELS.open}
        />
      );
    case 'mitigated':
      return (
        <StatusBadge
          tone="warning"
          icon={<Clock className="h-3.5 w-3.5" aria-hidden="true" />}
          label={INCIDENT_STATUS_LABELS.mitigated}
        />
      );
    case 'resolved':
      return (
        <StatusBadge
          tone="success"
          icon={<CheckCircle2 className="h-3.5 w-3.5" aria-hidden="true" />}
          label={INCIDENT_STATUS_LABELS.resolved}
        />
      );
    case 'postmortem_published':
      return (
        <StatusBadge
          tone="info"
          icon={<ShieldCheck className="h-3.5 w-3.5" aria-hidden="true" />}
          label={INCIDENT_STATUS_LABELS.postmortem_published}
        />
      );
  }
}

const REGION_OPTIONS: readonly SelectOption[] = [
  { value: 'asia-south1', label: DATA_REGION_LABELS['asia-south1'] },
  { value: 'us-central1', label: DATA_REGION_LABELS['us-central1'] },
  { value: 'europe-west1', label: DATA_REGION_LABELS['europe-west1'] },
];

const SUBSYSTEM_OPTIONS: readonly SelectOption[] = (
  Object.keys(PLATFORM_SUBSYSTEM_LABELS) as PlatformSubsystemClient[]
).map((key) => ({
  value: key,
  label: PLATFORM_SUBSYSTEM_LABELS[key],
}));

const INCIDENT_SEVERITY_OPTIONS: readonly SelectOption[] = [
  { value: 'sev1', label: INCIDENT_SEVERITY_LABELS.sev1 },
  { value: 'sev2', label: INCIDENT_SEVERITY_LABELS.sev2 },
  { value: 'sev3', label: INCIDENT_SEVERITY_LABELS.sev3 },
  { value: 'sev4', label: INCIDENT_SEVERITY_LABELS.sev4 },
];

const NEXT_INCIDENT_STATUS_OPTIONS: readonly SelectOption[] = [
  { value: 'mitigated', label: INCIDENT_STATUS_LABELS.mitigated },
  { value: 'resolved', label: INCIDENT_STATUS_LABELS.resolved },
  {
    value: 'postmortem_published',
    label: INCIDENT_STATUS_LABELS.postmortem_published,
  },
];

export function PlatformOpsWorkspaceView({
  userId,
  isOperator,
  institutions,
  initialHealthProbe,
  initialResidencyPolicy,
  initialAnalytics,
  initialReadinessEvaluation,
  initialSlos,
  initialFlags,
  initialIncidents,
  initialDrDrills,
  initialLifecycleJobs,
  persistenceConfigured = true,
  initialError = null,
  initialActiveTab = 'lifecycle',
  initialActionError = null,
  initialJobKindFilter = 'all',
  initialFlagFilter = 'all',
  initialIncidentStatusFilter = 'all',
  initialSloEvaluations = [],
  runtimeMode = 'unconfigured',
}: PlatformOpsWorkspaceViewProps) {
  const { pushToast } = useToast();

  const [activeTab, setActiveTab] =
    useState<PlatformOpsTabId>(initialActiveTab);
  const [selectedInstitutionId, setSelectedInstitutionId] = useState<string>(
    institutions[0]?.id ?? '',
  );
  const [sloDrawerOpen, setSloDrawerOpen] = useState(false);
  const [flagDrawerOpen, setFlagDrawerOpen] = useState(false);
  const [incidentDrawerOpen, setIncidentDrawerOpen] = useState(false);
  const [drDrawerOpen, setDrDrawerOpen] = useState(false);

  // Hydrated state
  const [healthProbe, setHealthProbe] =
    useState<PlatformHealthProbeClient | null>(initialHealthProbe);
  const [residencyPolicy, setResidencyPolicy] =
    useState<DataResidencyPolicyClient | null>(initialResidencyPolicy);
  const [analytics, setAnalytics] =
    useState<PlatformAggregateAnalyticsClient | null>(initialAnalytics);
  const [readinessEvaluation, setReadinessEvaluation] =
    useState<ReleaseReadinessEvaluationClient | null>(
      initialReadinessEvaluation,
    );
  const [slos, setSlos] = useState<readonly PlatformSloDefinitionClient[]>(
    initialSlos,
  );
  const [sloEvaluations, setSloEvaluations] = useState<
    readonly SloEvaluationResultClient[]
  >(initialSloEvaluations);
  const [flags, setFlags] = useState<readonly FeatureFlagClient[]>(initialFlags);
  const [incidents, setIncidents] = useState<readonly PlatformIncidentClient[]>(
    initialIncidents,
  );
  const [drDrills, setDrDrills] = useState<
    readonly DisasterRecoveryDrillClient[]
  >(initialDrDrills);
  const [lifecycleJobs, setLifecycleJobs] = useState<
    readonly DataLifecycleJobClient[]
  >(initialLifecycleJobs);

  // Error / loading state (preserves unsaved drafts, tab selection, and active filters on failure)
  const [loadError, setLoadError] = useState<string | null>(initialError);
  const [actionError, setActionError] = useState<string | null>(
    initialActionError,
  );
  const [busyAction, setBusyAction] = useState<string | null>(null);

  // Tab 1: Privacy & Data Lifecycle drafts
  const [exportRegion, setExportRegion] = useState<DataRegionCodeClient>(
    initialResidencyPolicy?.primaryRegion ?? 'asia-south1',
  );
  const [exportNote, setExportNote] = useState('');
  const [erasureModalOpen, setErasureModalOpen] = useState(false);
  const [erasureReason, setErasureReason] = useState('');
  const [erasureRegion, setErasureRegion] = useState<DataRegionCodeClient>(
    initialResidencyPolicy?.primaryRegion ?? 'asia-south1',
  );
  const [archiveNote, setArchiveNote] = useState('');
  const [jobKindFilter, setJobKindFilter] =
    useState<string>(initialJobKindFilter);
  const [flagFilter, setFlagFilter] = useState<
    'all' | 'enabled' | 'disabled' | 'kill_switch'
  >(initialFlagFilter);
  const [incidentStatusFilter, setIncidentStatusFilter] = useState<
    'all' | IncidentStatusClient
  >(initialIncidentStatusFilter);

  // Residency policy draft
  const [policyScope, setPolicyScope] = useState<
    'institution' | 'platform_default'
  >(institutions.length > 0 ? 'institution' : 'platform_default');
  const [primaryRegion, setPrimaryRegion] = useState<DataRegionCodeClient>(
    initialResidencyPolicy?.primaryRegion ?? 'asia-south1',
  );
  const [backupRegion, setBackupRegion] = useState<DataRegionCodeClient>(
    initialResidencyPolicy?.backupRegion ?? 'europe-west1',
  );
  const [crossRegionExportAllowed, setCrossRegionExportAllowed] = useState(
    initialResidencyPolicy?.crossRegionExportAllowed ?? false,
  );
  const [auditRetentionDays, setAuditRetentionDays] = useState(
    String(initialResidencyPolicy?.auditRetentionDays ?? 365),
  );
  const [webhookLogRetentionDays, setWebhookLogRetentionDays] = useState(
    String(initialResidencyPolicy?.webhookLogRetentionDays ?? 30),
  );
  const [softDeleteGraceDays, setSoftDeleteGraceDays] = useState(
    String(initialResidencyPolicy?.softDeleteGraceDays ?? 30),
  );

  // Tab 2: Release Readiness toggle
  const [stagedRolloutOptionalAdapters, setStagedRolloutOptionalAdapters] =
    useState(false);

  // Tab 3: Operator Governance drafts
  const [sloSubsystem, setSloSubsystem] =
    useState<PlatformSubsystemClient>('exam_delivery');
  const [sloTargetAvailability, setSloTargetAvailability] = useState('99.9');
  const [sloTargetLatency, setSloTargetLatency] = useState('400');
  const [sloWindowDays, setSloWindowDays] = useState('30');
  const [sloMaxBurnRate, setSloMaxBurnRate] = useState('2');
  const [sampleTotalRequests, setSampleTotalRequests] = useState('10000');
  const [sampleFailedRequests, setSampleFailedRequests] = useState('2');
  const [sampleObservedLatency, setSampleObservedLatency] = useState('240');

  // Feature flag & kill-switch drafts
  const [flagKey, setFlagKey] = useState('adaptive.planner.v2');
  const [flagDescription, setFlagDescription] = useState(
    'Controlled rollout for adaptive planner recommendations',
  );
  const [flagEnabled, setFlagEnabled] = useState(true);
  const [flagKillSwitch, setFlagKillSwitch] = useState(false);
  const [flagRolloutPct, setFlagRolloutPct] = useState('25');
  const [flagEvalUserId, setFlagEvalUserId] = useState(userId);
  const [flagEvalResult, setFlagEvalResult] =
    useState<FeatureFlagEvaluationClient | null>(null);
  const [killSwitchConfirmFlag, setKillSwitchConfirmFlag] =
    useState<FeatureFlagClient | null>(null);

  // Incident drafts
  const [incidentTitle, setIncidentTitle] = useState('');
  const [incidentSubsystem, setIncidentSubsystem] =
    useState<PlatformSubsystemClient>('exam_delivery');
  const [incidentSeverity, setIncidentSeverity] =
    useState<IncidentSeverityClient>('sev2');
  const [incidentNote, setIncidentNote] = useState('');
  const [transitionStatusById, setTransitionStatusById] = useState<
    Record<string, IncidentStatusClient>
  >({});
  const [transitionNoteById, setTransitionNoteById] = useState<
    Record<string, string>
  >({});

  // DR drill drafts
  const [drRegion, setDrRegion] = useState<DataRegionCodeClient>('asia-south1');
  const [drTargetRpo, setDrTargetRpo] = useState('300');
  const [drTargetRto, setDrTargetRto] = useState('900');
  const [drObservedRpo, setDrObservedRpo] = useState('120');
  const [drObservedRto, setDrObservedRto] = useState('420');
  const [drChecksum, setDrChecksum] = useState('sha256:dr-backup-verified');
  const [drNotes, setDrNotes] = useState('');

  const filteredJobs = useMemo(() => {
    if (jobKindFilter === 'all') {
      return lifecycleJobs;
    }
    return lifecycleJobs.filter((job) => job.kind === jobKindFilter);
  }, [lifecycleJobs, jobKindFilter]);

  const filteredFlags = useMemo(() => {
    switch (flagFilter) {
      case 'kill_switch':
        return flags.filter((flag) => flag.killSwitchActive);
      case 'enabled':
        return flags.filter((flag) => flag.enabled && !flag.killSwitchActive);
      case 'disabled':
        return flags.filter((flag) => !flag.enabled && !flag.killSwitchActive);
      default:
        return flags;
    }
  }, [flags, flagFilter]);

  const filteredIncidents = useMemo(() => {
    if (incidentStatusFilter === 'all') {
      return incidents;
    }
    return incidents.filter(
      (incident) => incident.status === incidentStatusFilter,
    );
  }, [incidents, incidentStatusFilter]);

  const institutionOptions = useMemo<SelectOption[]>(
    () =>
      institutions.map((inst) => ({
        value: inst.id,
        label: `${inst.name} (${inst.roles.join(', ')})`,
      })),
    [institutions],
  );

  const canManageInstitution = institutions.length > 0 && selectedInstitutionId !== '';
  const canEditResidencyPolicy = isOperator || canManageInstitution;

  async function parseResponse<T>(response: Response): Promise<T> {
    const payload = (await response.json().catch(() => ({}))) as T &
      ApiErrorPayload;
    if (!response.ok) {
      throw new Error(
        payload.error?.message ??
          `Request failed with status ${response.status}.`,
      );
    }
    return payload;
  }

  async function refreshOverviewAndLifecycle(institutionOverride?: string) {
    setBusyAction('refresh');
    setLoadError(null);
    try {
      const targetInstitution =
        institutionOverride !== undefined
          ? institutionOverride
          : selectedInstitutionId;
      const query =
        targetInstitution && (canManageInstitution || isOperator)
          ? `?institutionId=${encodeURIComponent(targetInstitution)}`
          : '';
      const [overviewRes, lifecycleRes] = await Promise.all([
        fetch(`/api/workspace/platform-ops/overview${query}`, {
          method: 'GET',
          cache: 'no-store',
        }),
        fetch(`/api/workspace/platform-ops/lifecycle${query}`, {
          method: 'GET',
          cache: 'no-store',
        }),
      ]);

      const overviewData = await parseResponse<{
        isOperator: boolean;
        healthProbe: PlatformHealthProbeClient;
        effectiveResidencyPolicy: DataResidencyPolicyClient | null;
        analytics: PlatformAggregateAnalyticsClient | null;
        latestReadinessEvaluation: ReleaseReadinessEvaluationClient | null;
        slos: PlatformSloDefinitionClient[];
        flags: FeatureFlagClient[];
        incidents: PlatformIncidentClient[];
        drDrills: DisasterRecoveryDrillClient[];
      }>(overviewRes);

      const lifecycleData = await parseResponse<{
        jobs: DataLifecycleJobClient[];
      }>(lifecycleRes);

      setHealthProbe(overviewData.healthProbe);
      setResidencyPolicy(overviewData.effectiveResidencyPolicy);
      setAnalytics(overviewData.analytics);
      setReadinessEvaluation(overviewData.latestReadinessEvaluation);
      setSlos(overviewData.slos);
      setFlags(overviewData.flags);
      setIncidents(overviewData.incidents);
      setDrDrills(overviewData.drDrills);
      setLifecycleJobs(lifecycleData.jobs);

      pushToast({
        variant: 'success',
        title: 'Platform telemetry refreshed',
        description: 'Latest privacy lifecycle and operational state loaded.',
      });
    } catch (error) {
      setLoadError(
        error instanceof Error
          ? error.message
          : 'Unable to refresh platform operations data.',
      );
    } finally {
      setBusyAction(null);
    }
  }

  async function handleRequestPersonalExport(event: FormEvent) {
    event.preventDefault();
    setBusyAction('request_export');
    setActionError(null);
    try {
      const res = await fetch('/api/workspace/platform-ops/lifecycle', {
        method: 'POST',
        headers: {
          'content-type': 'application/json',
          [CSRF_HEADER_NAME]: CSRF_HEADER_VALUE,
        },
        body: JSON.stringify({
          action: 'request_job',
          idempotencyKey: generateClientIdempotencyKey('export'),
          kind: 'learner_personal_export',
          subjectUserId: userId,
          region: exportRegion,
          summaryNote:
            exportNote.trim() || 'Self-service personal data export request.',
        }),
      });
      const data = await parseResponse<{
        job: DataLifecycleJobClient;
        alreadyProcessed: boolean;
      }>(res);
      setLifecycleJobs((prev) => [
        data.job,
        ...prev.filter((item) => item.id !== data.job.id),
      ]);
      setExportNote('');
      pushToast({
        variant: 'success',
        title: 'Personal export queued',
        description: `Job ${data.job.id} queued in ${data.job.region}.`,
      });
    } catch (error) {
      setActionError(
        error instanceof Error
          ? error.message
          : 'Unable to queue personal data export.',
      );
    } finally {
      setBusyAction(null);
    }
  }

  async function handleConfirmPersonalErasure() {
    setBusyAction('request_erasure');
    setActionError(null);
    try {
      const res = await fetch('/api/workspace/platform-ops/lifecycle', {
        method: 'POST',
        headers: {
          'content-type': 'application/json',
          [CSRF_HEADER_NAME]: CSRF_HEADER_VALUE,
        },
        body: JSON.stringify({
          action: 'request_job',
          idempotencyKey: generateClientIdempotencyKey('erasure'),
          kind: 'learner_personal_erasure',
          subjectUserId: userId,
          region: erasureRegion,
          summaryNote:
            erasureReason.trim() ||
            'Learner-initiated personal data erasure request.',
        }),
      });
      const data = await parseResponse<{
        job: DataLifecycleJobClient;
        alreadyProcessed: boolean;
      }>(res);
      setLifecycleJobs((prev) => [
        data.job,
        ...prev.filter((item) => item.id !== data.job.id),
      ]);
      setErasureReason('');
      setErasureModalOpen(false);
      pushToast({
        variant: 'warning',
        title: 'Personal erasure request queued',
        description:
          'Your erasure request is queued for soft-delete grace-period review.',
      });
    } catch (error) {
      setActionError(
        error instanceof Error
          ? error.message
          : 'Unable to queue personal erasure request.',
      );
    } finally {
      setBusyAction(null);
    }
  }

  async function handleRequestInstitutionArchive(event: FormEvent) {
    event.preventDefault();
    if (!selectedInstitutionId) {
      setActionError('Select an institution before requesting an archive.');
      return;
    }
    setBusyAction('request_archive');
    setActionError(null);
    try {
      const res = await fetch('/api/workspace/platform-ops/lifecycle', {
        method: 'POST',
        headers: {
          'content-type': 'application/json',
          [CSRF_HEADER_NAME]: CSRF_HEADER_VALUE,
        },
        body: JSON.stringify({
          action: 'request_job',
          idempotencyKey: generateClientIdempotencyKey('archive'),
          kind: 'institution_records_archive',
          institutionId: selectedInstitutionId,
          preserveUniversalPersonalAccount: true,
          summaryNote:
            archiveNote.trim() ||
            'Institution records archive (personal learner accounts preserved).',
        }),
      });
      const data = await parseResponse<{
        job: DataLifecycleJobClient;
        alreadyProcessed: boolean;
      }>(res);
      setLifecycleJobs((prev) => [
        data.job,
        ...prev.filter((item) => item.id !== data.job.id),
      ]);
      setArchiveNote('');
      pushToast({
        variant: 'success',
        title: 'Institution archive queued',
        description:
          'Institutional records archived; universal learner accounts remain untouched.',
      });
    } catch (error) {
      setActionError(
        error instanceof Error
          ? error.message
          : 'Unable to queue institution archive.',
      );
    } finally {
      setBusyAction(null);
    }
  }

  async function handleCompleteLifecycleJob(
    jobId: string,
    status: 'completed' | 'cancelled',
  ) {
    setBusyAction(`complete_${jobId}`);
    setActionError(null);
    try {
      const res = await fetch('/api/workspace/platform-ops/lifecycle', {
        method: 'POST',
        headers: {
          'content-type': 'application/json',
          [CSRF_HEADER_NAME]: CSRF_HEADER_VALUE,
        },
        body: JSON.stringify({
          action: 'complete_job',
          jobId,
          status,
          artifactChecksum:
            status === 'completed' ? `sha256:verified-${jobId}` : null,
          summaryNote:
            status === 'completed'
              ? 'Completed by platform operator.'
              : 'Cancelled by platform operator.',
        }),
      });
      const data = await parseResponse<{ job: DataLifecycleJobClient }>(res);
      setLifecycleJobs((prev) =>
        prev.map((item) => (item.id === data.job.id ? data.job : item)),
      );
      pushToast({
        variant: 'success',
        title: `Lifecycle job ${status}`,
        description: `Job ${data.job.id} updated to ${status}.`,
      });
    } catch (error) {
      setActionError(
        error instanceof Error
          ? error.message
          : 'Unable to update lifecycle job.',
      );
    } finally {
      setBusyAction(null);
    }
  }

  async function handleSaveResidencyPolicy(event: FormEvent) {
    event.preventDefault();
    setBusyAction('save_residency');
    setActionError(null);
    try {
      const scopeToUse =
        isOperator && policyScope === 'platform_default'
          ? 'platform_default'
          : 'institution';
      const res = await fetch('/api/workspace/platform-ops/governance', {
        method: 'POST',
        headers: {
          'content-type': 'application/json',
          [CSRF_HEADER_NAME]: CSRF_HEADER_VALUE,
        },
        body: JSON.stringify({
          action: 'upsert_residency_policy',
          scope: scopeToUse,
          institutionId:
            scopeToUse === 'institution' ? selectedInstitutionId : null,
          primaryRegion,
          backupRegion,
          crossRegionExportAllowed,
          auditRetentionDays: Number(auditRetentionDays),
          webhookLogRetentionDays: Number(webhookLogRetentionDays),
          softDeleteGraceDays: Number(softDeleteGraceDays),
        }),
      });
      const data = await parseResponse<{ policy: DataResidencyPolicyClient }>(
        res,
      );
      setResidencyPolicy(data.policy);
      pushToast({
        variant: 'success',
        title: 'Residency policy saved',
        description: `Primary region set to ${data.policy.primaryRegion}.`,
      });
    } catch (error) {
      setActionError(
        error instanceof Error
          ? error.message
          : 'Unable to save residency policy.',
      );
    } finally {
      setBusyAction(null);
    }
  }

  async function handleRunReadinessEvaluation() {
    setBusyAction('evaluate_readiness');
    setActionError(null);
    try {
      const res = await fetch('/api/workspace/platform-ops/governance', {
        method: 'POST',
        headers: {
          'content-type': 'application/json',
          [CSRF_HEADER_NAME]: CSRF_HEADER_VALUE,
        },
        body: JSON.stringify({
          action: 'evaluate_release_readiness',
          stagedRolloutOptionalAdapters,
        }),
      });
      const data = await parseResponse<{
        evaluation: ReleaseReadinessEvaluationClient;
      }>(res);
      setReadinessEvaluation(data.evaluation);
      pushToast({
        variant: data.evaluation.verdict === 'NO_GO' ? 'warning' : 'success',
        title: `Release readiness verdict: ${data.evaluation.verdict}`,
        description: `${data.evaluation.gates.length} gates evaluated (${data.evaluation.blockingGateIds.length} blocking).`,
      });
    } catch (error) {
      setActionError(
        error instanceof Error
          ? error.message
          : 'Unable to evaluate release readiness.',
      );
    } finally {
      setBusyAction(null);
    }
  }

  async function handleUpsertSlo(event: FormEvent) {
    event.preventDefault();
    setBusyAction('upsert_slo');
    setActionError(null);
    try {
      const res = await fetch('/api/workspace/platform-ops/governance', {
        method: 'POST',
        headers: {
          'content-type': 'application/json',
          [CSRF_HEADER_NAME]: CSRF_HEADER_VALUE,
        },
        body: JSON.stringify({
          action: 'upsert_slo',
          subsystem: sloSubsystem,
          targetAvailabilityPct: Number(sloTargetAvailability),
          targetP95LatencyMs: Number(sloTargetLatency),
          windowDays: Number(sloWindowDays),
          maxErrorBudgetBurnRate: Number(sloMaxBurnRate),
        }),
      });
      const data = await parseResponse<{ slo: PlatformSloDefinitionClient }>(
        res,
      );
      setSlos((prev) => [
        data.slo,
        ...prev.filter((item) => item.subsystem !== data.slo.subsystem),
      ]);
      setSloDrawerOpen(false);
      pushToast({
        variant: 'success',
        title: 'SLO definition updated',
        description: `${PLATFORM_SUBSYSTEM_LABELS[data.slo.subsystem]} target saved.`,
      });
    } catch (error) {
      setActionError(
        error instanceof Error
          ? error.message
          : 'Unable to save SLO definition.',
      );
    } finally {
      setBusyAction(null);
    }
  }

  async function handleEvaluateSloSample() {
    setBusyAction('evaluate_slos');
    setActionError(null);
    try {
      const res = await fetch('/api/workspace/platform-ops/governance', {
        method: 'POST',
        headers: {
          'content-type': 'application/json',
          [CSRF_HEADER_NAME]: CSRF_HEADER_VALUE,
        },
        body: JSON.stringify({
          action: 'evaluate_slos',
          samples: [
            {
              subsystem: sloSubsystem,
              totalRequests: Number(sampleTotalRequests),
              failedRequests: Number(sampleFailedRequests),
              observedP95LatencyMs: Number(sampleObservedLatency),
              windowHours: 24,
            },
          ],
        }),
      });
      const data = await parseResponse<{
        evaluations: SloEvaluationResultClient[];
      }>(res);
      setSloEvaluations(data.evaluations);
      pushToast({
        variant: 'success',
        title: 'SLO burn-rate evaluated',
        description: `Evaluated ${data.evaluations.length} subsystem sample(s).`,
      });
    } catch (error) {
      setActionError(
        error instanceof Error
          ? error.message
          : 'Unable to evaluate SLO samples.',
      );
    } finally {
      setBusyAction(null);
    }
  }

  async function handleUpsertFlag(event: FormEvent) {
    event.preventDefault();
    setBusyAction('upsert_flag');
    setActionError(null);
    try {
      const res = await fetch('/api/workspace/platform-ops/governance', {
        method: 'POST',
        headers: {
          'content-type': 'application/json',
          [CSRF_HEADER_NAME]: CSRF_HEADER_VALUE,
        },
        body: JSON.stringify({
          action: 'upsert_flag',
          key: flagKey,
          description: flagDescription,
          enabled: flagEnabled,
          killSwitchActive: flagKillSwitch,
          rolloutPercentage: Number(flagRolloutPct),
        }),
      });
      const data = await parseResponse<{ flag: FeatureFlagClient }>(res);
      setFlags((prev) => [
        data.flag,
        ...prev.filter((item) => item.key !== data.flag.key),
      ]);
      setFlagDrawerOpen(false);
      pushToast({
        variant: 'success',
        title: 'Feature flag saved',
        description: `Flag ${data.flag.key} updated (${data.flag.rolloutPercentage}% rollout).`,
      });
    } catch (error) {
      setActionError(
        error instanceof Error
          ? error.message
          : 'Unable to save feature flag.',
      );
    } finally {
      setBusyAction(null);
    }
  }

  async function handleToggleKillSwitch(
    flag: FeatureFlagClient,
    activate: boolean,
  ) {
    setBusyAction(`killswitch_${flag.key}`);
    setActionError(null);
    try {
      const res = await fetch('/api/workspace/platform-ops/governance', {
        method: 'POST',
        headers: {
          'content-type': 'application/json',
          [CSRF_HEADER_NAME]: CSRF_HEADER_VALUE,
        },
        body: JSON.stringify({
          action: 'upsert_flag',
          key: flag.key,
          description: flag.description,
          enabled: flag.enabled,
          killSwitchActive: activate,
          rolloutPercentage: flag.rolloutPercentage,
          allowedTenantIds: [...flag.allowedTenantIds],
          allowedUserIds: [...flag.allowedUserIds],
        }),
      });
      const data = await parseResponse<{ flag: FeatureFlagClient }>(res);
      setFlags((prev) =>
        prev.map((item) => (item.key === data.flag.key ? data.flag : item)),
      );
      setKillSwitchConfirmFlag(null);
      pushToast({
        variant: activate ? 'warning' : 'success',
        title: activate ? 'Kill switch engaged' : 'Kill switch cleared',
        description: `Flag ${data.flag.key} is now ${activate ? 'forced OFF fail-closed' : 'resumed'}.`,
      });
    } catch (error) {
      setActionError(
        error instanceof Error
          ? error.message
          : 'Unable to toggle kill switch.',
      );
    } finally {
      setBusyAction(null);
    }
  }

  async function handleEvaluateFlag(keyToCheck: string) {
    setBusyAction('evaluate_flag');
    setActionError(null);
    try {
      const res = await fetch('/api/workspace/platform-ops/governance', {
        method: 'POST',
        headers: {
          'content-type': 'application/json',
          [CSRF_HEADER_NAME]: CSRF_HEADER_VALUE,
        },
        body: JSON.stringify({
          action: 'evaluate_flag',
          key: keyToCheck,
          userId: flagEvalUserId.trim() || null,
          tenantId: selectedInstitutionId || null,
        }),
      });
      const data = await parseResponse<{
        evaluation: FeatureFlagEvaluationClient;
      }>(res);
      setFlagEvalResult(data.evaluation);
    } catch (error) {
      setActionError(
        error instanceof Error
          ? error.message
          : 'Unable to evaluate feature flag.',
      );
    } finally {
      setBusyAction(null);
    }
  }

  async function handleOpenIncident(event: FormEvent) {
    event.preventDefault();
    setBusyAction('open_incident');
    setActionError(null);
    try {
      const res = await fetch('/api/workspace/platform-ops/governance', {
        method: 'POST',
        headers: {
          'content-type': 'application/json',
          [CSRF_HEADER_NAME]: CSRF_HEADER_VALUE,
        },
        body: JSON.stringify({
          action: 'open_incident',
          title: incidentTitle,
          subsystem: incidentSubsystem,
          severity: incidentSeverity,
          note: incidentNote,
        }),
      });
      const data = await parseResponse<{ incident: PlatformIncidentClient }>(
        res,
      );
      setIncidents((prev) => [data.incident, ...prev]);
      setIncidentTitle('');
      setIncidentNote('');
      setIncidentDrawerOpen(false);
      pushToast({
        variant: 'warning',
        title: 'Incident opened',
        description: `${INCIDENT_SEVERITY_LABELS[data.incident.severity]} logged for ${PLATFORM_SUBSYSTEM_LABELS[data.incident.subsystem]}.`,
      });
    } catch (error) {
      setActionError(
        error instanceof Error ? error.message : 'Unable to open incident.',
      );
    } finally {
      setBusyAction(null);
    }
  }

  async function handleTransitionIncident(incident: PlatformIncidentClient) {
    const nextStatus = transitionStatusById[incident.id] ?? 'resolved';
    const note =
      (transitionNoteById[incident.id] ?? '').trim() ||
      `Transitioned incident to ${nextStatus}.`;
    setBusyAction(`incident_${incident.id}`);
    setActionError(null);
    try {
      const res = await fetch('/api/workspace/platform-ops/governance', {
        method: 'POST',
        headers: {
          'content-type': 'application/json',
          [CSRF_HEADER_NAME]: CSRF_HEADER_VALUE,
        },
        body: JSON.stringify({
          action: 'transition_incident',
          incidentId: incident.id,
          nextStatus,
          note,
        }),
      });
      const data = await parseResponse<{ incident: PlatformIncidentClient }>(
        res,
      );
      setIncidents((prev) =>
        prev.map((item) => (item.id === data.incident.id ? data.incident : item)),
      );
      setTransitionNoteById((prev) => ({ ...prev, [incident.id]: '' }));
      pushToast({
        variant: 'success',
        title: 'Incident updated',
        description: `Status changed to ${INCIDENT_STATUS_LABELS[data.incident.status]}.`,
      });
    } catch (error) {
      setActionError(
        error instanceof Error
          ? error.message
          : 'Unable to transition incident.',
      );
    } finally {
      setBusyAction(null);
    }
  }

  async function handleRecordDrDrill(event: FormEvent) {
    event.preventDefault();
    setBusyAction('record_dr_drill');
    setActionError(null);
    try {
      const res = await fetch('/api/workspace/platform-ops/governance', {
        method: 'POST',
        headers: {
          'content-type': 'application/json',
          [CSRF_HEADER_NAME]: CSRF_HEADER_VALUE,
        },
        body: JSON.stringify({
          action: 'record_dr_drill',
          region: drRegion,
          targetRpoSeconds: Number(drTargetRpo),
          targetRtoSeconds: Number(drTargetRto),
          observedRpoSeconds: Number(drObservedRpo),
          observedRtoSeconds: Number(drObservedRto),
          backupChecksum: drChecksum,
          notes: drNotes.trim() || undefined,
        }),
      });
      const data = await parseResponse<{
        drDrill: DisasterRecoveryDrillClient;
      }>(res);
      setDrDrills((prev) => [data.drDrill, ...prev]);
      setDrNotes('');
      setDrDrawerOpen(false);
      pushToast({
        variant: data.drDrill.passed ? 'success' : 'warning',
        title: data.drDrill.passed ? 'DR drill passed' : 'DR drill failed RPO/RTO',
        description: `Recorded ${data.drDrill.region} recovery exercise.`,
      });
    } catch (error) {
      setActionError(
        error instanceof Error
          ? error.message
          : 'Unable to record disaster recovery drill.',
      );
    } finally {
      setBusyAction(null);
    }
  }

  // --- Tab Panels ---

  const lifecycleTabContent = (
    <div className="space-y-6">
      <div className="grid gap-4 lg:grid-cols-2">
        {/* Personal Data Export */}
        <section className="rounded-[var(--radius-lg)] border border-[var(--color-border)] bg-[var(--color-surface)] p-5 shadow-[var(--shadow-sm)]">
          <div className="flex flex-col items-start gap-2.5 sm:flex-row sm:items-start sm:justify-between">
            <div className="min-w-0 sm:flex-1">
              <h2 className="flex items-center gap-2 text-base font-semibold text-[var(--color-text)]">
                <Download
                  className="h-4 w-4 shrink-0 text-[var(--color-brand-primary-ink)]"
                  aria-hidden="true"
                />
                <span>Request Personal Data Export</span>
              </h2>
              <p className="mt-1 text-xs leading-5 text-[var(--color-text-muted)]">
                Export your universal learner profile, personal goals, study
                plans, notes, bookmarks, and practice attempts in portable JSON
                format.
              </p>
            </div>
            <StatusBadge
              tone="info"
              icon={<ShieldCheck className="h-3.5 w-3.5" aria-hidden="true" />}
              label="Self-Service"
            />
          </div>

          <form
            onSubmit={handleRequestPersonalExport}
            className="mt-4 space-y-3"
          >
            <Select
              label="Export processing region"
              options={REGION_OPTIONS}
              value={exportRegion}
              onChange={(event) =>
                setExportRegion(event.target.value as DataRegionCodeClient)
              }
            />
            <Input
              label="Optional request note"
              value={exportNote}
              onChange={(event) => setExportNote(event.target.value)}
              placeholder="e.g., Quarterly personal study archive"
            />
            <Button
              type="submit"
              isLoading={busyAction === 'request_export'}
              disabled={!persistenceConfigured}
            >
              Queue Personal Data Export
            </Button>
          </form>
        </section>

        {/* Personal Data Erasure */}
        <section className="rounded-[var(--radius-lg)] border border-[var(--color-border)] bg-[var(--color-surface)] p-5 shadow-[var(--shadow-sm)]">
          <div className="flex flex-col items-start gap-2.5 sm:flex-row sm:items-start sm:justify-between">
            <div className="min-w-0 sm:flex-1">
              <h2 className="flex items-center gap-2 text-base font-semibold text-[var(--color-text)]">
                <Trash2
                  className="h-4 w-4 shrink-0 text-[var(--color-danger-ink)]"
                  aria-hidden="true"
                />
                <span>Request Personal Data Erasure</span>
              </h2>
              <p className="mt-1 text-xs leading-5 text-[var(--color-text-muted)]">
                Initiate a verifiable personal data erasure request for your own
                account. Erasure is queued with a soft-delete grace window and
                immutable audit receipt.
              </p>
            </div>
            <StatusBadge
              tone="warning"
              icon={<Lock className="h-3.5 w-3.5" aria-hidden="true" />}
              label="Confirmation Required"
            />
          </div>

          <div className="mt-4 space-y-3">
            <Select
              label="Erasure processing region"
              options={REGION_OPTIONS}
              value={erasureRegion}
              onChange={(event) =>
                setErasureRegion(event.target.value as DataRegionCodeClient)
              }
            />
            <p className="rounded-[var(--radius-md)] border border-[var(--color-border)] bg-[var(--color-surface-raised)] p-3 text-xs text-[var(--color-text-muted)]">
              Leaving an institution never deletes your universal Study Buddy
              account. Only an explicit personal erasure request queues personal
              account deletion.
            </p>
            <Button
              type="button"
              variant="danger"
              disabled={!persistenceConfigured}
              onClick={() => setErasureModalOpen(true)}
            >
              Request Personal Data Erasure
            </Button>
          </div>
        </section>
      </div>

      {/* Institutional Archive & Regional Residency Policy */}
      {canEditResidencyPolicy ? (
        <div className="grid gap-4 lg:grid-cols-2">
          {canManageInstitution ? (
            <section className="rounded-[var(--radius-lg)] border border-[var(--color-border)] bg-[var(--color-surface)] p-5 shadow-[var(--shadow-sm)]">
              <div className="flex flex-col items-start gap-2.5 sm:flex-row sm:items-start sm:justify-between">
                <div className="min-w-0 sm:flex-1">
                  <h2 className="flex items-center gap-2 text-base font-semibold text-[var(--color-text)]">
                    <Archive
                      className="h-4 w-4 shrink-0 text-[var(--color-brand-secondary-ink)]"
                      aria-hidden="true"
                    />
                    <span>Request Institution Records Archive</span>
                  </h2>
                  <p className="mt-1 text-xs leading-5 text-[var(--color-text-muted)]">
                    Archive institution-owned rosters, announcements, and cohort
                    records without touching any learner&apos;s personal Study
                    Buddy account or study plans.
                  </p>
                </div>
                <StatusBadge
                  tone="success"
                  icon={
                    <ShieldCheck className="h-3.5 w-3.5" aria-hidden="true" />
                  }
                  label="Universal Personal Account Preserved — Personal Study Data Never Deleted"
                />
              </div>

              <form
                onSubmit={handleRequestInstitutionArchive}
                className="mt-4 space-y-3"
              >
                <Select
                  label="Target institution"
                  options={institutionOptions}
                  value={selectedInstitutionId}
                  onChange={(event) => {
                    const nextId = event.target.value;
                    setSelectedInstitutionId(nextId);
                    void refreshOverviewAndLifecycle(nextId);
                  }}
                />
                <Input
                  label="Archive summary note"
                  value={archiveNote}
                  onChange={(event) => setArchiveNote(event.target.value)}
                  placeholder="e.g., End-of-term institutional cohort archive"
                />
                <Button
                  type="submit"
                  variant="secondary"
                  isLoading={busyAction === 'request_archive'}
                  disabled={!persistenceConfigured}
                >
                  Queue Institution Records Archive
                </Button>
              </form>
            </section>
          ) : null}

          <section className="rounded-[var(--radius-lg)] border border-[var(--color-border)] bg-[var(--color-surface)] p-5 shadow-[var(--shadow-sm)]">
            <div className="flex flex-col items-start gap-2.5 sm:flex-row sm:items-start sm:justify-between">
              <div className="min-w-0 sm:flex-1">
                <h2 className="flex items-center gap-2 text-base font-semibold text-[var(--color-text)]">
                  <Globe
                    className="h-4 w-4 shrink-0 text-[var(--color-brand-primary-ink)]"
                    aria-hidden="true"
                  />
                  <span>Regional Data Residency &amp; Retention Policy</span>
                </h2>
                <p className="mt-1 text-xs leading-5 text-[var(--color-text-muted)]">
                  Configure primary/backup regions and minimum audit, webhook,
                  and soft-delete retention windows.
                </p>
              </div>
              {residencyPolicy ? (
                <StatusBadge
                  tone="info"
                  icon={<Globe className="h-3.5 w-3.5" aria-hidden="true" />}
                  label={`${residencyPolicy.primaryRegion} (${residencyPolicy.scope})`}
                />
              ) : null}
            </div>

            <form
              onSubmit={handleSaveResidencyPolicy}
              className="mt-4 space-y-3"
            >
              {isOperator ? (
                <Select
                  label="Policy scope"
                  options={[
                    ...(canManageInstitution
                      ? [
                          {
                            value: 'institution',
                            label: 'Selected Institution Override',
                          },
                        ]
                      : []),
                    {
                      value: 'platform_default',
                      label: 'Platform Default Policy (Operator Only)',
                    },
                  ]}
                  value={policyScope}
                  onChange={(event) =>
                    setPolicyScope(
                      event.target.value as 'institution' | 'platform_default',
                    )
                  }
                />
              ) : null}

              <div className="grid gap-3 sm:grid-cols-2">
                <Select
                  label="Primary region"
                  options={REGION_OPTIONS}
                  value={primaryRegion}
                  onChange={(event) =>
                    setPrimaryRegion(event.target.value as DataRegionCodeClient)
                  }
                />
                <Select
                  label="Backup region"
                  options={REGION_OPTIONS}
                  value={backupRegion}
                  onChange={(event) =>
                    setBackupRegion(event.target.value as DataRegionCodeClient)
                  }
                />
              </div>

              <div className="grid gap-3 sm:grid-cols-3">
                <Input
                  label="Audit retention (days)"
                  type="number"
                  min={30}
                  max={3650}
                  value={auditRetentionDays}
                  onChange={(event) =>
                    setAuditRetentionDays(event.target.value)
                  }
                />
                <Input
                  label="Webhook logs (days)"
                  type="number"
                  min={7}
                  max={365}
                  value={webhookLogRetentionDays}
                  onChange={(event) =>
                    setWebhookLogRetentionDays(event.target.value)
                  }
                />
                <Input
                  label="Soft-delete grace (days)"
                  type="number"
                  min={7}
                  max={365}
                  value={softDeleteGraceDays}
                  onChange={(event) =>
                    setSoftDeleteGraceDays(event.target.value)
                  }
                />
              </div>

              <label className="flex min-h-11 cursor-pointer items-center gap-2.5 text-sm text-[var(--color-text)]">
                <input
                  type="checkbox"
                  checked={crossRegionExportAllowed}
                  onChange={(event) =>
                    setCrossRegionExportAllowed(event.target.checked)
                  }
                  className="h-4 w-4 rounded border-[var(--color-border)] accent-[var(--color-brand-primary)]"
                />
                <span>Allow cross-region data export artifacts</span>
              </label>

              <Button
                type="submit"
                isLoading={busyAction === 'save_residency'}
                disabled={!persistenceConfigured}
              >
                Save Residency Policy
              </Button>
            </form>
          </section>
        </div>
      ) : null}

      {/* Lifecycle Jobs History */}
      <section className="rounded-[var(--radius-lg)] border border-[var(--color-border)] bg-[var(--color-surface)] p-5 shadow-[var(--shadow-sm)]">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="text-base font-semibold text-[var(--color-text)]">
              Data Lifecycle Jobs ({filteredJobs.length})
            </h2>
            <p className="mt-0.5 text-xs text-[var(--color-text-muted)]">
              Scoped strictly to your personal requests
              {canManageInstitution
                ? ', authorized institution archives'
                : ''}
              {isOperator ? ', and platform-wide lifecycle queue' : ''}.
            </p>
          </div>
          <div className="w-full sm:w-64">
            <Select
              label="Filter job kind"
              options={[
                { value: 'all', label: 'All lifecycle jobs' },
                {
                  value: 'learner_personal_export',
                  label: LIFECYCLE_JOB_KIND_LABELS.learner_personal_export,
                },
                {
                  value: 'learner_personal_erasure',
                  label: LIFECYCLE_JOB_KIND_LABELS.learner_personal_erasure,
                },
                {
                  value: 'institution_records_archive',
                  label: LIFECYCLE_JOB_KIND_LABELS.institution_records_archive,
                },
              ]}
              value={jobKindFilter}
              onChange={(event) => setJobKindFilter(event.target.value)}
            />
          </div>
        </div>

        {filteredJobs.length === 0 ? (
          <div className="mt-4">
            {lifecycleJobs.length > 0 && jobKindFilter !== 'all' ? (
              <StateSurface
                variant="empty"
                compact
                badgeLabel="Filtered empty"
                title="No lifecycle jobs match this filter"
                description="Clear the job-kind filter to inspect all queued and completed privacy or archive requests."
                actionLabel="Reset filters"
                onAction={() => setJobKindFilter('all')}
              />
            ) : (
              <StateSurface
                variant="empty"
                compact
                badgeLabel="No lifecycle jobs"
                title="No privacy or archive requests yet"
                description="Use the self-service controls above to queue a personal data export or institution archive."
              />
            )}
          </div>
        ) : (
          <ul className="mt-4 space-y-3">
            {filteredJobs.map((job) => (
              <li
                key={job.id}
                className="rounded-[var(--radius-md)] border border-[var(--color-border)] bg-[var(--color-surface-raised)] p-4"
              >
                <div className="flex flex-wrap items-start justify-between gap-2">
                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="text-sm font-semibold text-[var(--color-text)]">
                        {LIFECYCLE_JOB_KIND_LABELS[job.kind]}
                      </span>
                      {lifecycleJobBadge(job.status)}
                      <StatusBadge
                        tone="neutral"
                        icon={
                          <Globe className="h-3.5 w-3.5" aria-hidden="true" />
                        }
                        label={job.region}
                      />
                      {job.preserveUniversalPersonalAccount ? (
                        <StatusBadge
                          tone="success"
                          icon={
                            <ShieldCheck
                              className="h-3.5 w-3.5"
                              aria-hidden="true"
                            />
                          }
                          label="Personal Account Preserved"
                        />
                      ) : null}
                    </div>
                    <p className="mt-1.5 text-xs text-[var(--color-text-muted)]">
                      {job.summaryNote || 'No summary note provided.'}
                    </p>
                    <p className="mt-1 break-all font-mono text-xs text-[var(--color-text-muted)]">
                      ID: {job.id} · Created: {formatIsoTimestamp(job.createdAt)}
                      {job.artifactChecksum
                        ? ` · Checksum: ${job.artifactChecksum}`
                        : ''}
                    </p>
                  </div>

                  {isOperator &&
                  (job.status === 'queued' || job.status === 'processing') ? (
                    <div className="flex flex-wrap gap-2">
                      <Button
                        type="button"
                        size="sm"
                        variant="primary"
                        isLoading={busyAction === `complete_${job.id}`}
                        onClick={() =>
                          void handleCompleteLifecycleJob(job.id, 'completed')
                        }
                      >
                        Mark Completed
                      </Button>
                      <Button
                        type="button"
                        size="sm"
                        variant="ghost"
                        isLoading={busyAction === `complete_${job.id}`}
                        onClick={() =>
                          void handleCompleteLifecycleJob(job.id, 'cancelled')
                        }
                      >
                        Cancel
                      </Button>
                    </div>
                  ) : null}
                </div>
              </li>
            ))}
          </ul>
        )}
      </section>
    </div>
  );

  const readinessTabContent = (
    <div className="space-y-6">
      {/* Non-Leaking Platform Health Probe */}
      <section className="rounded-[var(--radius-lg)] border border-[var(--color-border)] bg-[var(--color-surface)] p-5 shadow-[var(--shadow-sm)]">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <h2 className="flex items-center gap-2 text-base font-semibold text-[var(--color-text)]">
              <Activity
                className="h-4 w-4 shrink-0 text-[var(--color-brand-primary-ink)]"
                aria-hidden="true"
              />
              <span>Non-Leaking Platform Health Probe</span>
            </h2>
            <p className="mt-1 text-xs text-[var(--color-text-muted)]">
              Boolean runtime readiness and aggregate safety counters only —
              zero environment variable values, secrets, or user PII are
              exposed.
            </p>
          </div>
          {healthProbe ? (
            healthProbe.overallStatus === 'ready' ? (
              <StatusBadge
                tone="success"
                icon={
                  <CheckCircle2 className="h-3.5 w-3.5" aria-hidden="true" />
                }
                label="READY"
              />
            ) : (
              <StatusBadge
                tone="warning"
                icon={
                  <AlertTriangle className="h-3.5 w-3.5" aria-hidden="true" />
                }
                label="DEGRADED"
              />
            )
          ) : null}
        </div>

        {healthProbe ? (
          <>
            <dl className="mt-4 grid gap-3 sm:grid-cols-2 lg:grid-cols-5">
              <div className="rounded-[var(--radius-md)] border border-[var(--color-border)] bg-[var(--color-surface-raised)] p-3">
                <dt className="text-xs font-medium text-[var(--color-text-muted)]">
                  Firestore Persistence
                </dt>
                <dd className="mt-1.5">
                  <StatusBadge
                    tone={
                      healthProbe.persistenceConfigured ? 'success' : 'danger'
                    }
                    icon={
                      <Database className="h-3.5 w-3.5" aria-hidden="true" />
                    }
                    label={
                      healthProbe.persistenceConfigured
                        ? 'Configured'
                        : 'Unconfigured'
                    }
                  />
                </dd>
              </div>
              <div className="rounded-[var(--radius-md)] border border-[var(--color-border)] bg-[var(--color-surface-raised)] p-3">
                <dt className="text-xs font-medium text-[var(--color-text-muted)]">
                  Payment Gateway (ADR-0010)
                </dt>
                <dd className="mt-1.5">
                  <StatusBadge
                    tone={
                      healthProbe.paymentGatewayConfigured
                        ? 'success'
                        : 'warning'
                    }
                    icon={
                      <ShieldCheck className="h-3.5 w-3.5" aria-hidden="true" />
                    }
                    label={
                      healthProbe.paymentGatewayConfigured
                        ? 'Configured'
                        : 'Fail-Closed Unconfigured'
                    }
                  />
                </dd>
              </div>
              <div className="rounded-[var(--radius-md)] border border-[var(--color-border)] bg-[var(--color-surface-raised)] p-3">
                <dt className="text-xs font-medium text-[var(--color-text-muted)]">
                  Live Provider (ADR-0012)
                </dt>
                <dd className="mt-1.5">
                  <StatusBadge
                    tone={
                      healthProbe.liveProviderConfigured ? 'success' : 'warning'
                    }
                    icon={
                      <ShieldCheck className="h-3.5 w-3.5" aria-hidden="true" />
                    }
                    label={
                      healthProbe.liveProviderConfigured
                        ? 'Configured'
                        : 'Fail-Closed Unconfigured'
                    }
                  />
                </dd>
              </div>
              <div className="rounded-[var(--radius-md)] border border-[var(--color-border)] bg-[var(--color-surface-raised)] p-3">
                <dt className="text-xs font-medium text-[var(--color-text-muted)]">
                  Open SEV-1/SEV-2 Incidents
                </dt>
                <dd className="mt-1.5 font-mono text-lg font-bold text-[var(--color-text)] tabular-nums">
                  {healthProbe.openCriticalIncidentsCount}
                </dd>
              </div>
              <div className="rounded-[var(--radius-md)] border border-[var(--color-border)] bg-[var(--color-surface-raised)] p-3">
                <dt className="text-xs font-medium text-[var(--color-text-muted)]">
                  Active Kill Switches
                </dt>
                <dd className="mt-1.5 font-mono text-lg font-bold text-[var(--color-text)] tabular-nums">
                  {healthProbe.activeKillSwitchesCount}
                </dd>
              </div>
            </dl>
            <p className="mt-3 text-xs text-[var(--color-text-muted)]">
              {healthProbe.boundaryNote} · Checked{' '}
              {formatIsoTimestamp(healthProbe.checkedAt)}.
            </p>
          </>
        ) : (
          <div className="mt-4">
            <StateSurface
              variant="empty"
              compact
              title="Health probe unavailable"
              description="Refresh telemetry once persistence is configured."
            />
          </div>
        )}
      </section>

      {/* Fail-Closed Release Readiness Gates (Operator Only) */}
      {isOperator ? (
        <section className="rounded-[var(--radius-lg)] border border-[var(--color-border)] bg-[var(--color-surface)] p-5 shadow-[var(--shadow-sm)]">
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div>
              <h2 className="flex items-center gap-2 text-base font-semibold text-[var(--color-text)]">
                <ShieldCheck
                  className="h-4 w-4 shrink-0 text-[var(--color-brand-primary-ink)]"
                  aria-hidden="true"
                />
                <span>Fail-Closed 8-Gate Release Readiness Checklist</span>
              </h2>
              <p className="mt-1 text-xs text-[var(--color-text-muted)]">
                Evaluates persistence, residency, SLO definitions, DR drills,
                critical incidents, kill switches, commerce ledger
                reconciliation, and external provider adapters.
              </p>
            </div>
            {readinessEvaluation ? (
              <StatusBadge
                tone={
                  readinessEvaluation.verdict === 'GO'
                    ? 'success'
                    : readinessEvaluation.verdict === 'CONDITIONAL_GO'
                      ? 'warning'
                      : 'danger'
                }
                icon={
                  readinessEvaluation.verdict === 'GO' ? (
                    <CheckCircle2 className="h-3.5 w-3.5" aria-hidden="true" />
                  ) : readinessEvaluation.verdict === 'CONDITIONAL_GO' ? (
                    <AlertTriangle
                      className="h-3.5 w-3.5"
                      aria-hidden="true"
                    />
                  ) : (
                    <XCircle className="h-3.5 w-3.5" aria-hidden="true" />
                  )
                }
                label={READINESS_VERDICT_LABELS[readinessEvaluation.verdict]}
              />
            ) : null}
          </div>

          <div className="mt-4 flex flex-wrap items-center justify-between gap-3 rounded-[var(--radius-md)] border border-[var(--color-border)] bg-[var(--color-surface-raised)] p-3.5">
            <label className="flex min-h-11 cursor-pointer items-center gap-2.5 text-sm text-[var(--color-text)]">
              <input
                type="checkbox"
                checked={stagedRolloutOptionalAdapters}
                onChange={(event) =>
                  setStagedRolloutOptionalAdapters(event.target.checked)
                }
                className="h-4 w-4 rounded border-[var(--color-border)] accent-[var(--color-brand-primary)]"
              />
              <span>
                Staged rollout mode (downgrade unconfigured optional payment &amp;
                live adapters to WARN)
              </span>
            </label>
            <Button
              type="button"
              isLoading={busyAction === 'evaluate_readiness'}
              disabled={!persistenceConfigured}
              onClick={() => void handleRunReadinessEvaluation()}
            >
              Run Release Readiness Evaluation
            </Button>
          </div>

          {readinessEvaluation ? (
            <div className="mt-4 space-y-3">
              {readinessEvaluation.blockingGateIds.length > 0 ? (
                <div
                  role="alert"
                  className="rounded-[var(--radius-md)] border border-[var(--color-danger)] bg-[var(--color-danger-subtle)] p-3 text-xs text-[var(--color-danger-ink)]"
                >
                  <strong>Blocking gates:</strong>{' '}
                  {readinessEvaluation.blockingGateIds.join(', ')}
                </div>
              ) : null}

              <ul className="space-y-2">
                {readinessEvaluation.gates.map((gate) => (
                  <li
                    key={gate.gateId}
                    className="flex flex-wrap items-start justify-between gap-3 rounded-[var(--radius-md)] border border-[var(--color-border)] bg-[var(--color-surface-raised)] p-3.5"
                  >
                    <div className="min-w-0 flex-1">
                      <p className="text-sm font-semibold text-[var(--color-text)]">
                        {gate.label}
                      </p>
                      <p className="mt-0.5 text-xs text-[var(--color-text-muted)]">
                        {gate.detail}
                      </p>
                    </div>
                    <div className="flex items-center gap-2">
                      {gate.requiredForProduction ? (
                        <StatusBadge
                          tone="neutral"
                          icon={
                            <Lock className="h-3 w-3" aria-hidden="true" />
                          }
                          label="Required"
                        />
                      ) : null}
                      {gateStatusBadge(gate.status)}
                    </div>
                  </li>
                ))}
              </ul>
              <p className="text-xs text-[var(--color-text-muted)]">
                Evaluation ID: {readinessEvaluation.id} · Recorded{' '}
                {formatIsoTimestamp(readinessEvaluation.evaluatedAt)}.
              </p>
            </div>
          ) : (
            <div className="mt-4">
              <StateSurface
                variant="empty"
                compact
                badgeLabel="Not evaluated yet"
                title="No release readiness evaluation recorded"
                description="Run the 8-gate fail-closed evaluator above to inspect GO, CONDITIONAL_GO, or NO_GO status."
              />
            </div>
          )}
        </section>
      ) : (
        <StateSurface
          variant="denied"
          badgeLabel="ADR-0013 Operator Boundary"
          title="Release readiness gates are restricted to platform operators"
          description="Per ADR-0013 privilege separation, learners and institution administrators can inspect the non-leaking health probe and manage their scoped privacy/residency workflows, while production release gates require an explicit PLATFORM_OPERATOR_USER_IDS grant."
          actionLabel="Back to Learner Overview"
          actionHref="/app"
          secondaryActionLabel="Manage Institutions"
          secondaryActionHref="/app/institutions"
        />
      )}
    </div>
  );

  const governanceTabContent = isOperator ? (
    <div className="space-y-6">
      {/* Zero-PII Aggregate Analytics */}
      {analytics ? (
        <section className="rounded-[var(--radius-lg)] border border-[var(--color-border)] bg-[var(--color-surface)] p-5 shadow-[var(--shadow-sm)]">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h2 className="flex items-center gap-2 text-base font-semibold text-[var(--color-text)]">
              <Gauge
                className="h-4 w-4 shrink-0 text-[var(--color-brand-primary-ink)]"
                aria-hidden="true"
              />
              <span>Zero-PII Operational Analytics ({analytics.scope})</span>
            </h2>
            <StatusBadge
              tone={
                analytics.commerceReconciliationBalanced ? 'success' : 'danger'
              }
              icon={<ShieldCheck className="h-3.5 w-3.5" aria-hidden="true" />}
              label={
                analytics.commerceReconciliationBalanced
                  ? 'Commerce Ledger Balanced'
                  : 'Ledger Drift Detected'
              }
            />
          </div>
          <dl className="mt-4 grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
            <div className="rounded-[var(--radius-md)] border border-[var(--color-border)] bg-[var(--color-surface-raised)] p-3">
              <dt className="text-xs text-[var(--color-text-muted)]">
                Active Feature Flags
              </dt>
              <dd className="mt-1 font-mono text-lg font-bold text-[var(--color-text)] tabular-nums">
                {analytics.totalActiveFlags}
              </dd>
            </div>
            <div className="rounded-[var(--radius-md)] border border-[var(--color-border)] bg-[var(--color-surface-raised)] p-3">
              <dt className="text-xs text-[var(--color-text-muted)]">
                Active Kill Switches
              </dt>
              <dd className="mt-1 font-mono text-lg font-bold text-[var(--color-text)] tabular-nums">
                {analytics.activeKillSwitches}
              </dd>
            </div>
            <div className="rounded-[var(--radius-md)] border border-[var(--color-border)] bg-[var(--color-surface-raised)] p-3">
              <dt className="text-xs text-[var(--color-text-muted)]">
                Passed DR Drills
              </dt>
              <dd className="mt-1 font-mono text-lg font-bold text-[var(--color-text)] tabular-nums">
                {analytics.completedDrDrillsCount}
              </dd>
            </div>
            <div className="rounded-[var(--radius-md)] border border-[var(--color-border)] bg-[var(--color-surface-raised)] p-3">
              <dt className="text-xs text-[var(--color-text-muted)]">
                Queued Lifecycle Jobs
              </dt>
              <dd className="mt-1 font-mono text-lg font-bold text-[var(--color-text)] tabular-nums">
                {analytics.queuedLifecycleJobsCount}
              </dd>
            </div>
          </dl>
          <p className="mt-3 text-xs text-[var(--color-text-muted)]">
            {analytics.zeroPiiBoundaryNote}
          </p>
        </section>
      ) : null}

      {/* SLO Definitions & Burn-Rate Evaluator */}
      <section className="rounded-[var(--radius-lg)] border border-[var(--color-border)] bg-[var(--color-surface)] p-5 shadow-[var(--shadow-sm)]">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <h2 className="flex items-center gap-2 text-base font-semibold text-[var(--color-text)]">
              <Gauge
                className="h-4 w-4 shrink-0 text-[var(--color-brand-primary-ink)]"
                aria-hidden="true"
              />
              <span>SLO Definitions &amp; Error-Budget Evaluator</span>
            </h2>
            <p className="mt-1 text-xs text-[var(--color-text-muted)]">
              Track subsystem availability targets, P95 latency ceilings, and 24h error-budget burn rates.
            </p>
          </div>
          <Button
            type="button"
            size="sm"
            onClick={() => setSloDrawerOpen(true)}
          >
            Save SLO
          </Button>
        </div>

        <div className="mt-4 rounded-[var(--radius-md)] border border-[var(--color-border)] bg-[var(--color-surface-raised)] p-4">
          <p className="text-xs font-semibold text-[var(--color-text)]">
            Evaluate 24h Traffic Sample against Saved SLO
          </p>
          <div className="mt-3 grid gap-3 sm:grid-cols-4">
            <Select
              label="Subsystem"
              options={SUBSYSTEM_OPTIONS}
              value={sloSubsystem}
              onChange={(event) =>
                setSloSubsystem(event.target.value as PlatformSubsystemClient)
              }
            />
            <Input
              label="Total requests"
              type="number"
              value={sampleTotalRequests}
              onChange={(event) => setSampleTotalRequests(event.target.value)}
            />
            <Input
              label="Failed requests"
              type="number"
              value={sampleFailedRequests}
              onChange={(event) => setSampleFailedRequests(event.target.value)}
            />
            <Input
              label="Observed P95 (ms)"
              type="number"
              value={sampleObservedLatency}
              onChange={(event) => setSampleObservedLatency(event.target.value)}
            />
          </div>
          <div className="mt-3">
            <Button
              type="button"
              variant="secondary"
              size="sm"
              isLoading={busyAction === 'evaluate_slos'}
              onClick={() => void handleEvaluateSloSample()}
            >
              Evaluate Burn Rate
            </Button>
          </div>

          {sloEvaluations.length > 0 ? (
            <ul className="mt-3 space-y-2.5">
              {sloEvaluations.map((ev) => (
                <li
                  key={ev.subsystem}
                  className="space-y-2 rounded-[var(--radius-sm)] border border-[var(--color-border)] bg-[var(--color-surface)] p-3 text-xs"
                >
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span className="font-semibold text-[var(--color-text)]">
                      {PLATFORM_SUBSYSTEM_LABELS[ev.subsystem]}: avail{' '}
                      {ev.observedAvailabilityPct.toFixed(3)}% · P95{' '}
                      {ev.observedP95LatencyMs}ms · burn {ev.burnRate.toFixed(2)}x
                    </span>
                    {sloStatusBadge(ev.status)}
                  </div>
                  <MasteryBar
                    label={`${PLATFORM_SUBSYSTEM_LABELS[ev.subsystem]} availability`}
                    value={ev.observedAvailabilityPct}
                    max={100}
                    threshold={ev.targetAvailabilityPct}
                    meta={`Target ${ev.targetAvailabilityPct}% · burn ${ev.burnRate.toFixed(2)}x`}
                    tone={
                      ev.status === 'healthy'
                        ? 'success'
                        : ev.status === 'warning'
                          ? 'warning'
                          : 'danger'
                    }
                  />
                </li>
              ))}
            </ul>
          ) : null}
        </div>

        {slos.length > 0 ? (
          <ul className="mt-4 grid gap-3 sm:grid-cols-2">
            {slos.map((slo) => (
              <li
                key={slo.id}
                className="space-y-2 rounded-[var(--radius-md)] border border-[var(--color-border)] bg-[var(--color-surface-raised)] p-3.5 text-xs"
              >
                <div className="flex items-center justify-between gap-2">
                  <p className="font-semibold text-[var(--color-text)]">
                    {PLATFORM_SUBSYSTEM_LABELS[slo.subsystem]}
                  </p>
                  <span className="font-mono text-[var(--color-text-muted)]">
                    {slo.windowDays}d window
                  </span>
                </div>
                <MasteryBar
                  label="Availability Target"
                  value={slo.targetAvailabilityPct}
                  max={100}
                  meta={`Target ${slo.targetAvailabilityPct}% · P95 <= ${slo.targetP95LatencyMs}ms · Max burn ${slo.maxErrorBudgetBurnRate}x`}
                  tone="primary"
                />
              </li>
            ))}
          </ul>
        ) : null}
      </section>

      {/* Feature Flags & Fail-Closed Kill Switches */}
      <section className="rounded-[var(--radius-lg)] border border-[var(--color-border)] bg-[var(--color-surface)] p-5 shadow-[var(--shadow-sm)]">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <h2 className="flex items-center gap-2 text-base font-semibold text-[var(--color-text)]">
              <Flag
                className="h-4 w-4 shrink-0 text-[var(--color-brand-primary-ink)]"
                aria-hidden="true"
              />
              <span>Feature Flags &amp; Fail-Closed Kill Switches</span>
            </h2>
            <p className="mt-1 text-xs text-[var(--color-text-muted)]">
              Emergency kill switches immediately force matching capabilities OFF across every tenant and user.
            </p>
          </div>
          <Button
            type="button"
            size="sm"
            onClick={() => setFlagDrawerOpen(true)}
          >
            Feature Flag / Kill Switch
          </Button>
        </div>

        {flags.some((flag) => flag.killSwitchActive) ? (
          <div
            role="status"
            className="mt-4 flex flex-wrap items-center justify-between gap-2 rounded-[var(--radius-md)] border border-[var(--color-danger)] bg-[var(--color-danger-subtle)] p-3 text-xs text-[var(--color-danger-ink)]"
          >
            <span className="font-semibold">
              Active fail-closed kill switches:{' '}
              {flags
                .filter((flag) => flag.killSwitchActive)
                .map((flag) => flag.key)
                .join(', ')}
            </span>
          </div>
        ) : null}

        {/* Deterministic Flag Evaluation Preview */}
        <div className="mt-4 rounded-[var(--radius-md)] border border-[var(--color-border)] bg-[var(--color-surface-raised)] p-4">
          <div className="flex flex-wrap items-end gap-3">
            <div className="min-w-0 flex-1">
              <Input
                label="Preview subject user ID"
                value={flagEvalUserId}
                onChange={(event) => setFlagEvalUserId(event.target.value)}
              />
            </div>
            <Button
              type="button"
              variant="secondary"
              size="sm"
              isLoading={busyAction === 'evaluate_flag'}
              onClick={() => void handleEvaluateFlag(flagKey)}
            >
              Evaluate Flag Deterministically
            </Button>
          </div>
          {flagEvalResult ? (
            <div className="mt-2 flex flex-wrap items-center gap-2 font-mono text-xs text-[var(--color-text)]">
              <span>
                {flagEvalResult.key} →{' '}
                <strong>{flagEvalResult.enabled ? 'ENABLED' : 'DISABLED'}</strong>{' '}
                (reason: {flagEvalResult.reason}
                {flagEvalResult.bucket !== null
                  ? `, bucket: ${flagEvalResult.bucket}`
                  : ''}
                )
              </span>
              {flagEvalResult.reason === 'kill_switch_active' ? (
                <StatusBadge
                  tone="danger"
                  icon={<PowerOff className="h-3 w-3" aria-hidden="true" />}
                  label="kill_switch_active"
                />
              ) : null}
            </div>
          ) : null}
        </div>

        <div className="mt-4 flex flex-wrap items-center justify-between gap-3">
          <p className="text-xs font-medium text-[var(--color-text-muted)]">
            Showing {filteredFlags.length} of {flags.length} feature flag(s)
          </p>
          <div className="w-full sm:w-56">
            <Select
              label="Filter flags"
              options={[
                { value: 'all', label: 'All feature flags' },
                { value: 'enabled', label: 'Enabled rollouts' },
                { value: 'kill_switch', label: 'Kill switch active' },
                { value: 'disabled', label: 'Disabled flags' },
              ]}
              value={flagFilter}
              onChange={(event) =>
                setFlagFilter(
                  event.target.value as
                    | 'all'
                    | 'enabled'
                    | 'disabled'
                    | 'kill_switch',
                )
              }
            />
          </div>
        </div>

        {filteredFlags.length === 0 ? (
          <div className="mt-4">
            {flags.length > 0 && flagFilter !== 'all' ? (
              <StateSurface
                variant="empty"
                compact
                badgeLabel="Filtered empty"
                title="No feature flags match this filter"
                description="Reset the feature-flag filter to inspect all configured rollouts and kill switches."
                actionLabel="Reset filters"
                onAction={() => setFlagFilter('all')}
              />
            ) : (
              <StateSurface
                variant="empty"
                compact
                badgeLabel="No feature flags"
                title="No feature flags registered yet"
                description="Create a feature flag above to manage deterministic percentage rollouts and emergency kill switches."
              />
            )}
          </div>
        ) : (
          <ul className="mt-4 space-y-2.5">
            {filteredFlags.map((flag) => (
              <li
                key={flag.id}
                className="flex flex-wrap items-center justify-between gap-3 rounded-[var(--radius-md)] border border-[var(--color-border)] bg-[var(--color-surface-raised)] p-3.5"
              >
                <div className="min-w-0 flex-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="font-mono text-sm font-semibold text-[var(--color-text)]">
                      {flag.key}
                    </span>
                    {flag.killSwitchActive ? (
                      <StatusBadge
                        tone="danger"
                        icon={
                          <PowerOff className="h-3.5 w-3.5" aria-hidden="true" />
                        }
                        label="KILL SWITCH ACTIVE"
                      />
                    ) : flag.enabled ? (
                      <StatusBadge
                        tone="success"
                        icon={
                          <CheckCircle2
                            className="h-3.5 w-3.5"
                            aria-hidden="true"
                          />
                        }
                        label={`Enabled (${flag.rolloutPercentage}%)`}
                      />
                    ) : (
                      <StatusBadge
                        tone="neutral"
                        icon={<X className="h-3.5 w-3.5" aria-hidden="true" />}
                        label="Disabled"
                      />
                    )}
                  </div>
                  <p className="mt-1 text-xs text-[var(--color-text-muted)]">
                    {flag.description}
                  </p>
                </div>
                <div className="flex flex-wrap gap-2">
                  {flag.killSwitchActive ? (
                    <Button
                      type="button"
                      size="sm"
                      variant="secondary"
                      isLoading={busyAction === `killswitch_${flag.key}`}
                      onClick={() => void handleToggleKillSwitch(flag, false)}
                    >
                      Clear Kill Switch
                    </Button>
                  ) : (
                    <Button
                      type="button"
                      size="sm"
                      variant="danger"
                      onClick={() => setKillSwitchConfirmFlag(flag)}
                    >
                      Engage Kill Switch
                    </Button>
                  )}
                </div>
              </li>
            ))}
          </ul>
        )}
      </section>

      {/* Platform Incidents & Immutable Timelines */}
      <section className="rounded-[var(--radius-lg)] border border-[var(--color-border)] bg-[var(--color-surface)] p-5 shadow-[var(--shadow-sm)]">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <h2 className="flex items-center gap-2 text-base font-semibold text-[var(--color-text)]">
              <AlertOctagon
                className="h-4 w-4 shrink-0 text-[var(--color-danger-ink)]"
                aria-hidden="true"
              />
              <span>Incident Response &amp; Immutable Timelines</span>
            </h2>
            <p className="mt-1 text-xs text-[var(--color-text-muted)]">
              Severity-graded response timelines and postmortem records with zero PII.
            </p>
          </div>
          <Button
            type="button"
            variant="danger"
            size="sm"
            onClick={() => setIncidentDrawerOpen(true)}
          >
            Log Incident
          </Button>
        </div>

        <div className="mt-4 flex flex-wrap items-center justify-between gap-3">
          <p className="text-xs font-medium text-[var(--color-text-muted)]">
            Showing {filteredIncidents.length} of {incidents.length} incident(s)
          </p>
          <div className="w-full sm:w-56">
            <Select
              label="Filter incident status"
              options={[
                { value: 'all', label: 'All incident statuses' },
                { value: 'open', label: INCIDENT_STATUS_LABELS.open },
                { value: 'mitigated', label: INCIDENT_STATUS_LABELS.mitigated },
                { value: 'resolved', label: INCIDENT_STATUS_LABELS.resolved },
                {
                  value: 'postmortem_published',
                  label: INCIDENT_STATUS_LABELS.postmortem_published,
                },
              ]}
              value={incidentStatusFilter}
              onChange={(event) =>
                setIncidentStatusFilter(
                  event.target.value as 'all' | IncidentStatusClient,
                )
              }
            />
          </div>
        </div>

        {filteredIncidents.length === 0 ? (
          <div className="mt-4">
            {incidents.length > 0 && incidentStatusFilter !== 'all' ? (
              <StateSurface
                variant="empty"
                compact
                badgeLabel="Filtered empty"
                title="No incidents match this status filter"
                description="Reset the incident status filter to view all open, mitigated, and resolved timelines."
                actionLabel="Reset filters"
                onAction={() => setIncidentStatusFilter('all')}
              />
            ) : (
              <StateSurface
                variant="empty"
                compact
                badgeLabel="No incidents"
                title="No platform incidents logged"
                description="All monitored subsystems currently have zero recorded operational incidents."
              />
            )}
          </div>
        ) : (
          <ul className="mt-4 space-y-3">
            {filteredIncidents.map((incident) => (
              <li
                key={incident.id}
                className="rounded-[var(--radius-md)] border border-[var(--color-border)] bg-[var(--color-surface-raised)] p-4"
              >
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="text-sm font-semibold text-[var(--color-text)]">
                      {incident.title}
                    </span>
                    {incidentSeverityBadge(incident.severity)}
                    {incidentStatusBadge(incident.status)}
                  </div>
                  <span className="font-mono text-xs text-[var(--color-text-muted)]">
                    {PLATFORM_SUBSYSTEM_LABELS[incident.subsystem]}
                  </span>
                </div>

                {incident.status !== 'postmortem_published' ? (
                  <div className="mt-3 flex flex-wrap items-end gap-2">
                    <div className="w-full sm:w-48">
                      <Select
                        label="Next status"
                        options={NEXT_INCIDENT_STATUS_OPTIONS}
                        value={
                          transitionStatusById[incident.id] ?? 'mitigated'
                        }
                        onChange={(event) =>
                          setTransitionStatusById((prev) => ({
                            ...prev,
                            [incident.id]: event.target
                              .value as IncidentStatusClient,
                          }))
                        }
                      />
                    </div>
                    <div className="min-w-0 flex-1">
                      <Input
                        label="Transition note"
                        value={transitionNoteById[incident.id] ?? ''}
                        onChange={(event) =>
                          setTransitionNoteById((prev) => ({
                            ...prev,
                            [incident.id]: event.target.value,
                          }))
                        }
                        placeholder="Mitigation or root-cause summary"
                      />
                    </div>
                    <Button
                      type="button"
                      size="sm"
                      variant="secondary"
                      isLoading={busyAction === `incident_${incident.id}`}
                      onClick={() => void handleTransitionIncident(incident)}
                    >
                      Record Transition
                    </Button>
                  </div>
                ) : null}

                <div className="mt-3">
                  <Collapsible
                    title={`Immutable Timeline (${incident.timeline.length} entries)`}
                  >
                    <ol className="space-y-1.5 text-xs">
                      {incident.timeline.map((entry, idx) => (
                        <li
                          key={`${incident.id}-tl-${idx}`}
                          className="rounded-[var(--radius-sm)] border border-[var(--color-border)] bg-[var(--color-surface)] p-2"
                        >
                          <span className="font-semibold text-[var(--color-text)]">
                            {INCIDENT_STATUS_LABELS[entry.status]}
                          </span>{' '}
                          · {formatIsoTimestamp(entry.recordedAt)} —{' '}
                          <span className="text-[var(--color-text-muted)]">
                            {entry.note}
                          </span>
                        </li>
                      ))}
                    </ol>
                  </Collapsible>
                </div>
              </li>
            ))}
          </ul>
        )}
      </section>

      {/* Disaster Recovery Drills */}
      {/* Disaster Recovery Drills */}
      <section className="rounded-[var(--radius-lg)] border border-[var(--color-border)] bg-[var(--color-surface)] p-5 shadow-[var(--shadow-sm)]">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <h2 className="flex items-center gap-2 text-base font-semibold text-[var(--color-text)]">
              <HardDrive
                className="h-4 w-4 shrink-0 text-[var(--color-brand-primary-ink)]"
                aria-hidden="true"
              />
              <span>Disaster Recovery (DR) Drill Ledger</span>
            </h2>
            <p className="mt-1 text-xs text-[var(--color-text-muted)]">
              Immutable backup checksum and RPO/RTO verification ledger.
            </p>
          </div>
          <Button
            type="button"
            size="sm"
            onClick={() => setDrDrawerOpen(true)}
          >
            Record DR Drill
          </Button>
        </div>

        {drDrills.length === 0 ? (
          <div className="mt-4">
            <StateSurface
              variant="empty"
              compact
              badgeLabel="No DR drills"
              title="No disaster recovery drills recorded yet"
              description="Record a staging or production backup/restore exercise above to verify RPO/RTO targets for the release readiness checklist."
            />
          </div>
        ) : (
          <ul className="mt-4 space-y-2">
            {drDrills.map((drill) => (
              <li
                key={drill.id}
                className="flex flex-wrap items-center justify-between gap-2 rounded-[var(--radius-md)] border border-[var(--color-border)] bg-[var(--color-surface-raised)] p-3 text-xs"
              >
                <div>
                  <span className="font-semibold text-[var(--color-text)]">
                    {drill.region}
                  </span>{' '}
                  · RPO {drill.observedRpoSeconds}s / {drill.targetRpoSeconds}s
                  · RTO {drill.observedRtoSeconds}s / {drill.targetRtoSeconds}s
                  ·{' '}
                  <span className="font-mono text-[var(--color-text-muted)]">
                    {drill.backupChecksum}
                  </span>
                </div>
                <StatusBadge
                  tone={drill.passed ? 'success' : 'danger'}
                  icon={
                    drill.passed ? (
                      <CheckCircle2
                        className="h-3.5 w-3.5"
                        aria-hidden="true"
                      />
                    ) : (
                      <XCircle className="h-3.5 w-3.5" aria-hidden="true" />
                    )
                  }
                  label={drill.passed ? 'RPO/RTO PASSED' : 'RPO/RTO FAILED'}
                />
              </li>
            ))}
          </ul>
        )}
      </section>
    </div>
  ) : (
    <StateSurface
      variant="denied"
      badgeLabel="ADR-0013 Privilege Separation"
      title="Platform operator governance requires an operator grant"
      description="SLO targets, feature-flag kill switches, platform incidents, and disaster-recovery drills are strictly separated from learner and institution administrator roles under ADR-0013."
      actionLabel="Manage Institutional Workspaces"
      actionHref="/app/institutions"
      secondaryActionLabel="Return to Learner Overview"
      secondaryActionHref="/app"
    />
  );

  const tabs: TabItem[] = [
    {
      id: 'lifecycle',
      label: 'Privacy & Data Lifecycle',
      content: lifecycleTabContent,
    },
    {
      id: 'readiness',
      label: 'Health Probe & Release Readiness',
      content: readinessTabContent,
    },
    {
      id: 'governance',
      label: isOperator ? 'Operator Governance' : 'Operator Governance (Locked)',
      content: governanceTabContent,
    },
  ];

  const probeChecksPassed = healthProbe
    ? [
        healthProbe.persistenceConfigured,
        healthProbe.paymentGatewayConfigured,
        healthProbe.liveProviderConfigured,
        healthProbe.overallStatus === 'ready',
      ].filter(Boolean).length
    : 0;
  const passingGatesCount =
    isOperator && readinessEvaluation
      ? readinessEvaluation.gates.filter((gate) => gate.status === 'pass').length
      : probeChecksPassed;
  const totalGatesCount =
    isOperator && readinessEvaluation ? readinessEvaluation.gates.length : 4;
  const activeKillSwitchesCount =
    analytics?.activeKillSwitches ??
    flags.filter((flag) => flag.killSwitchActive).length;
  const openCriticalIncidentsCount = incidents.filter(
    (incident) =>
      incident.severity === 'sev1' &&
      incident.status !== 'resolved' &&
      incident.status !== 'postmortem_published',
  ).length;

  return (
    <div className="mx-auto w-full max-w-6xl space-y-6 px-4 py-6 sm:px-6 lg:px-8">
      <WorkspacePageHeader
        groupLabel="Operations & Governance"
        title="Platform Operations, Privacy & Release Readiness"
        subtitle="Manage your personal data export and erasure rights, configure regional data residency policies, inspect non-leaking platform health readiness, and govern SLOs, kill switches, DR drills, and production release gates."
        badges={
          <>
            <StatusBadge
              tone={isOperator ? 'info' : 'neutral'}
              icon={
                isOperator ? (
                  <ShieldCheck className="h-3.5 w-3.5" aria-hidden="true" />
                ) : (
                  <Lock className="h-3.5 w-3.5" aria-hidden="true" />
                )
              }
              label={
                isOperator
                  ? 'Platform Operator Session'
                  : 'Learner & Privacy Self-Service'
              }
            />
            <StatusBadge
              tone="success"
              icon={<ShieldCheck className="h-3.5 w-3.5" aria-hidden="true" />}
              label="ADR-0013 Fail-Closed Boundary"
            />
            <StatusBadge
              tone={runtimeMode === 'demo' ? 'info' : 'neutral'}
              icon={<Database className="h-3.5 w-3.5" aria-hidden="true" />}
              label={`Runtime: ${runtimeMode}`}
            />
          </>
        }
        actions={
          <div className="flex flex-wrap items-center gap-2">
            <Button
              type="button"
              variant="secondary"
              isLoading={busyAction === 'refresh'}
              disabled={!persistenceConfigured}
              onClick={() => void refreshOverviewAndLifecycle()}
            >
              <RefreshCw className="mr-2 h-4 w-4" aria-hidden="true" />
              Refresh Telemetry
            </Button>
            {isOperator ? (
              <>
                <Button
                  type="button"
                  size="sm"
                  onClick={() => {
                    setActiveTab('governance');
                    setFlagDrawerOpen(true);
                  }}
                >
                  Feature Flag / Kill Switch
                </Button>
                <Button
                  type="button"
                  size="sm"
                  variant="danger"
                  onClick={() => {
                    setActiveTab('governance');
                    setIncidentDrawerOpen(true);
                  }}
                >
                  Log Incident
                </Button>
                <Button
                  type="button"
                  size="sm"
                  variant="secondary"
                  onClick={() => {
                    setActiveTab('governance');
                    setDrDrawerOpen(true);
                  }}
                >
                  Record DR Drill
                </Button>
                <Button
                  type="button"
                  size="sm"
                  variant="secondary"
                  onClick={() => {
                    setActiveTab('governance');
                    setSloDrawerOpen(true);
                  }}
                >
                  Save SLO
                </Button>
              </>
            ) : null}
          </div>
        }
      />

      {/* Related Workspace Quick Links */}
      <nav
        aria-label="Related operational workspaces"
        className="flex flex-wrap items-center gap-2 rounded-[var(--radius-lg)] border border-[var(--color-border)] bg-[var(--color-surface)] px-4 py-3 shadow-[var(--shadow-sm)]"
      >
        {[
          { href: '/app', label: 'Learner Overview' },
          { href: '/app/institutions', label: 'Institutions' },
          { href: '/app/integrations', label: 'Integrations' },
          { href: '/app/live', label: 'Live Learning' },
        ].map((link) => (
          <Link
            key={link.href}
            href={link.href}
            className="inline-flex min-h-9 items-center gap-1 rounded-[var(--radius-md)] border border-[var(--color-border)] bg-[var(--color-surface-raised)] px-3 py-1.5 text-xs font-medium text-[var(--color-text)] transition-colors hover:border-[var(--color-brand-primary)] hover:text-[var(--color-brand-primary-ink)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--color-focus)]"
          >
            <span>{link.label}</span>
            <ArrowUpRight className="h-3.5 w-3.5" aria-hidden="true" />
          </Link>
        ))}
      </nav>

      {/* Release Readiness & Telemetry Hero */}
      <section
        aria-label="Operational telemetry summary"
        className="grid gap-4 lg:grid-cols-12"
      >
        <div className="flex flex-col gap-4 rounded-[var(--radius-lg)] border border-[var(--color-border)] bg-[var(--color-surface)] p-4 shadow-[var(--shadow-sm)] sm:flex-row sm:items-center lg:col-span-6">
          <ProgressRing
            value={passingGatesCount}
            max={totalGatesCount || 1}
            size={84}
            strokeWidth={8}
            label={
              isOperator && readinessEvaluation
                ? 'Release Gates'
                : 'Probe Readiness'
            }
            sublabel={
              isOperator && readinessEvaluation
                ? `${passingGatesCount}/${totalGatesCount} pass`
                : `${passingGatesCount}/${totalGatesCount} checks`
            }
            tone={
              isOperator && readinessEvaluation
                ? readinessEvaluation.verdict === 'GO'
                  ? 'success'
                  : readinessEvaluation.verdict === 'CONDITIONAL_GO'
                    ? 'warning'
                    : 'danger'
                : healthProbe?.overallStatus === 'ready'
                  ? 'success'
                  : 'warning'
            }
          />
          <div className="min-w-0 flex-1 space-y-2">
            <div className="flex flex-wrap items-center gap-2">
              {isOperator && readinessEvaluation ? (
                <StatusBadge
                  tone={
                    readinessEvaluation.verdict === 'GO'
                      ? 'success'
                      : readinessEvaluation.verdict === 'CONDITIONAL_GO'
                        ? 'warning'
                        : 'danger'
                  }
                  icon={<ShieldCheck className="h-3.5 w-3.5" aria-hidden="true" />}
                  label={READINESS_VERDICT_LABELS[readinessEvaluation.verdict]}
                />
              ) : (
                <StatusBadge
                  tone={
                    healthProbe?.overallStatus === 'ready'
                      ? 'success'
                      : 'warning'
                  }
                  icon={<Activity className="h-3.5 w-3.5" aria-hidden="true" />}
                  label={
                    healthProbe?.overallStatus === 'ready'
                      ? 'READY'
                      : 'DEGRADED'
                  }
                />
              )}
            </div>
            <p className="text-xs leading-5 text-[var(--color-text-muted)]">
              {isOperator && readinessEvaluation
                ? `${readinessEvaluation.blockingGateIds.length} blocking gate(s) · ${readinessEvaluation.gates.length} total gates.`
                : `Non-leaking runtime check across persistence, payment, and live adapters (${runtimeMode}).`}
            </p>
          </div>
        </div>
        <div className="grid gap-3 sm:grid-cols-3 lg:col-span-6">
          <MetricStatTile
            label="Active Kill Switches"
            value={activeKillSwitchesCount}
            caption={
              activeKillSwitchesCount > 0
                ? 'Fail-closed override active'
                : 'No emergency overrides'
            }
            icon={<WorkspaceIcon id="shield" size={16} />}
            tone={activeKillSwitchesCount > 0 ? 'danger' : 'success'}
          />
          <MetricStatTile
            label="Open Critical Incidents"
            value={openCriticalIncidentsCount}
            caption={`${incidents.length} total incident record(s)`}
            icon={<WorkspaceIcon id="admin" size={16} />}
            tone={openCriticalIncidentsCount > 0 ? 'danger' : 'warning'}
          />
          <MetricStatTile
            label="Lifecycle Jobs"
            value={lifecycleJobs.length}
            caption={`${lifecycleJobs.filter((job) => job.status === 'queued').length} queued`}
            icon={<WorkspaceIcon id="history" size={16} />}
            tone="primary"
          />
        </div>
      </section>

      {/* Unconfigured Persistence Boundary */}
      {!persistenceConfigured ? (
        <StateSurface
          variant="error"
          badgeLabel="Fail-Closed 503 Boundary"
          title="Platform operations persistence is not configured"
          description="Live Firestore credentials are not configured in this environment. Platform operations and privacy lifecycle routes fail closed with HTTP 503 rather than returning mock state."
          actionLabel="Return to Learner Overview"
          actionHref="/app"
        />
      ) : null}

      {/* Dismissible & Retryable Inline Load Error Alert (Preserves Unsaved Drafts & Filters) */}
      {loadError ? (
        <div
          role="alert"
          className="flex flex-wrap items-center justify-between gap-3 rounded-[var(--radius-lg)] border border-[var(--color-warning)] bg-[var(--color-warning-subtle)] p-4 text-sm text-[var(--color-warning-ink)]"
        >
          <div className="flex min-w-0 flex-1 items-start gap-2.5">
            <AlertTriangle
              className="mt-0.5 h-5 w-5 shrink-0"
              aria-hidden="true"
            />
            <span className="break-words">{loadError}</span>
          </div>
          <div className="flex shrink-0 items-center gap-2">
            <Button
              type="button"
              size="sm"
              variant="secondary"
              isLoading={busyAction === 'refresh'}
              onClick={() => void refreshOverviewAndLifecycle()}
            >
              Retry
            </Button>
            <Button
              type="button"
              size="sm"
              variant="ghost"
              onClick={() => setLoadError(null)}
            >
              Dismiss
            </Button>
          </div>
        </div>
      ) : null}

      {/* Dismissible & Retryable Inline Action Alert (Preserves Unsaved Drafts) */}
      {actionError ? (
        <div
          role="alert"
          className="flex flex-wrap items-center justify-between gap-3 rounded-[var(--radius-lg)] border border-[var(--color-danger)] bg-[var(--color-danger-subtle)] p-4 text-sm text-[var(--color-danger-ink)]"
        >
          <div className="flex min-w-0 flex-1 items-start gap-2.5">
            <ShieldAlert
              className="mt-0.5 h-5 w-5 shrink-0"
              aria-hidden="true"
            />
            <span className="break-words">{actionError}</span>
          </div>
          <div className="flex shrink-0 items-center gap-2">
            <Button
              type="button"
              size="sm"
              variant="secondary"
              isLoading={busyAction === 'refresh'}
              onClick={() => void refreshOverviewAndLifecycle()}
            >
              Retry
            </Button>
            <Button
              type="button"
              size="sm"
              variant="ghost"
              onClick={() => setActionError(null)}
            >
              Dismiss
            </Button>
          </div>
        </div>
      ) : null}

      {/* Workspace Tabs */}
      <Tabs
        ariaLabel="Platform operations and privacy sections"
        items={tabs}
        value={activeTab}
        onValueChange={(next) => setActiveTab(next as PlatformOpsTabId)}
      />

      {/* Confirmation Modal: Personal Data Erasure */}
      <Modal
        open={erasureModalOpen}
        onClose={() => {
          if (busyAction !== 'request_erasure') {
            setErasureModalOpen(false);
          }
        }}
        title="Confirm Personal Data Erasure Request"
        description="This queues a personal erasure job for your universal account after the configured soft-delete grace period."
        footer={
          <div className="flex flex-wrap justify-end gap-2">
            <Button
              type="button"
              variant="secondary"
              disabled={busyAction === 'request_erasure'}
              onClick={() => setErasureModalOpen(false)}
            >
              Cancel
            </Button>
            <Button
              type="button"
              variant="danger"
              isLoading={busyAction === 'request_erasure'}
              onClick={() => void handleConfirmPersonalErasure()}
            >
              Confirm Erasure Request
            </Button>
          </div>
        }
      >
        <div className="space-y-3">
          <p className="text-sm text-[var(--color-text-muted)]">
            Processing region: <strong>{erasureRegion}</strong>. An immutable
            audit receipt will be generated without storing private study
            content.
          </p>
          <Textarea
            label="Optional erasure reason"
            value={erasureReason}
            onChange={(event) => setErasureReason(event.target.value)}
            placeholder="Optional context for your erasure request"
          />
        </div>
      </Modal>

      {/* Confirmation Modal: Feature-Flag Kill Switch */}
      <Modal
        open={killSwitchConfirmFlag !== null}
        onClose={() => {
          if (
            killSwitchConfirmFlag === null ||
            busyAction !== `killswitch_${killSwitchConfirmFlag.key}`
          ) {
            setKillSwitchConfirmFlag(null);
          }
        }}
        title="Confirm Fail-Closed Kill Switch Activation"
        description="Engaging this kill switch immediately forces the feature flag OFF for every user and tenant, overriding allowlists and rollout percentage."
        footer={
          <div className="flex flex-wrap justify-end gap-2">
            <Button
              type="button"
              variant="secondary"
              disabled={
                killSwitchConfirmFlag !== null &&
                busyAction === `killswitch_${killSwitchConfirmFlag.key}`
              }
              onClick={() => setKillSwitchConfirmFlag(null)}
            >
              Cancel
            </Button>
            <Button
              type="button"
              variant="danger"
              isLoading={
                killSwitchConfirmFlag !== null &&
                busyAction === `killswitch_${killSwitchConfirmFlag.key}`
              }
              onClick={() => {
                if (killSwitchConfirmFlag) {
                  void handleToggleKillSwitch(killSwitchConfirmFlag, true);
                }
              }}
            >
              Engage Kill Switch Now
            </Button>
          </div>
        }
      >
        {killSwitchConfirmFlag ? (
          <p className="text-sm text-[var(--color-text-muted)]">
            Target flag:{' '}
            <code className="rounded bg-[var(--color-surface-raised)] px-1.5 py-0.5 font-mono text-[var(--color-text)]">
              {killSwitchConfirmFlag.key}
            </code>{' '}
            ({killSwitchConfirmFlag.description}).
          </p>
        ) : null}
      </Modal>

      {isOperator ? (
        <>
          <ActionDrawerForm
            open={sloDrawerOpen}
            onClose={() => {
              if (busyAction !== 'upsert_slo') {
                setSloDrawerOpen(false);
              }
            }}
            title="Save SLO Definition"
            description="Configure subsystem availability, P95 latency ceiling, and maximum error-budget burn rate."
            submitLabel="Save SLO Definition"
            isSubmitting={busyAction === 'upsert_slo'}
            onSubmit={handleUpsertSlo}
          >
            <div className="space-y-3">
              {actionError ? (
                <p
                  role="alert"
                  className="rounded-[var(--radius-md)] border border-[var(--color-danger)] bg-[var(--color-danger-subtle)] p-2.5 text-xs text-[var(--color-danger-ink)]"
                >
                  {actionError}
                </p>
              ) : null}
              <Select
                label="Subsystem"
                options={SUBSYSTEM_OPTIONS}
                value={sloSubsystem}
                onChange={(event) =>
                  setSloSubsystem(event.target.value as PlatformSubsystemClient)
                }
              />
              <div className="grid gap-3 sm:grid-cols-2">
                <Input
                  label="Availability (%)"
                  type="number"
                  step="0.01"
                  value={sloTargetAvailability}
                  onChange={(event) =>
                    setSloTargetAvailability(event.target.value)
                  }
                />
                <Input
                  label="P95 Latency (ms)"
                  type="number"
                  value={sloTargetLatency}
                  onChange={(event) => setSloTargetLatency(event.target.value)}
                />
              </div>
              <div className="grid gap-3 sm:grid-cols-2">
                <Input
                  label="Window (days)"
                  type="number"
                  value={sloWindowDays}
                  onChange={(event) => setSloWindowDays(event.target.value)}
                />
                <Input
                  label="Max Burn Rate"
                  type="number"
                  step="0.1"
                  value={sloMaxBurnRate}
                  onChange={(event) => setSloMaxBurnRate(event.target.value)}
                />
              </div>
            </div>
          </ActionDrawerForm>

          <ActionDrawerForm
            open={flagDrawerOpen}
            onClose={() => {
              if (busyAction !== 'upsert_flag') {
                setFlagDrawerOpen(false);
              }
            }}
            title="Save Feature Flag or Kill Switch"
            description="Create or update a deterministic percentage rollout flag or force an emergency fail-closed kill switch."
            submitLabel="Save Feature Flag"
            isSubmitting={busyAction === 'upsert_flag'}
            onSubmit={handleUpsertFlag}
          >
            <div className="space-y-3">
              {actionError ? (
                <p
                  role="alert"
                  className="rounded-[var(--radius-md)] border border-[var(--color-danger)] bg-[var(--color-danger-subtle)] p-2.5 text-xs text-[var(--color-danger-ink)]"
                >
                  {actionError}
                </p>
              ) : null}
              <Input
                label="Flag key"
                value={flagKey}
                onChange={(event) => setFlagKey(event.target.value)}
                placeholder="e.g., adaptive.planner.v2"
              />
              <Input
                label="Rollout percentage (0–100)"
                type="number"
                min={0}
                max={100}
                value={flagRolloutPct}
                onChange={(event) => setFlagRolloutPct(event.target.value)}
              />
              <Input
                label="Description"
                value={flagDescription}
                onChange={(event) => setFlagDescription(event.target.value)}
              />
              <div className="space-y-2 pt-1">
                <label className="flex min-h-11 cursor-pointer items-center gap-2 text-sm text-[var(--color-text)]">
                  <input
                    type="checkbox"
                    checked={flagEnabled}
                    onChange={(event) => setFlagEnabled(event.target.checked)}
                    className="h-4 w-4 rounded border-[var(--color-border)] accent-[var(--color-brand-primary)]"
                  />
                  <span>Enabled</span>
                </label>
                <label className="flex min-h-11 cursor-pointer items-center gap-2 text-sm text-[var(--color-danger-ink)]">
                  <input
                    type="checkbox"
                    checked={flagKillSwitch}
                    onChange={(event) =>
                      setFlagKillSwitch(event.target.checked)
                    }
                    className="h-4 w-4 rounded border-[var(--color-border)] accent-[var(--color-danger)]"
                  />
                  <span>
                    Kill Switch Active (Forces OFF for all users/tenants)
                  </span>
                </label>
              </div>
            </div>
          </ActionDrawerForm>

          <ActionDrawerForm
            open={incidentDrawerOpen}
            onClose={() => {
              if (busyAction !== 'open_incident') {
                setIncidentDrawerOpen(false);
              }
            }}
            title="Open Platform Incident"
            description="Create an immutable, zero-PII incident response timeline."
            submitLabel="Open Platform Incident"
            isSubmitting={busyAction === 'open_incident'}
            onSubmit={handleOpenIncident}
          >
            <div className="space-y-3">
              {actionError ? (
                <p
                  role="alert"
                  className="rounded-[var(--radius-md)] border border-[var(--color-danger)] bg-[var(--color-danger-subtle)] p-2.5 text-xs text-[var(--color-danger-ink)]"
                >
                  {actionError}
                </p>
              ) : null}
              <Input
                label="Incident title"
                value={incidentTitle}
                onChange={(event) => setIncidentTitle(event.target.value)}
                placeholder="e.g., Elevated exam submission p95 latency"
                required
              />
              <div className="grid gap-3 sm:grid-cols-2">
                <Select
                  label="Affected subsystem"
                  options={SUBSYSTEM_OPTIONS}
                  value={incidentSubsystem}
                  onChange={(event) =>
                    setIncidentSubsystem(
                      event.target.value as PlatformSubsystemClient,
                    )
                  }
                />
                <Select
                  label="Severity"
                  options={INCIDENT_SEVERITY_OPTIONS}
                  value={incidentSeverity}
                  onChange={(event) =>
                    setIncidentSeverity(
                      event.target.value as IncidentSeverityClient,
                    )
                  }
                />
              </div>
              <Textarea
                label="Initial operational note (zero PII)"
                value={incidentNote}
                onChange={(event) => setIncidentNote(event.target.value)}
                placeholder="Describe impact and immediate mitigation step..."
                required
              />
            </div>
          </ActionDrawerForm>

          <ActionDrawerForm
            open={drDrawerOpen}
            onClose={() => {
              if (busyAction !== 'record_dr_drill') {
                setDrDrawerOpen(false);
              }
            }}
            title="Record DR Drill"
            description="Log observed RPO/RTO timings and verified backup checksum for release readiness."
            submitLabel="Record DR Drill"
            isSubmitting={busyAction === 'record_dr_drill'}
            onSubmit={handleRecordDrDrill}
          >
            <div className="space-y-3">
              {actionError ? (
                <p
                  role="alert"
                  className="rounded-[var(--radius-md)] border border-[var(--color-danger)] bg-[var(--color-danger-subtle)] p-2.5 text-xs text-[var(--color-danger-ink)]"
                >
                  {actionError}
                </p>
              ) : null}
              <Select
                label="DR Region"
                options={REGION_OPTIONS}
                value={drRegion}
                onChange={(event) =>
                  setDrRegion(event.target.value as DataRegionCodeClient)
                }
              />
              <div className="grid gap-3 sm:grid-cols-2">
                <Input
                  label="Target RPO (s)"
                  type="number"
                  value={drTargetRpo}
                  onChange={(event) => setDrTargetRpo(event.target.value)}
                />
                <Input
                  label="Observed RPO (s)"
                  type="number"
                  value={drObservedRpo}
                  onChange={(event) => setDrObservedRpo(event.target.value)}
                />
                <Input
                  label="Target RTO (s)"
                  type="number"
                  value={drTargetRto}
                  onChange={(event) => setDrTargetRto(event.target.value)}
                />
                <Input
                  label="Observed RTO (s)"
                  type="number"
                  value={drObservedRto}
                  onChange={(event) => setDrObservedRto(event.target.value)}
                />
              </div>
              <Input
                label="Verified backup checksum"
                value={drChecksum}
                onChange={(event) => setDrChecksum(event.target.value)}
                required
              />
              <Input
                label="Drill notes"
                value={drNotes}
                onChange={(event) => setDrNotes(event.target.value)}
                placeholder="e.g., Restored Firestore snapshot into staging sandbox"
              />
            </div>
          </ActionDrawerForm>
        </>
      ) : null}
    </div>
  );
}
