'use client';

import { useEffect, useState, type FormEvent } from 'react';
import Link from 'next/link';
import {
  Activity,
  AlertTriangle,
  ArrowUpRight,
  Ban,
  CheckCircle2,
  Clock,
  Copy,
  Link2,
  Lock,
  PauseCircle,
  RefreshCw,
  Send,
  ShieldAlert,
  ShieldCheck,
  Sparkles,
  Unlink,
  X,
} from 'lucide-react';
import { StateSurface } from '@/components/feedback/StateSurface';
import { WorkspaceIcon } from '@/components/layout/WorkspaceIcons';
import { SkeletonCard, SkeletonList } from '@/components/loading/Skeletons';
import {
  Button,
  Checkbox,
  Drawer,
  Input,
  MetricStatTile,
  Modal,
  Select,
  Tabs,
  Textarea,
  useToast,
  type TabItem,
} from '@/components/ui';
import {
  ActionDrawerForm,
  WorkspacePageHeader,
} from '@/components/workspace/WorkspaceChrome';
import {
  ALL_INTEGRATION_MODULES_CLIENT,
  ALL_PARTNER_KINDS_CLIENT,
  ALL_TEACHER_REPORTING_SCOPES_CLIENT,
  type InstitutionIntegrationConnectionClient,
  type IntegrationConsumableModuleClient,
  type IntegrationDistributionDispatchClient,
  type IntegrationInstitutionOptionClient,
  type IntegrationMonitoringSummaryClient,
  type PartnerAccountLinkClient,
  type PartnerKindClient,
  type PartnerLearnerAttemptResultViewClient,
  type PartnerLinkMethodClient,
  type PartnerTeacherScopedReportViewClient,
  type TeacherReportingScopeClient,
} from '@/components/workspace/integrationClientTypes';
import { cn } from '@/lib/cn';

const CSRF_HEADER_NAME = 'x-studybuddy-csrf';
const CSRF_HEADER_VALUE = '1';

export interface IntegrationsPortalViewProps {
  readonly userId: string;
  readonly institutions?: readonly IntegrationInstitutionOptionClient[];
  readonly initialConnections: readonly InstitutionIntegrationConnectionClient[];
  readonly initialLinks: readonly PartnerAccountLinkClient[];
  readonly initialDispatches?: readonly IntegrationDistributionDispatchClient[];
  readonly initialMonitoring?: IntegrationMonitoringSummaryClient | null;
  readonly persistenceConfigured: boolean;
  readonly initialError?: string | null;
  readonly initialActiveTab?:
    | 'connections'
    | 'sso'
    | 'consents'
    | 'dispatch_reports';
  readonly initialTeacherReport?: PartnerTeacherScopedReportViewClient | null;
  readonly initialLearnerResult?: PartnerLearnerAttemptResultViewClient | null;
  readonly initialActionError?: {
    readonly title: string;
    readonly message: string;
  } | null;
  readonly initialConnectionSearch?: string;
  readonly initialConnectionStatusFilter?:
    | 'all'
    | 'active'
    | 'paused'
    | 'revoked';
  readonly initialDispatchSearch?: string;
  readonly initialDispatchKindFilter?: 'all' | 'assignment' | 'assessment';
}

interface ApiErrorPayload {
  readonly error?: {
    readonly code?: string;
    readonly message?: string;
  };
}

interface OneTimeSsoChallengeBanner {
  readonly ssoStateId: string;
  readonly connectionId: string;
  readonly stateOnce: string;
  readonly nonceOnce: string;
  readonly expiresAt: string;
  readonly redirectUri: string;
}

function parseCsvIds(raw: string): string[] {
  return raw
    .split(',')
    .map((entry) => entry.trim())
    .filter((entry) => entry.length > 0);
}

function formatUtcTimestamp(iso: string | null | undefined): string {
  if (!iso) return 'Not recorded';
  const parsed = Date.parse(iso);
  if (Number.isNaN(parsed)) return iso;
  return `${new Date(parsed).toISOString().slice(0, 16).replace('T', ' ')} UTC`;
}

const PARTNER_KIND_LABELS: Readonly<Record<PartnerKindClient, string>> = {
  ddoodle: 'DD-oodle Learning Ecosystem',
  coaching_lms: 'Coaching LMS',
  external_institution_portal: 'External Institution Portal',
};

export function IntegrationsPortalView({
  userId,
  institutions = [],
  initialConnections,
  initialLinks,
  initialDispatches = [],
  initialMonitoring = null,
  persistenceConfigured,
  initialError = null,
  initialActiveTab = 'connections',
  initialTeacherReport = null,
  initialLearnerResult = null,
  initialActionError = null,
  initialConnectionSearch = '',
  initialConnectionStatusFilter = 'all',
  initialDispatchSearch = '',
  initialDispatchKindFilter = 'all',
}: IntegrationsPortalViewProps) {
  const { pushToast } = useToast();

  const [connections, setConnections] = useState<
    InstitutionIntegrationConnectionClient[]
  >([...initialConnections]);
  const [links, setLinks] = useState<PartnerAccountLinkClient[]>([
    ...initialLinks,
  ]);
  const [selectedConnectionId, setSelectedConnectionId] = useState<string>(
    initialConnections[0]?.id ?? '',
  );
  const [dispatches, setDispatches] = useState<
    IntegrationDistributionDispatchClient[]
  >([...initialDispatches]);
  const [monitoringSummary, setMonitoringSummary] =
    useState<IntegrationMonitoringSummaryClient | null>(initialMonitoring);

  const [activeTab, setActiveTab] = useState<string>(initialActiveTab);
  const [registerPartnerDrawerOpen, setRegisterPartnerDrawerOpen] =
    useState(false);
  const [ssoDrawerOpen, setSsoDrawerOpen] = useState(false);
  const [pilotConsentDrawerOpen, setPilotConsentDrawerOpen] = useState(false);
  const [dispatchDrawerOpen, setDispatchDrawerOpen] = useState(false);
  const [connectionSearch, setConnectionSearch] = useState<string>(
    initialConnectionSearch,
  );
  const [connectionStatusFilter, setConnectionStatusFilter] = useState<
    'all' | 'active' | 'paused' | 'revoked'
  >(initialConnectionStatusFilter);
  const [dispatchSearch, setDispatchSearch] = useState<string>(
    initialDispatchSearch,
  );
  const [dispatchKindFilter, setDispatchKindFilter] = useState<
    'all' | 'assignment' | 'assessment'
  >(initialDispatchKindFilter);
  const [isOffline, setIsOffline] = useState<boolean>(false);
  const [isRefreshing, setIsRefreshing] = useState<boolean>(false);
  const [loadError, setLoadError] = useState<string | null>(initialError);
  const [actionError, setActionError] = useState<{
    readonly title: string;
    readonly message: string;
    readonly onRetry: (() => void) | null;
  } | null>(
    initialActionError
      ? {
          title: initialActionError.title,
          message: initialActionError.message,
          onRetry: () => void handleRefreshPortal(),
        }
      : null,
  );

  // Register connection form state
  const [connInstitutionId, setConnInstitutionId] = useState<string>(
    institutions[0]?.id ?? '',
  );
  const [connPartnerKind, setConnPartnerKind] =
    useState<PartnerKindClient>('ddoodle');
  const [connPartnerName, setConnPartnerName] = useState<string>('');
  const [connExternalTenantId, setConnExternalTenantId] = useState<string>('');
  const [connDeveloperAppId, setConnDeveloperAppId] = useState<string>('');
  const [connWebhookEndpointId, setConnWebhookEndpointId] =
    useState<string>('');
  const [connEnabledModules, setConnEnabledModules] = useState<
    IntegrationConsumableModuleClient[]
  >(['assignments', 'assessments', 'online_examinations']);
  const [connReportingScopes, setConnReportingScopes] = useState<
    TeacherReportingScopeClient[]
  >(['assignment_submissions', 'assessment_scores']);
  const [connPilotMode, setConnPilotMode] = useState<boolean>(true);
  const [connPilotConsentAccepted, setConnPilotConsentAccepted] =
    useState<boolean>(false);
  const [connPolicyVersion, setConnPolicyVersion] =
    useState<string>('v1.0-pilot');
  const [isRegisteringConnection, setIsRegisteringConnection] =
    useState<boolean>(false);

  // Confirmation modal for revoking connection
  const [revokeConfirmConnection, setRevokeConfirmConnection] =
    useState<InstitutionIntegrationConnectionClient | null>(null);
  const [revokeConnectionReason, setRevokeConnectionReason] =
    useState<string>('Disconnected by institution administrator');
  const [isRevokingConnection, setIsRevokingConnection] =
    useState<boolean>(false);

  // SSO Step 1: initiate
  const [ssoInitConnectionId, setSsoInitConnectionId] = useState<string>(
    initialConnections[0]?.id ?? '',
  );
  const [ssoExternalUserId, setSsoExternalUserId] = useState<string>('');
  const [ssoRedirectUri, setSsoRedirectUri] = useState<string>(
    'https://ddoodle.example.edu/sso/callback',
  );
  const [isInitiatingSso, setIsInitiatingSso] = useState<boolean>(false);
  const [oneTimeSsoChallenge, setOneTimeSsoChallenge] =
    useState<OneTimeSsoChallengeBanner | null>(null);

  // SSO Step 2: complete
  const [ssoCompleteConnectionId, setSsoCompleteConnectionId] =
    useState<string>(initialConnections[0]?.id ?? '');
  const [ssoStateInput, setSsoStateInput] = useState<string>('');
  const [ssoNonceInput, setSsoNonceInput] = useState<string>('');
  const [ssoLinkMethod, setSsoLinkMethod] =
    useState<PartnerLinkMethodClient>('sso_oauth');
  const [ssoLearnerConsentAccepted, setSsoLearnerConsentAccepted] =
    useState<boolean>(false);
  const [ssoLearnerPolicyVersion, setSsoLearnerPolicyVersion] =
    useState<string>('v1.0-learner');
  const [isCompletingSso, setIsCompletingSso] = useState<boolean>(false);

  // Confirmation modal for revoking link
  const [revokeConfirmLink, setRevokeConfirmLink] =
    useState<PartnerAccountLinkClient | null>(null);
  const [isRevokingLink, setIsRevokingLink] = useState<boolean>(false);

  // Candidate-safe learner result flow preview
  const [resultConnectionId, setResultConnectionId] = useState<string>(
    initialConnections[0]?.id ?? initialLinks[0]?.connectionId ?? '',
  );
  const [resultAttemptId, setResultAttemptId] = useState<string>('');
  const [resultLearnerUserId, setResultLearnerUserId] =
    useState<string>(userId);
  const [isLoadingLearnerResult, setIsLoadingLearnerResult] =
    useState<boolean>(false);
  const [learnerResultView, setLearnerResultView] =
    useState<PartnerLearnerAttemptResultViewClient | null>(
      initialLearnerResult,
    );

  // Selective dispatch form
  const [dispatchKind, setDispatchKind] = useState<'assignment' | 'assessment'>(
    'assignment',
  );
  const [dispatchAssignmentId, setDispatchAssignmentId] = useState<string>('');
  const [dispatchTestId, setDispatchTestId] = useState<string>('');
  const [dispatchSnapshotId, setDispatchSnapshotId] = useState<string>('');
  const [dispatchCohortIdsCsv, setDispatchCohortIdsCsv] = useState<string>('');
  const [dispatchLearnerIdsCsv, setDispatchLearnerIdsCsv] =
    useState<string>('');
  const [dispatchExternalCourseRef, setDispatchExternalCourseRef] =
    useState<string>('');
  const [dispatchNotes, setDispatchNotes] = useState<string>('');
  const [isDispatching, setIsDispatching] = useState<boolean>(false);

  // Teacher scoped report form
  const [reportAssignmentId, setReportAssignmentId] = useState<string>('');
  const [isLoadingTeacherReport, setIsLoadingTeacherReport] =
    useState<boolean>(false);
  const [teacherReport, setTeacherReport] =
    useState<PartnerTeacherScopedReportViewClient | null>(initialTeacherReport);
  const [isLoadingMonitoring, setIsLoadingMonitoring] =
    useState<boolean>(false);

  useEffect(() => {
    if (typeof window === 'undefined') return;
    const syncOnline = () => setIsOffline(!window.navigator.onLine);
    syncOnline();
    window.addEventListener('online', syncOnline);
    window.addEventListener('offline', syncOnline);
    return () => {
      window.removeEventListener('online', syncOnline);
      window.removeEventListener('offline', syncOnline);
    };
  }, []);

  const selectedConnection =
    connections.find((c) => c.id === selectedConnectionId) ??
    connections[0] ??
    null;

  async function handleCopyText(label: string, value: string) {
    if (typeof navigator === 'undefined' || !navigator.clipboard) {
      pushToast({
        variant: 'info',
        title: `Copy ${label}`,
        description: value,
      });
      return;
    }
    try {
      await navigator.clipboard.writeText(value);
      pushToast({
        variant: 'success',
        title: `${label} copied`,
        description: 'Copied to clipboard.',
      });
    } catch {
      pushToast({
        variant: 'warning',
        title: `Unable to copy ${label}`,
        description: 'Select and copy the value manually.',
      });
    }
  }

  async function refreshConnectionDetails(connectionId: string) {
    if (!connectionId) {
      setDispatches([]);
      setMonitoringSummary(null);
      return;
    }
    setIsLoadingMonitoring(true);
    try {
      const [dispatchRes, monitoringRes] = await Promise.all([
        fetch(
          `/api/workspace/integrations/dispatch?connectionId=${encodeURIComponent(connectionId)}`,
          { method: 'GET', headers: { Accept: 'application/json' }, cache: 'no-store' },
        ),
        fetch(
          `/api/workspace/integrations/reports?mode=monitoring&connectionId=${encodeURIComponent(connectionId)}`,
          { method: 'GET', headers: { Accept: 'application/json' }, cache: 'no-store' },
        ),
      ]);

      const dispatchPayload = (await dispatchRes.json().catch(() => ({}))) as {
        dispatches?: IntegrationDistributionDispatchClient[];
      };
      const monitoringPayload = (await monitoringRes
        .json()
        .catch(() => ({}))) as {
        summary?: IntegrationMonitoringSummaryClient;
      } & ApiErrorPayload;

      if (dispatchRes.ok && dispatchPayload.dispatches) {
        setDispatches(dispatchPayload.dispatches);
      }
      if (monitoringRes.ok && monitoringPayload.summary) {
        setMonitoringSummary(monitoringPayload.summary);
      } else if (!monitoringRes.ok && monitoringPayload.error?.message) {
        setActionError({
          title: 'Monitoring summary unavailable',
          message: monitoringPayload.error.message,
          onRetry: () => void refreshConnectionDetails(connectionId),
        });
      }
    } finally {
      setIsLoadingMonitoring(false);
    }
  }

  async function handleRefreshPortal() {
    if (isRefreshing) return;
    if (typeof window !== 'undefined' && !window.navigator.onLine) {
      setIsOffline(true);
      pushToast({
        variant: 'warning',
        title: 'Offline mode',
        description: 'Reconnect to refresh Partner Integrations state.',
      });
      return;
    }

    setIsRefreshing(true);
    setLoadError(null);
    try {
      const [connRes, ssoRes] = await Promise.all([
        fetch('/api/workspace/integrations/connections', {
          method: 'GET',
          headers: { Accept: 'application/json' },
          cache: 'no-store',
        }),
        fetch('/api/workspace/integrations/sso', {
          method: 'GET',
          headers: { Accept: 'application/json' },
          cache: 'no-store',
        }),
      ]);

      const connPayload = (await connRes.json().catch(() => ({}))) as {
        connections?: InstitutionIntegrationConnectionClient[];
      } & ApiErrorPayload;
      const ssoPayload = (await ssoRes.json().catch(() => ({}))) as {
        links?: PartnerAccountLinkClient[];
      } & ApiErrorPayload;

      if (!connRes.ok || !connPayload.connections) {
        throw new Error(
          connPayload.error?.message ??
            'Unable to load partner integration connections.',
        );
      }
      if (!ssoRes.ok || !ssoPayload.links) {
        throw new Error(
          ssoPayload.error?.message ?? 'Unable to load partner account links.',
        );
      }

      setConnections(connPayload.connections);
      setLinks(ssoPayload.links);
      const nextConnectionId =
        connPayload.connections.find((c) => c.id === selectedConnectionId)?.id ??
        connPayload.connections[0]?.id ??
        '';
      setSelectedConnectionId(nextConnectionId);
      if (!ssoInitConnectionId && nextConnectionId) {
        setSsoInitConnectionId(nextConnectionId);
      }
      if (!ssoCompleteConnectionId && nextConnectionId) {
        setSsoCompleteConnectionId(nextConnectionId);
      }
      if (nextConnectionId) {
        await refreshConnectionDetails(nextConnectionId);
      }
      setIsOffline(false);
    } catch (error) {
      const msg =
        error instanceof Error
          ? error.message
          : 'Unable to refresh Partner Integrations.';
      setLoadError(msg);
      pushToast({
        variant: 'danger',
        title: 'Refresh failed',
        description: msg,
      });
    } finally {
      setIsRefreshing(false);
    }
  }

  function toggleModuleSelection(mod: IntegrationConsumableModuleClient) {
    setConnEnabledModules((current) =>
      current.includes(mod)
        ? current.filter((item) => item !== mod)
        : [...current, mod],
    );
  }

  function toggleReportingScopeSelection(scope: TeacherReportingScopeClient) {
    setConnReportingScopes((current) =>
      current.includes(scope)
        ? current.filter((item) => item !== scope)
        : [...current, scope],
    );
  }

  async function submitRegisterConnection() {
    if (isRegisteringConnection) return;

    if (!connInstitutionId.trim()) {
      setActionError({
        title: 'Institution ID required',
        message: 'Specify the institution workspace for this partner link.',
        onRetry: null,
      });
      return;
    }
    if (!connPilotConsentAccepted) {
      setActionError({
        title: 'Explicit institution pilot consent required',
        message:
          'Confirm explicit institution pilot consent before connecting a partner integration.',
        onRetry: null,
      });
      return;
    }
    if (
      connEnabledModules.length === 0 ||
      connReportingScopes.length === 0
    ) {
      setActionError({
        title: 'Select modules and reporting scopes',
        message:
          'Choose at least one consumable module and one authorized reporting scope.',
        onRetry: null,
      });
      return;
    }

    setIsRegisteringConnection(true);
    setActionError(null);
    try {
      const response = await fetch('/api/workspace/integrations/connections', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          [CSRF_HEADER_NAME]: CSRF_HEADER_VALUE,
        },
        body: JSON.stringify({
          action: 'register_connection',
          institutionId: connInstitutionId.trim(),
          partnerKind: connPartnerKind,
          partnerName: connPartnerName.trim(),
          externalTenantId: connExternalTenantId.trim(),
          developerAppId: connDeveloperAppId.trim(),
          webhookEndpointId: connWebhookEndpointId.trim() || null,
          enabledModules: connEnabledModules,
          allowedReportingScopes: connReportingScopes,
          institutionConsentAccepted: connPilotConsentAccepted,
          pilotConsentPolicyVersion: connPolicyVersion.trim(),
          pilotMode: connPilotMode,
        }),
      });

      const payload = (await response.json().catch(() => ({}))) as {
        connection?: InstitutionIntegrationConnectionClient;
      } & ApiErrorPayload;

      if (!response.ok || !payload.connection) {
        throw new Error(
          payload.error?.message ??
            'Could not register partner integration connection.',
        );
      }

      const created = payload.connection;
      setConnections((current) => [...current, created]);
      setSelectedConnectionId(created.id);
      setSsoInitConnectionId(created.id);
      setSsoCompleteConnectionId(created.id);
      setResultConnectionId(created.id);
      setConnPartnerName('');
      setConnExternalTenantId('');
      setRegisterPartnerDrawerOpen(false);
      pushToast({
        variant: 'success',
        title: 'Partner integration registered',
        description: `${created.partnerDisplayName} (${PARTNER_KIND_LABELS[created.partnerKind]}) is active.`,
      });
      await refreshConnectionDetails(created.id);
    } catch (error) {
      const msg =
        error instanceof Error
          ? error.message
          : 'Could not register partner integration connection.';
      setActionError({
        title: 'Partner registration failed',
        message: msg,
        onRetry: () => void submitRegisterConnection(),
      });
      pushToast({
        variant: 'danger',
        title: 'Partner registration failed',
        description: msg,
      });
    } finally {
      setIsRegisteringConnection(false);
    }
  }

  function handleRegisterConnection(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    void submitRegisterConnection();
  }

  async function handleConfirmRevokeConnection() {
    if (!revokeConfirmConnection || isRevokingConnection) return;
    setIsRevokingConnection(true);
    setActionError(null);
    try {
      const response = await fetch('/api/workspace/integrations/connections', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          [CSRF_HEADER_NAME]: CSRF_HEADER_VALUE,
        },
        body: JSON.stringify({
          action: 'revoke_connection',
          connectionId: revokeConfirmConnection.id,
          revocationReason: revokeConnectionReason.trim() || undefined,
        }),
      });

      const payload = (await response.json().catch(() => ({}))) as {
        connection?: InstitutionIntegrationConnectionClient;
        revokedLinkCount?: number;
        revokedTokenCount?: number;
      } & ApiErrorPayload;

      if (!response.ok || !payload.connection) {
        throw new Error(
          payload.error?.message ?? 'Could not revoke integration connection.',
        );
      }

      const revokedConn = payload.connection;
      setConnections((current) =>
        current.map((c) => (c.id === revokedConn.id ? revokedConn : c)),
      );
      setLinks((current) =>
        current.map((link) =>
          link.connectionId === revokedConn.id && link.status === 'active'
            ? {
                ...link,
                status: 'revoked',
                revokedAt: revokedConn.revokedAt,
              }
            : link,
        ),
      );
      setRevokeConfirmConnection(null);
      pushToast({
        variant: 'success',
        title: 'Partner connection revoked',
        description: `Invalidated ${payload.revokedLinkCount ?? 0} account link(s) and ${payload.revokedTokenCount ?? 0} token(s). Learner personal accounts remain intact.`,
      });
      await refreshConnectionDetails(revokedConn.id);
    } catch (error) {
      const msg =
        error instanceof Error
          ? error.message
          : 'Could not revoke integration connection.';
      setActionError({
        title: 'Connection revocation failed',
        message: msg,
        onRetry: () => void handleConfirmRevokeConnection(),
      });
    } finally {
      setIsRevokingConnection(false);
    }
  }

  async function submitInitiateSso() {
    if (isInitiatingSso) return;
    setIsInitiatingSso(true);
    setActionError(null);
    try {
      const response = await fetch('/api/workspace/integrations/sso', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          [CSRF_HEADER_NAME]: CSRF_HEADER_VALUE,
        },
        body: JSON.stringify({
          action: 'initiate_sso',
          connectionId: ssoInitConnectionId.trim(),
          partnerExternalUserId: ssoExternalUserId.trim(),
          redirectUri: ssoRedirectUri.trim(),
        }),
      });

      const payload = (await response.json().catch(() => ({}))) as
        | (OneTimeSsoChallengeBanner & ApiErrorPayload)
        | ApiErrorPayload;

      if (
        !response.ok ||
        !('stateOnce' in payload) ||
        !payload.stateOnce ||
        !payload.nonceOnce
      ) {
        throw new Error(
          payload.error?.message ?? 'Could not initiate partner SSO handshake.',
        );
      }

      setOneTimeSsoChallenge({
        ssoStateId: payload.ssoStateId,
        connectionId: payload.connectionId,
        stateOnce: payload.stateOnce,
        nonceOnce: payload.nonceOnce,
        expiresAt: payload.expiresAt,
        redirectUri: payload.redirectUri,
      });
      setSsoCompleteConnectionId(payload.connectionId);
      setSsoStateInput(payload.stateOnce);
      setSsoNonceInput(payload.nonceOnce);
      pushToast({
        variant: 'success',
        title: 'One-time SSO challenge issued',
        description:
          'Complete the link with explicit learner consent before the single-use challenge expires.',
      });
    } catch (error) {
      const msg =
        error instanceof Error
          ? error.message
          : 'Could not initiate partner SSO handshake.';
      setActionError({
        title: 'SSO handshake failed',
        message: msg,
        onRetry: () => void submitInitiateSso(),
      });
    } finally {
      setIsInitiatingSso(false);
    }
  }

  async function submitCompleteSso() {
    if (isCompletingSso) return;
    if (!ssoLearnerConsentAccepted) {
      setActionError({
        title: 'Explicit learner consent required',
        message:
          'Accept explicit learner consent before linking a partner account to your universal Study Buddy profile.',
        onRetry: null,
      });
      return;
    }

    setIsCompletingSso(true);
    setActionError(null);
    try {
      const response = await fetch('/api/workspace/integrations/sso', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          [CSRF_HEADER_NAME]: CSRF_HEADER_VALUE,
        },
        body: JSON.stringify({
          action: 'complete_sso',
          connectionId: ssoCompleteConnectionId.trim(),
          state: ssoStateInput.trim(),
          nonce: ssoNonceInput.trim(),
          learnerConsentAccepted: ssoLearnerConsentAccepted,
          learnerConsentPolicyVersion: ssoLearnerPolicyVersion.trim(),
          linkMethod: ssoLinkMethod,
        }),
      });

      const payload = (await response.json().catch(() => ({}))) as {
        link?: PartnerAccountLinkClient;
      } & ApiErrorPayload;

      if (!response.ok || !payload.link) {
        throw new Error(
          payload.error?.message ?? 'Could not complete partner SSO link.',
        );
      }

      const createdLink = payload.link;
      setLinks((current) => [
        ...current.filter((item) => item.id !== createdLink.id),
        createdLink,
      ]);
      setOneTimeSsoChallenge(null);
      setSsoStateInput('');
      setSsoNonceInput('');
      setResultConnectionId(createdLink.connectionId);
      setSsoDrawerOpen(false);
      pushToast({
        variant: 'success',
        title: 'Universal account linked',
        description: `Partner ID ${createdLink.partnerExternalUserId} is now linked to your existing Study Buddy account.`,
      });
    } catch (error) {
      const msg =
        error instanceof Error
          ? error.message
          : 'Could not complete partner SSO link.';
      setActionError({
        title: 'SSO link completion failed',
        message: msg,
        onRetry: () => void submitCompleteSso(),
      });
    } finally {
      setIsCompletingSso(false);
    }
  }

  async function handleConfirmRevokeLink() {
    if (!revokeConfirmLink || isRevokingLink) return;
    setIsRevokingLink(true);
    setActionError(null);
    try {
      const response = await fetch('/api/workspace/integrations/sso', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          [CSRF_HEADER_NAME]: CSRF_HEADER_VALUE,
        },
        body: JSON.stringify({
          action: 'revoke_link',
          linkId: revokeConfirmLink.id,
        }),
      });

      const payload = (await response.json().catch(() => ({}))) as {
        link?: PartnerAccountLinkClient;
      } & ApiErrorPayload;

      if (!response.ok || !payload.link) {
        throw new Error(
          payload.error?.message ?? 'Could not disconnect partner link.',
        );
      }

      const updatedLink = payload.link;
      setLinks((current) =>
        current.map((item) => (item.id === updatedLink.id ? updatedLink : item)),
      );
      setRevokeConfirmLink(null);
      pushToast({
        variant: 'success',
        title: 'Partner link disconnected',
        description:
          'Subject-scoped partner tokens were revoked. Your universal Study Buddy workspace remains intact.',
      });
    } catch (error) {
      const msg =
        error instanceof Error
          ? error.message
          : 'Could not disconnect partner link.';
      setActionError({
        title: 'Disconnect partner link failed',
        message: msg,
        onRetry: () => void handleConfirmRevokeLink(),
      });
    } finally {
      setIsRevokingLink(false);
    }
  }

  async function runFetchLearnerResult() {
    if (isLoadingLearnerResult) return;
    setIsLoadingLearnerResult(true);
    setActionError(null);
    try {
      const params = new URLSearchParams({
        mode: 'learner_result',
        connectionId: resultConnectionId.trim(),
        attemptId: resultAttemptId.trim(),
      });
      if (resultLearnerUserId.trim()) {
        params.set('learnerUserId', resultLearnerUserId.trim());
      }
      const response = await fetch(
        `/api/workspace/integrations/reports?${params.toString()}`,
        {
          method: 'GET',
          headers: { Accept: 'application/json' },
          cache: 'no-store',
        },
      );
      const payload = (await response.json().catch(() => ({}))) as {
        flow?: PartnerLearnerAttemptResultViewClient;
      } & ApiErrorPayload;

      if (!response.ok || !payload.flow) {
        throw new Error(
          payload.error?.message ??
            'Could not load candidate-safe partner result flow.',
        );
      }
      setLearnerResultView(payload.flow);
    } catch (error) {
      const msg =
        error instanceof Error
          ? error.message
          : 'Could not load candidate-safe partner result flow.';
      setActionError({
        title: 'Learner result lookup failed',
        message: msg,
        onRetry: () => void runFetchLearnerResult(),
      });
    } finally {
      setIsLoadingLearnerResult(false);
    }
  }

  function handleFetchLearnerResult(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    void runFetchLearnerResult();
  }

  async function runSubmitDispatch() {
    if (isDispatching || !selectedConnection) return;
    setIsDispatching(true);
    setActionError(null);
    try {
      const targetCohortIds = parseCsvIds(dispatchCohortIdsCsv);
      const targetLearnerUserIds = parseCsvIds(dispatchLearnerIdsCsv);

      const response = await fetch('/api/workspace/integrations/dispatch', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          [CSRF_HEADER_NAME]: CSRF_HEADER_VALUE,
        },
        body: JSON.stringify({
          connectionId: selectedConnection.id,
          kind: dispatchKind,
          sourceAssignmentId:
            dispatchKind === 'assignment'
              ? dispatchAssignmentId.trim() || null
              : null,
          sourceTestId:
            dispatchKind === 'assessment' ? dispatchTestId.trim() || null : null,
          publishedSnapshotId:
            dispatchKind === 'assessment'
              ? dispatchSnapshotId.trim() || null
              : null,
          targetCohortIds,
          targetLearnerUserIds,
          externalCourseRef: dispatchExternalCourseRef.trim() || undefined,
          notes: dispatchNotes.trim() || undefined,
        }),
      });

      const payload = (await response.json().catch(() => ({}))) as {
        dispatch?: IntegrationDistributionDispatchClient;
      } & ApiErrorPayload;

      if (!response.ok || !payload.dispatch) {
        throw new Error(
          payload.error?.message ??
            'Could not dispatch selective partner assignment or assessment.',
        );
      }

      const createdDispatch = payload.dispatch;
      setDispatches((current) => [createdDispatch, ...current]);
      setDispatchNotes('');
      setDispatchExternalCourseRef('');
      setDispatchDrawerOpen(false);
      pushToast({
        variant: 'success',
        title: 'Selective partner dispatch sent',
        description: `Targeted ${createdDispatch.targetedLearnerCount} enrolled learner(s). Personal study plans remain untouched.`,
      });
      await refreshConnectionDetails(selectedConnection.id);
    } catch (error) {
      const msg =
        error instanceof Error
          ? error.message
          : 'Could not dispatch selective partner assignment or assessment.';
      setActionError({
        title: 'Selective dispatch failed',
        message: msg,
        onRetry: () => void runSubmitDispatch(),
      });
    } finally {
      setIsDispatching(false);
    }
  }

  function submitDispatch(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    void runSubmitDispatch();
  }

  async function runFetchTeacherReport() {
    if (isLoadingTeacherReport || !selectedConnection) return;
    setIsLoadingTeacherReport(true);
    setActionError(null);
    try {
      const params = new URLSearchParams({
        mode: 'teacher_report',
        connectionId: selectedConnection.id,
        assignmentId: reportAssignmentId.trim(),
      });
      const response = await fetch(
        `/api/workspace/integrations/reports?${params.toString()}`,
        {
          method: 'GET',
          headers: { Accept: 'application/json' },
          cache: 'no-store',
        },
      );
      const payload = (await response.json().catch(() => ({}))) as {
        report?: PartnerTeacherScopedReportViewClient;
      } & ApiErrorPayload;

      if (!response.ok || !payload.report) {
        throw new Error(
          payload.error?.message ?? 'Could not load scoped teacher report.',
        );
      }
      setTeacherReport(payload.report);
      await refreshConnectionDetails(selectedConnection.id);
    } catch (error) {
      const msg =
        error instanceof Error
          ? error.message
          : 'Could not load scoped teacher report.';
      setActionError({
        title: 'Teacher report unavailable',
        message: msg,
        onRetry: () => void runFetchTeacherReport(),
      });
    } finally {
      setIsLoadingTeacherReport(false);
    }
  }

  function handleFetchTeacherReport(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    void runFetchTeacherReport();
  }

  const normalizedConnectionSearch = connectionSearch.trim().toLowerCase();
  const filteredConnections = connections.filter((conn) => {
    if (
      connectionStatusFilter !== 'all' &&
      conn.status !== connectionStatusFilter
    ) {
      return false;
    }
    if (!normalizedConnectionSearch) return true;
    return (
      conn.partnerDisplayName
        .toLowerCase()
        .includes(normalizedConnectionSearch) ||
      conn.externalTenantId.toLowerCase().includes(normalizedConnectionSearch) ||
      conn.partnerKind.toLowerCase().includes(normalizedConnectionSearch) ||
      conn.id.toLowerCase().includes(normalizedConnectionSearch)
    );
  });

  const normalizedDispatchSearch = dispatchSearch.trim().toLowerCase();
  const filteredDispatches = dispatches.filter((disp) => {
    if (dispatchKindFilter !== 'all' && disp.kind !== dispatchKindFilter) {
      return false;
    }
    if (!normalizedDispatchSearch) return true;
    return (
      (disp.sourceAssignmentId ?? '')
        .toLowerCase()
        .includes(normalizedDispatchSearch) ||
      (disp.sourceTestId ?? '')
        .toLowerCase()
        .includes(normalizedDispatchSearch) ||
      (disp.publishedSnapshotId ?? '')
        .toLowerCase()
        .includes(normalizedDispatchSearch) ||
      (disp.notes ?? '').toLowerCase().includes(normalizedDispatchSearch) ||
      disp.id.toLowerCase().includes(normalizedDispatchSearch)
    );
  });

  const quickWorkspaceLinks = (
    <div className="mt-3 flex flex-wrap items-center justify-center gap-2 text-xs">
      <Link
        href="/app/institutions"
        className="inline-flex min-h-9 items-center gap-1 rounded-[var(--radius-md)] border border-[var(--color-border)] bg-[var(--color-surface)] px-3 py-1.5 font-medium text-[var(--color-text)] transition-colors hover:border-[var(--color-brand-primary)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--color-focus)]"
      >
        <span>Institution Workspace</span>
        <ArrowUpRight className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
      </Link>
      <Link
        href="/app/assignments"
        className="inline-flex min-h-9 items-center gap-1 rounded-[var(--radius-md)] border border-[var(--color-border)] bg-[var(--color-surface)] px-3 py-1.5 font-medium text-[var(--color-text)] transition-colors hover:border-[var(--color-brand-primary)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--color-focus)]"
      >
        <span>Assignments Workspace</span>
        <ArrowUpRight className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
      </Link>
      <Link
        href="/app/developers"
        className="inline-flex min-h-9 items-center gap-1 rounded-[var(--radius-md)] border border-[var(--color-border)] bg-[var(--color-surface)] px-3 py-1.5 font-medium text-[var(--color-text)] transition-colors hover:border-[var(--color-brand-primary)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--color-focus)]"
      >
        <span>Developer Portal</span>
        <ArrowUpRight className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
      </Link>
    </div>
  );

  function renderConnectionStatusBadge(
    status: InstitutionIntegrationConnectionClient['status'],
  ) {
    if (status === 'active') {
      return (
        <span className="inline-flex items-center gap-1 rounded-[var(--radius-sm)] bg-[var(--color-brand-primary-subtle)] px-2 py-0.5 text-xs font-semibold text-[var(--color-brand-primary-ink)]">
          <CheckCircle2 className="h-3 w-3 shrink-0" aria-hidden="true" />
          <span>Active</span>
        </span>
      );
    }
    if (status === 'paused') {
      return (
        <span className="inline-flex items-center gap-1 rounded-[var(--radius-sm)] border border-[var(--color-warning)] bg-[var(--color-surface-raised)] px-2 py-0.5 text-xs font-semibold text-[var(--color-warning)]">
          <PauseCircle className="h-3 w-3 shrink-0" aria-hidden="true" />
          <span>Paused</span>
        </span>
      );
    }
    return (
      <span className="inline-flex items-center gap-1 rounded-[var(--radius-sm)] border border-[var(--color-danger)] bg-[var(--color-surface-raised)] px-2 py-0.5 text-xs font-semibold text-[var(--color-danger)]">
        <Ban className="h-3 w-3 shrink-0" aria-hidden="true" />
        <span>Revoked</span>
      </span>
    );
  }

  const connectionsTab = (
    <div className="space-y-6">
      {connections.length === 0 ? (
        <div className="space-y-3">
          <StateSurface
            variant="empty"
            badgeLabel="No partner connections"
            title="No institutional DD-oodle or LMS integrations yet"
            description="Register a connection with explicit institution pilot consent to enable learner SSO linking, selective dispatches, and scoped teacher reports."
            actionLabel="Register Partner"
            onAction={() => setRegisterPartnerDrawerOpen(true)}
          />
          {quickWorkspaceLinks}
        </div>
      ) : (
        <section
          aria-labelledby="registered-connections-heading"
          className="space-y-4 rounded-xl border border-[var(--color-border)] bg-[var(--color-surface)] p-5 shadow-[var(--shadow-sm)]"
        >
          <div className="flex flex-wrap items-end justify-between gap-3">
            <div>
              <h2
                id="registered-connections-heading"
                className="text-base font-semibold text-[var(--color-text)]"
              >
                Institution Partner Connections ({filteredConnections.length} of{' '}
                {connections.length})
              </h2>
              <p className="mt-0.5 text-xs text-[var(--color-text-muted)]">
                Scoped to same-tenant Developer Apps with explicit pilot consent.
              </p>
            </div>
            <div className="flex flex-wrap items-end gap-3">
              <div className="w-56">
                <Input
                  label="Filter connections"
                  name="connectionSearch"
                  placeholder="Search partner, tenant, or ID"
                  value={connectionSearch}
                  onChange={(e) => setConnectionSearch(e.target.value)}
                />
              </div>
              <div className="w-44">
                <Select
                  label="Status filter"
                  value={connectionStatusFilter}
                  onChange={(e) =>
                    setConnectionStatusFilter(
                      e.target.value as 'all' | 'active' | 'paused' | 'revoked',
                    )
                  }
                  options={[
                    { value: 'all', label: 'All statuses' },
                    { value: 'active', label: 'Active' },
                    { value: 'paused', label: 'Paused' },
                    { value: 'revoked', label: 'Revoked' },
                  ]}
                />
              </div>
              {(connectionSearch.trim().length > 0 ||
                connectionStatusFilter !== 'all') ? (
                <Button
                  type="button"
                  size="sm"
                  variant="ghost"
                  onClick={() => {
                    setConnectionSearch('');
                    setConnectionStatusFilter('all');
                  }}
                >
                  Reset filters
                </Button>
              ) : null}
            </div>
          </div>

          {filteredConnections.length === 0 ? (
            <StateSurface
              compact
              variant="empty"
              badgeLabel="No matching connections"
              title="No partner connections match your filters"
              description="Clear the search query or status filter to view all registered institutional connections."
              actionLabel="Reset filters"
              onAction={() => {
                setConnectionSearch('');
                setConnectionStatusFilter('all');
              }}
            />
          ) : (
            <div className="space-y-3">
              {filteredConnections.map((conn) => (
                <article
                  key={conn.id}
                  className="rounded-xl border border-[var(--color-border)] bg-[var(--color-surface-raised)] p-4"
                >
                  <div className="flex flex-wrap items-start justify-between gap-3">
                    <div className="min-w-0 space-y-1">
                      <div className="flex flex-wrap items-center gap-2">
                        <h3 className="text-sm font-semibold text-[var(--color-text)]">
                          {conn.partnerDisplayName}
                        </h3>
                        {renderConnectionStatusBadge(conn.status)}
                        <span className="inline-flex items-center rounded-[var(--radius-sm)] border border-[var(--color-border)] bg-[var(--color-surface)] px-2 py-0.5 font-mono text-xs text-[var(--color-text-muted)]">
                          {conn.partnerKind}
                        </span>
                        {conn.pilotMode ? (
                          <span className="inline-flex items-center gap-1 rounded-[var(--radius-sm)] border border-[var(--color-brand-secondary)] bg-[var(--color-surface)] px-2 py-0.5 text-xs font-semibold text-[var(--color-brand-secondary-ink)]">
                            <Sparkles
                              className="h-3 w-3 shrink-0"
                              aria-hidden="true"
                            />
                            <span>
                              Pilot Mode ({conn.pilotConsentPolicyVersion})
                            </span>
                          </span>
                        ) : null}
                      </div>
                      <p className="font-mono text-xs text-[var(--color-text-muted)]">
                        Connection: {conn.id} · Institution: {conn.institutionId}{' '}
                        · External Tenant: {conn.externalTenantId} · App:{' '}
                        {conn.developerAppId}
                      </p>
                      <p className="text-xs text-[var(--color-text-muted)]">
                        Modules: {conn.enabledModules.join(', ')} · Scopes:{' '}
                        {conn.allowedReportingScopes.join(', ')}
                      </p>
                      {conn.status === 'revoked' && conn.revocationReason ? (
                        <p className="text-xs text-[var(--color-danger)]">
                          Revoked: {conn.revocationReason}
                        </p>
                      ) : null}
                    </div>

                    <div className="flex flex-wrap items-center gap-2">
                      <Button
                        size="sm"
                        variant="secondary"
                        onClick={() => {
                          setSelectedConnectionId(conn.id);
                          setActiveTab('dispatch_reports');
                          void refreshConnectionDetails(conn.id);
                        }}
                      >
                        <Activity
                          className="h-3.5 w-3.5 shrink-0"
                          aria-hidden="true"
                        />
                        <span>Inspect &amp; Dispatch</span>
                      </Button>
                      {conn.status === 'active' ? (
                        <Button
                          size="sm"
                          variant="danger"
                          onClick={() => setRevokeConfirmConnection(conn)}
                        >
                          <Ban
                            className="h-3.5 w-3.5 shrink-0"
                            aria-hidden="true"
                          />
                          <span>Disconnect &amp; Revoke All Tokens</span>
                        </Button>
                      ) : null}
                    </div>
                  </div>
                </article>
              ))}
            </div>
          )}
        </section>
      )}
    </div>
  );

  const ssoTab = (
    <div className="space-y-6">
      <div
        role="note"
        className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-[var(--color-brand-primary)] bg-[var(--color-brand-primary-subtle)] p-4"
      >
        <div className="flex min-w-0 flex-1 items-start gap-3">
          <ShieldCheck
            className="mt-0.5 h-5 w-5 shrink-0 text-[var(--color-brand-primary-ink)]"
            aria-hidden="true"
          />
          <div className="space-y-1 text-xs">
            <p className="font-semibold text-[var(--color-text)]">
              One Universal Account — Zero Duplicate Identities
            </p>
            <p className="text-[var(--color-text-muted)]">
              Partner SSO links bind your external coaching or DD-oodle identity
              directly to your existing Study Buddy universal account with
              explicit revocable consent. Your personal goals, notes, study plans,
              and practice history remain strictly private.
            </p>
          </div>
        </div>
        <Button
          type="button"
          size="sm"
          variant="primary"
          onClick={() => setSsoDrawerOpen(true)}
        >
          <Link2 className="h-4 w-4 shrink-0" aria-hidden="true" />
          <span>Link Partner SSO</span>
        </Button>
      </div>

      {oneTimeSsoChallenge ? (
        <section
          role="region"
          aria-label="One-time SSO handshake challenge"
          className="rounded-xl border-2 border-[var(--color-brand-primary)] bg-[var(--color-brand-primary-subtle)] p-5 shadow-[var(--shadow-sm)]"
        >
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div>
              <h3 className="text-sm font-semibold text-[var(--color-text)]">
                Single-Use SSO Handshake Challenge Issued
              </h3>
              <p className="text-xs text-[var(--color-text-muted)]">
                Only SHA-256 hashes of state and nonce are persisted at rest.
                Expires at {formatUtcTimestamp(oneTimeSsoChallenge.expiresAt)}.
              </p>
            </div>
            <Button
              size="sm"
              variant="secondary"
              onClick={() => setOneTimeSsoChallenge(null)}
            >
              <span>Dismiss</span>
            </Button>
          </div>
          <div className="mt-3 grid gap-3 sm:grid-cols-2">
            <div className="rounded-lg border border-[var(--color-border)] bg-[var(--color-surface)] p-3">
              <p className="text-xs text-[var(--color-text-muted)]">
                stateOnce
              </p>
              <div className="mt-1 flex items-center justify-between gap-2">
                <code className="truncate font-mono text-xs text-[var(--color-text)]">
                  {oneTimeSsoChallenge.stateOnce}
                </code>
                <Button
                  size="sm"
                  variant="ghost"
                  onClick={() =>
                    void handleCopyText(
                      'stateOnce',
                      oneTimeSsoChallenge.stateOnce,
                    )
                  }
                >
                  <Copy className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>Copy</span>
                </Button>
              </div>
            </div>
            <div className="rounded-lg border border-[var(--color-border)] bg-[var(--color-surface)] p-3">
              <p className="text-xs text-[var(--color-text-muted)]">
                nonceOnce
              </p>
              <div className="mt-1 flex items-center justify-between gap-2">
                <code className="truncate font-mono text-xs text-[var(--color-text)]">
                  {oneTimeSsoChallenge.nonceOnce}
                </code>
                <Button
                  size="sm"
                  variant="ghost"
                  onClick={() =>
                    void handleCopyText(
                      'nonceOnce',
                      oneTimeSsoChallenge.nonceOnce,
                    )
                  }
                >
                  <Copy className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>Copy</span>
                </Button>
              </div>
            </div>
          </div>
        </section>
      ) : null}

      <section
        aria-labelledby="linked-partner-identities-heading"
        className="space-y-4 rounded-xl border border-[var(--color-border)] bg-[var(--color-surface)] p-5 shadow-[var(--shadow-sm)]"
      >
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2
            id="linked-partner-identities-heading"
            className="text-base font-semibold text-[var(--color-text)]"
          >
            Your Linked Partner Identities ({links.length})
          </h2>
          <Button
            type="button"
            size="sm"
            variant="secondary"
            onClick={() => setSsoDrawerOpen(true)}
          >
            <Lock className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
            <span>SSO Handshake</span>
          </Button>
        </div>
        {links.length === 0 ? (
          <div className="space-y-3">
            <StateSurface
              compact
              variant="empty"
              badgeLabel="No partner links"
              title="No external partner accounts linked yet"
              description="Complete an SSO handshake when invited by an institution to connect DD-oodle or your coaching LMS."
              actionLabel="Link Partner SSO"
              onAction={() => setSsoDrawerOpen(true)}
            />
            {quickWorkspaceLinks}
          </div>
        ) : (
          <div className="space-y-3">
            {links.map((link) => (
              <article
                key={link.id}
                className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-[var(--color-border)] bg-[var(--color-surface-raised)] p-4"
              >
                <div className="min-w-0 space-y-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="text-sm font-semibold text-[var(--color-text)]">
                      {PARTNER_KIND_LABELS[link.partnerKind]}
                    </span>
                    <span
                      className={cn(
                        'inline-flex items-center gap-1 rounded-[var(--radius-sm)] px-2 py-0.5 text-xs font-semibold',
                        link.status === 'active'
                          ? 'bg-[var(--color-brand-primary-subtle)] text-[var(--color-brand-primary-ink)]'
                          : 'border border-[var(--color-danger)] text-[var(--color-danger)]',
                      )}
                    >
                      {link.status === 'active' ? (
                        <CheckCircle2
                          className="h-3 w-3 shrink-0"
                          aria-hidden="true"
                        />
                      ) : (
                        <Ban className="h-3 w-3 shrink-0" aria-hidden="true" />
                      )}
                      <span>
                        {link.status === 'active'
                          ? 'Active Link'
                          : 'Disconnected'}
                      </span>
                    </span>
                  </div>
                  <p className="font-mono text-xs text-[var(--color-text-muted)]">
                    Partner User: {link.partnerExternalUserId} · Tenant:{' '}
                    {link.externalTenantId} · Method: {link.linkMethod} ·
                    Consent: {link.learnerConsentPolicyVersion} · Linked:{' '}
                    {formatUtcTimestamp(link.linkedAt)}
                  </p>
                </div>

                {link.status === 'active' ? (
                  <Button
                    size="sm"
                    variant="danger"
                    onClick={() => setRevokeConfirmLink(link)}
                  >
                    <Unlink className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                    <span>Disconnect Partner Link</span>
                  </Button>
                ) : null}
              </article>
            ))}
          </div>
        )}
      </section>

      <section
        aria-labelledby="candidate-safe-result-flow-heading"
        className="rounded-xl border border-[var(--color-border)] bg-[var(--color-surface)] p-5 shadow-[var(--shadow-sm)]"
      >
        <h2
          id="candidate-safe-result-flow-heading"
          className="text-base font-semibold text-[var(--color-text)]"
        >
          Candidate-Safe Partner Attempt &amp; Result Flow
        </h2>
        <p className="mt-0.5 text-xs text-[var(--color-text-muted)]">
          Inspect the exact released or withheld score view exposed back to a
          linked partner portal. Pre-release answer keys and withheld totals
          are never leaked.
        </p>

        <form
          onSubmit={(e) => void handleFetchLearnerResult(e)}
          className="mt-4 grid gap-4 sm:grid-cols-4 sm:items-end"
          noValidate
        >
          <Input
            label="Connection ID"
            name="resultConnectionId"
            placeholder="intconn_..."
            value={resultConnectionId}
            onChange={(e) => setResultConnectionId(e.target.value)}
          />
          <Input
            label="Attempt ID"
            name="resultAttemptId"
            placeholder="att_..."
            value={resultAttemptId}
            onChange={(e) => setResultAttemptId(e.target.value)}
          />
          <Input
            label="Learner User ID"
            name="resultLearnerUserId"
            value={resultLearnerUserId}
            onChange={(e) => setResultLearnerUserId(e.target.value)}
          />
          <Button
            type="submit"
            variant="secondary"
            isLoading={isLoadingLearnerResult}
            loadingLabel="Loading..."
          >
            <span>Inspect Candidate-Safe Result</span>
          </Button>
        </form>

        {learnerResultView ? (
          <div className="mt-4 rounded-xl border border-[var(--color-border)] bg-[var(--color-surface-raised)] p-4 text-xs">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="font-semibold text-[var(--color-text)]">
                Attempt {learnerResultView.attemptId} · Status:{' '}
                {learnerResultView.resultView.releaseStatus}
              </span>
              <span className="font-mono text-[var(--color-brand-primary-ink)]">
                personalRecordsIsolated=
                {String(learnerResultView.personalRecordsIsolated)}
              </span>
            </div>
            <p className="mt-1 text-[var(--color-text-muted)]">
              Score:{' '}
              {typeof learnerResultView.resultView.totalObtainedMarks === 'number'
                ? `${learnerResultView.resultView.totalObtainedMarks} / ${learnerResultView.resultView.totalMaxMarks}${typeof learnerResultView.resultView.accuracyPercent === 'number' ? ` (${learnerResultView.resultView.accuracyPercent}%)` : ''}`
                : 'Withheld pending official result release'}
              {learnerResultView.resultView.releasedAt
                ? ` · Released: ${formatUtcTimestamp(learnerResultView.resultView.releasedAt)}`
                : ''}
            </p>
          </div>
        ) : null}
      </section>
    </div>
  );

  const pilotConsentsTab = (
    <div className="space-y-6">
      <section className="rounded-xl border border-[var(--color-border)] bg-[var(--color-surface)] p-5 shadow-[var(--shadow-sm)]">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <h2 className="text-base font-semibold text-[var(--color-text)]">
              Pilot Consent Governance &amp; Personal Plan Isolation
            </h2>
            <p className="mt-0.5 text-xs text-[var(--color-text-muted)]">
              Every partner connection records explicit institutional pilot consent and strictly enforces zero leakage of private personal notes, bookmarks, and study plans.
            </p>
          </div>
          <div className="flex flex-wrap gap-2">
            <Button
              type="button"
              size="sm"
              variant="secondary"
              onClick={() => setPilotConsentDrawerOpen(true)}
            >
              <ShieldCheck className="h-4 w-4 shrink-0" aria-hidden="true" />
              <span>Manage Pilot Consent</span>
            </Button>
            <Link
              href="/app/institutions"
              className="inline-flex min-h-11 items-center gap-1.5 rounded-[var(--radius-md)] border border-[var(--color-border)] bg-[var(--color-surface-raised)] px-3 py-1.5 text-xs font-medium text-[var(--color-text)] hover:bg-[var(--color-brand-primary-subtle)]"
            >
              <span>Learner Share Consents</span>
              <ArrowUpRight className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
            </Link>
          </div>
        </div>

        {connections.length === 0 ? (
          <div className="mt-4">
            <StateSurface
              compact
              variant="empty"
              badgeLabel="No active pilots"
              title="No institutional pilot connections registered"
              description="Register a DD-oodle or LMS connection with explicit institution pilot consent to review reporting boundaries."
              actionLabel="Register Partner"
              onAction={() => setRegisterPartnerDrawerOpen(true)}
            />
          </div>
        ) : (
          <ul className="mt-4 grid gap-3 md:grid-cols-2">
            {connections.map((conn) => (
              <li
                key={conn.id}
                className="rounded-lg border border-[var(--color-border)] bg-[var(--color-surface-raised)] p-4 text-xs"
              >
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="text-sm font-semibold text-[var(--color-text)]">
                    {conn.partnerDisplayName}
                  </span>
                  {renderConnectionStatusBadge(conn.status)}
                </div>
                <p className="mt-1 font-mono text-[var(--color-text-muted)]">
                  Policy: {conn.pilotConsentPolicyVersion} · Accepted:{' '}
                  {formatUtcTimestamp(conn.pilotConsentAcceptedAt)}
                </p>
                <p className="mt-1.5 text-[var(--color-text-muted)]">
                  Allowed reporting scopes: {conn.allowedReportingScopes.join(', ')}
                </p>
              </li>
            ))}
          </ul>
        )}
      </section>
    </div>
  );

  const dispatchAndReportsTab = (
    <div className="space-y-6">
      {!selectedConnection ? (
        <div className="space-y-3">
          <StateSurface
            variant="empty"
            badgeLabel="Select a connection"
            title="Register or select a partner connection first"
            description="Selective partner dispatches, scoped teacher reports, and webhook monitoring require an institutional partner connection."
          />
          {quickWorkspaceLinks}
        </div>
      ) : (
        <>
          <section
            aria-labelledby="selective-dispatch-heading"
            className="rounded-xl border border-[var(--color-border)] bg-[var(--color-surface)] p-5 shadow-[var(--shadow-sm)]"
          >
            <div className="flex flex-wrap items-start justify-between gap-3">
              <div>
                <h2
                  id="selective-dispatch-heading"
                  className="text-base font-semibold text-[var(--color-text)]"
                >
                  Selective Assignment &amp; Assessment Dispatch
                </h2>
                <p className="mt-0.5 text-xs text-[var(--color-text-muted)]">
                  Target specific cohorts or enrolled learner IDs. Broad
                  un-targeted broadcasts are rejected, and dispatches never
                  overwrite learner PersonalPlanInstance items.
                </p>
              </div>
              <div className="flex flex-wrap items-center gap-2">
                <span className="font-mono text-xs text-[var(--color-brand-primary-ink)]">
                  {selectedConnection.partnerDisplayName} ({selectedConnection.id})
                </span>
                <Button
                  type="button"
                  size="sm"
                  variant="primary"
                  onClick={() => setDispatchDrawerOpen(true)}
                >
                  <Send className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                  <span>New Selective Dispatch</span>
                </Button>
              </div>
            </div>

            {dispatches.length === 0 ? (
              <div className="mt-5 border-t border-[var(--color-border)] pt-4">
                <StateSurface
                  compact
                  variant="empty"
                  badgeLabel="No dispatches yet"
                  title="No selective partner dispatches sent for this connection"
                  description="Target specific cohorts or enrolled learner IDs. Learner personal study schedules are never overwritten."
                  actionLabel="New Selective Dispatch"
                  onAction={() => setDispatchDrawerOpen(true)}
                />
                {quickWorkspaceLinks}
              </div>
            ) : (
              <div className="mt-5 space-y-3 border-t border-[var(--color-border)] pt-4">
                <div className="flex flex-wrap items-end justify-between gap-3">
                  <h3 className="text-xs font-semibold uppercase tracking-wide text-[var(--color-text-muted)]">
                    Recent Dispatches ({filteredDispatches.length} of{' '}
                    {dispatches.length})
                  </h3>
                  <div className="flex flex-wrap items-end gap-3">
                    <div className="w-56">
                      <Input
                        label="Filter dispatches"
                        name="dispatchSearch"
                        placeholder="Search assignment, test, or notes"
                        value={dispatchSearch}
                        onChange={(e) => setDispatchSearch(e.target.value)}
                      />
                    </div>
                    <div className="w-44">
                      <Select
                        label="Dispatch kind"
                        value={dispatchKindFilter}
                        onChange={(e) =>
                          setDispatchKindFilter(
                            e.target.value as 'all' | 'assignment' | 'assessment',
                          )
                        }
                        options={[
                          { value: 'all', label: 'All kinds' },
                          { value: 'assignment', label: 'Assignment' },
                          { value: 'assessment', label: 'Assessment' },
                        ]}
                      />
                    </div>
                    {(dispatchSearch.trim().length > 0 ||
                      dispatchKindFilter !== 'all') ? (
                      <Button
                        type="button"
                        size="sm"
                        variant="ghost"
                        onClick={() => {
                          setDispatchSearch('');
                          setDispatchKindFilter('all');
                        }}
                      >
                        Reset filters
                      </Button>
                    ) : null}
                  </div>
                </div>

                {filteredDispatches.length === 0 ? (
                  <StateSurface
                    compact
                    variant="empty"
                    badgeLabel="No matching dispatches"
                    title="No dispatches match your current filters"
                    description="Reset the dispatch search or kind filter to inspect recent selective deliveries."
                    actionLabel="Reset filters"
                    onAction={() => {
                      setDispatchSearch('');
                      setDispatchKindFilter('all');
                    }}
                  />
                ) : (
                  <div className="space-y-2">
                    {filteredDispatches.map((disp) => (
                      <div
                        key={disp.id}
                        className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-[var(--color-border)] bg-[var(--color-surface-raised)] px-3 py-2 text-xs"
                      >
                        <div className="min-w-0">
                          <span className="font-semibold text-[var(--color-text)]">
                            {disp.kind.toUpperCase()}
                          </span>{' '}
                          <span className="font-mono text-[var(--color-text-muted)]">
                            {disp.sourceAssignmentId ??
                              disp.publishedSnapshotId ??
                              disp.sourceTestId}
                          </span>
                          {disp.notes ? (
                            <span className="ml-2 text-[var(--color-text-muted)]">
                              — {disp.notes}
                            </span>
                          ) : null}
                        </div>
                        <span className="font-mono text-[var(--color-brand-primary-ink)]">
                          {disp.targetedLearnerCount} targeted
                        </span>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            )}
          </section>

          <section
            aria-labelledby="teacher-scoped-report-heading"
            className="rounded-xl border border-[var(--color-border)] bg-[var(--color-surface)] p-5 shadow-[var(--shadow-sm)]"
          >
            <h2
              id="teacher-scoped-report-heading"
              className="text-base font-semibold text-[var(--color-text)]"
            >
              Teacher Scoped Report &amp; Consent Boundary
            </h2>
            <p className="mt-0.5 text-xs text-[var(--color-text-muted)]">
              Exposes institutional submissions plus only explicitly consented
              personal summary scopes. Revoking consent immediately removes
              personal scopes from partner views.
            </p>

            <form
              onSubmit={(e) => void handleFetchTeacherReport(e)}
              className="mt-4 flex flex-wrap items-end gap-3"
              noValidate
            >
              <div className="min-w-60 flex-1">
                <Input
                  label="Assignment ID"
                  name="reportAssignmentId"
                  placeholder="asg_..."
                  value={reportAssignmentId}
                  onChange={(e) => setReportAssignmentId(e.target.value)}
                />
              </div>
              <Button
                type="submit"
                variant="secondary"
                isLoading={isLoadingTeacherReport}
                loadingLabel="Loading report..."
              >
                <span>Load Scoped Teacher Report</span>
              </Button>
            </form>

            {teacherReport ? (
              <div className="mt-4 space-y-4">
                <div
                  role="note"
                  className="rounded-lg border border-[var(--color-border)] bg-[var(--color-surface-raised)] p-3 text-xs text-[var(--color-text-muted)]"
                >
                  <p className="font-semibold text-[var(--color-text)]">
                    {teacherReport.assignmentTitle} (
                    {teacherReport.submittedCount}/
                    {teacherReport.targetedLearnerCount} submitted ·{' '}
                    {teacherReport.evaluatedCount} evaluated)
                  </p>
                  <p className="mt-1">
                    {teacherReport.personalDataBoundaryNote}
                  </p>
                </div>

                <div className="overflow-x-auto rounded-lg border border-[var(--color-border)]">
                  <table className="min-w-full divide-y divide-[var(--color-border)] text-left text-xs">
                    <thead className="bg-[var(--color-surface-raised)] text-[var(--color-text-muted)]">
                      <tr>
                        <th className="px-3 py-2 font-semibold">Learner</th>
                        <th className="px-3 py-2 font-semibold">
                          Partner External ID
                        </th>
                        <th className="px-3 py-2 font-semibold">Status</th>
                        <th className="px-3 py-2 font-semibold">Points</th>
                        <th className="px-3 py-2 font-semibold">
                          Consented Personal Scopes
                        </th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-[var(--color-border)] bg-[var(--color-surface)]">
                      {teacherReport.rows.map((row) => (
                        <tr key={row.learnerUserId}>
                          <td className="px-3 py-2 font-mono text-[var(--color-text)]">
                            {row.learnerUserId}
                          </td>
                          <td className="px-3 py-2 font-mono text-[var(--color-text-muted)]">
                            {row.partnerExternalUserId ?? 'Not linked'}
                          </td>
                          <td className="px-3 py-2 text-[var(--color-text)]">
                            {row.submissionStatus}
                          </td>
                          <td className="px-3 py-2 font-mono text-[var(--color-text)]">
                            {row.awardedPoints !== null
                              ? row.awardedPoints
                              : '—'}
                          </td>
                          <td className="px-3 py-2 font-mono text-[var(--color-brand-primary-ink)]">
                            {row.consentedPersonalScopes.length > 0
                              ? row.consentedPersonalScopes.join(', ')
                              : 'None (strictly isolated)'}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>
            ) : null}
          </section>

          <section
            aria-labelledby="integration-monitoring-heading"
            className="rounded-xl border border-[var(--color-border)] bg-[var(--color-surface)] p-5 shadow-[var(--shadow-sm)]"
          >
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <h2
                  id="integration-monitoring-heading"
                  className="text-base font-semibold text-[var(--color-text)]"
                >
                  Integration &amp; Webhook Health Monitoring
                </h2>
                <p className="mt-0.5 text-xs text-[var(--color-text-muted)]">
                  Live delivery counters and redacted security audit events with
                  zero signing secrets or private learner PII.
                </p>
              </div>
              <Button
                size="sm"
                variant="secondary"
                isLoading={isLoadingMonitoring}
                loadingLabel="Refreshing..."
                onClick={() =>
                  void refreshConnectionDetails(selectedConnection.id)
                }
              >
                <RefreshCw
                  className="h-3.5 w-3.5 shrink-0"
                  aria-hidden="true"
                />
                <span>Refresh Monitoring</span>
              </Button>
            </div>

            {monitoringSummary ? (
              <div className="mt-4 space-y-4">
                <div className="grid gap-3 sm:grid-cols-3 lg:grid-cols-6">
                  <div className="rounded-lg border border-[var(--color-border)] bg-[var(--color-surface-raised)] p-3">
                    <p className="text-xs text-[var(--color-text-muted)]">
                      Active Links
                    </p>
                    <p className="mt-1 font-mono text-lg font-semibold text-[var(--color-text)]">
                      {monitoringSummary.activeAccountLinksCount}
                    </p>
                  </div>
                  <div className="rounded-lg border border-[var(--color-border)] bg-[var(--color-surface-raised)] p-3">
                    <p className="text-xs text-[var(--color-text-muted)]">
                      Dispatches
                    </p>
                    <p className="mt-1 font-mono text-lg font-semibold text-[var(--color-text)]">
                      {monitoringSummary.dispatchesCount}
                    </p>
                  </div>
                  <div className="rounded-lg border border-[var(--color-border)] bg-[var(--color-surface-raised)] p-3">
                    <p className="inline-flex items-center gap-1 text-xs text-[var(--color-text-muted)]">
                      <CheckCircle2
                        className="h-3.5 w-3.5 shrink-0 text-[var(--color-brand-primary-ink)]"
                        aria-hidden="true"
                      />
                      <span>Webhook Delivered</span>
                    </p>
                    <p className="mt-1 font-mono text-lg font-semibold text-[var(--color-brand-primary-ink)]">
                      {monitoringSummary.webhookDeliveryCounts.delivered}
                    </p>
                  </div>
                  <div className="rounded-lg border border-[var(--color-border)] bg-[var(--color-surface-raised)] p-3">
                    <p className="inline-flex items-center gap-1 text-xs text-[var(--color-text-muted)]">
                      <Clock
                        className="h-3.5 w-3.5 shrink-0 text-[var(--color-text-muted)]"
                        aria-hidden="true"
                      />
                      <span>Webhook Pending</span>
                    </p>
                    <p className="mt-1 font-mono text-lg font-semibold text-[var(--color-text)]">
                      {monitoringSummary.webhookDeliveryCounts.pending}
                    </p>
                  </div>
                  <div className="rounded-lg border border-[var(--color-border)] bg-[var(--color-surface-raised)] p-3">
                    <p className="inline-flex items-center gap-1 text-xs text-[var(--color-text-muted)]">
                      <RefreshCw
                        className="h-3.5 w-3.5 shrink-0 text-[var(--color-warning)]"
                        aria-hidden="true"
                      />
                      <span>Webhook Retrying</span>
                    </p>
                    <p className="mt-1 font-mono text-lg font-semibold text-[var(--color-warning)]">
                      {monitoringSummary.webhookDeliveryCounts.retrying}
                    </p>
                  </div>
                  <div className="rounded-lg border border-[var(--color-border)] bg-[var(--color-surface-raised)] p-3">
                    <p className="inline-flex items-center gap-1 text-xs text-[var(--color-text-muted)]">
                      <AlertTriangle
                        className="h-3.5 w-3.5 shrink-0 text-[var(--color-danger)]"
                        aria-hidden="true"
                      />
                      <span>Dead Letter</span>
                    </p>
                    <p className="mt-1 font-mono text-lg font-semibold text-[var(--color-danger)]">
                      {monitoringSummary.webhookDeliveryCounts.deadLetter}
                    </p>
                  </div>
                </div>

                {monitoringSummary.recentEvents.length > 0 ? (
                  <div className="space-y-2">
                    <h3 className="text-xs font-semibold uppercase tracking-wide text-[var(--color-text-muted)]">
                      Recent Integration Events (
                      {monitoringSummary.recentEvents.length})
                    </h3>
                    <div className="space-y-1.5">
                      {monitoringSummary.recentEvents.slice(0, 10).map((ev) => (
                        <div
                          key={ev.id}
                          className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-[var(--color-border)] bg-[var(--color-surface-raised)] px-3 py-2 text-xs"
                        >
                          <div className="min-w-0">
                            <span className="font-mono font-semibold text-[var(--color-text)]">
                              [{ev.kind}]
                            </span>{' '}
                            <span className="text-[var(--color-text-muted)]">
                              {ev.summary}
                            </span>
                          </div>
                          <span className="font-mono text-[var(--color-text-muted)]">
                            {formatUtcTimestamp(ev.occurredAt)}
                          </span>
                        </div>
                      ))}
                    </div>
                  </div>
                ) : null}
              </div>
            ) : (
              <p className="mt-3 text-xs text-[var(--color-text-muted)]">
                Select Refresh Monitoring to inspect connection metrics.
              </p>
            )}
          </section>
        </>
      )}
    </div>
  );

  const tabItems: readonly TabItem[] = [
    {
      id: 'connections',
      label: 'DD-oodle & Partners',
      content: connectionsTab,
    },
    {
      id: 'sso',
      label: 'Partner SSO',
      content: ssoTab,
    },
    {
      id: 'consents',
      label: 'Pilot Consents',
      content: pilotConsentsTab,
    },
    {
      id: 'dispatch_reports',
      label: 'Scoped Teacher Reports',
      content: dispatchAndReportsTab,
    },
  ];

  const activePilotConsentsCount = connections.filter(
    (c) => c.status === 'active' && Boolean(c.pilotConsentAcceptedAt),
  ).length;
  const scopedReportsCount = teacherReport ? 1 : dispatches.length;

  return (
    <div className="mx-auto w-full max-w-6xl space-y-6 px-4 py-6 sm:px-6 sm:py-8">
      <WorkspacePageHeader
        groupLabel="Ecosystem Integrations"
        title="Partner Integrations & Universal Account SSO"
        subtitle={`Connect institutional platforms like DD-oodle for account ${userId} via pilot consent, link universal learner accounts without duplicate identities, and dispatch selective assignments safely.`}
        actions={
          <>
            <Button
              type="button"
              size="sm"
              variant="primary"
              onClick={() => setRegisterPartnerDrawerOpen(true)}
            >
              <Link2 className="h-4 w-4 shrink-0" aria-hidden="true" />
              <span>Register Partner</span>
            </Button>
            <Button
              type="button"
              size="sm"
              variant="secondary"
              onClick={() => setSsoDrawerOpen(true)}
            >
              <Lock className="h-4 w-4 shrink-0" aria-hidden="true" />
              <span>Link Partner SSO</span>
            </Button>
            <Button
              type="button"
              size="sm"
              variant="secondary"
              onClick={() => setPilotConsentDrawerOpen(true)}
            >
              <ShieldCheck className="h-4 w-4 shrink-0" aria-hidden="true" />
              <span>Manage Pilot Consent</span>
            </Button>
            <Button
              size="sm"
              variant="ghost"
              isLoading={isRefreshing}
              loadingLabel="Refreshing..."
              onClick={() => void handleRefreshPortal()}
            >
              <RefreshCw className="h-4 w-4 shrink-0" aria-hidden="true" />
              <span>Refresh</span>
            </Button>
          </>
        }
      />

      {/* KPI Strip */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <MetricStatTile
          label="Ecosystem Partners"
          value={connections.length}
          caption="DD-oodle & coaching LMS bridges"
          icon={<WorkspaceIcon id="link" size={16} />}
          tone="primary"
        />
        <MetricStatTile
          label="SSO Links"
          value={links.filter((l) => l.status === 'active').length}
          caption="Zero duplicate universal accounts"
          icon={<WorkspaceIcon id="user" size={16} />}
          tone="secondary"
        />
        <MetricStatTile
          label="Active Pilot Consents"
          value={activePilotConsentsCount}
          caption="Institution admin approved policies"
          icon={<WorkspaceIcon id="shield" size={16} />}
          tone="success"
        />
        <MetricStatTile
          label="Scoped Reports"
          value={scopedReportsCount}
          caption="Dispatches & consented report views"
          icon={<WorkspaceIcon id="clipboard" size={16} />}
          tone="accent"
        />
      </div>

      {connections.length > 0 ? (
        <div className="flex flex-wrap items-end justify-between gap-4 rounded-xl border border-[var(--color-border)] bg-[var(--color-surface)] p-4 shadow-[var(--shadow-sm)]">
          <div className="w-full sm:w-72">
            <Select
              label="Active Partner Connection"
              value={selectedConnection?.id ?? ''}
              onChange={(e) => {
                setSelectedConnectionId(e.target.value);
                void refreshConnectionDetails(e.target.value);
              }}
              options={connections.map((conn) => ({
                value: conn.id,
                label: `${conn.partnerDisplayName} (${conn.status})`,
              }))}
            />
          </div>
          {selectedConnection ? (
            <p className="text-xs text-[var(--color-text-muted)]">
              Active tenant:{' '}
              <span className="font-mono text-[var(--color-text)]">
                {selectedConnection.externalTenantId}
              </span>{' '}
              · Policy:{' '}
              <span className="font-mono text-[var(--color-text)]">
                {selectedConnection.pilotConsentPolicyVersion}
              </span>
            </p>
          ) : null}
        </div>
      ) : null}

      {isOffline ? (
        <StateSurface
          compact
          variant="offline"
          badgeLabel="Offline"
          title="You are currently offline"
          description="Reconnect before registering partner connections, completing SSO handshakes, or dispatching assignments."
          actionLabel="Retry sync"
          onAction={() => void handleRefreshPortal()}
        />
      ) : null}

      {!persistenceConfigured ? (
        <StateSurface
          compact
          variant="error"
          badgeLabel="Persistence required"
          title="Integration persistence is not configured"
          description="Configure Firebase Firestore persistence in this environment before storing partner connections, SSO states, or selective dispatches."
        />
      ) : null}

      {loadError ? (
        <div
          role="alert"
          aria-live="assertive"
          className="flex flex-wrap items-start justify-between gap-3 rounded-xl border border-[var(--color-danger)] bg-[var(--color-surface)] p-4 shadow-[var(--shadow-sm)]"
        >
          <div className="flex min-w-0 flex-1 items-start gap-2.5">
            <AlertTriangle
              className="mt-0.5 h-5 w-5 shrink-0 text-[var(--color-danger)]"
              aria-hidden="true"
            />
            <div className="min-w-0 space-y-0.5">
              <p className="text-sm font-semibold text-[var(--color-text)]">
                Could not load Partner Integrations
              </p>
              <p className="text-xs text-[var(--color-text-muted)]">
                {loadError}
              </p>
            </div>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <Button
              size="sm"
              variant="secondary"
              onClick={() => void handleRefreshPortal()}
            >
              <RefreshCw className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
              <span>Retry</span>
            </Button>
            <Button
              size="sm"
              variant="ghost"
              onClick={() => setLoadError(null)}
            >
              <X className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
              <span>Dismiss</span>
            </Button>
          </div>
        </div>
      ) : null}

      {actionError ? (
        <div
          role="alert"
          aria-live="assertive"
          className="flex flex-wrap items-start justify-between gap-3 rounded-xl border border-[var(--color-danger)] bg-[var(--color-surface)] p-4 shadow-[var(--shadow-sm)]"
        >
          <div className="flex min-w-0 flex-1 items-start gap-2.5">
            <AlertTriangle
              className="mt-0.5 h-5 w-5 shrink-0 text-[var(--color-danger)]"
              aria-hidden="true"
            />
            <div className="min-w-0 space-y-0.5">
              <p className="text-sm font-semibold text-[var(--color-text)]">
                {actionError.title}
              </p>
              <p className="text-xs text-[var(--color-text-muted)]">
                {actionError.message}
              </p>
            </div>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            {actionError.onRetry ? (
              <Button
                size="sm"
                variant="secondary"
                onClick={actionError.onRetry}
              >
                <RefreshCw className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                <span>Retry</span>
              </Button>
            ) : null}
            <Button
              size="sm"
              variant="ghost"
              onClick={() => setActionError(null)}
            >
              <X className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
              <span>Dismiss</span>
            </Button>
          </div>
        </div>
      ) : null}

      {isRefreshing && connections.length === 0 && links.length === 0 ? (
        <div className="space-y-4">
          <SkeletonCard />
          <SkeletonList rows={3} />
        </div>
      ) : (
        <Tabs
          ariaLabel="Partner Integrations sections"
          items={tabItems}
          value={activeTab}
          onValueChange={setActiveTab}
        />
      )}

      {/* Drawer: Register Partner Connection */}
      <ActionDrawerForm
        open={registerPartnerDrawerOpen}
        onClose={() => setRegisterPartnerDrawerOpen(false)}
        title="Register Partner"
        description="Bind a same-tenant Developer Application with explicit institution pilot consent and reporting boundaries."
        submitLabel="Register Partner Connection"
        isSubmitting={isRegisteringConnection}
        onSubmit={handleRegisterConnection}
      >
        {institutions.length > 0 ? (
          <Select
            label="Institution Workspace"
            value={connInstitutionId}
            onChange={(e) => setConnInstitutionId(e.target.value)}
            options={institutions.map((inst) => ({
              value: inst.id,
              label: `${inst.name} (${inst.roles.join(', ')})`,
            }))}
          />
        ) : (
          <Input
            label="Institution ID"
            name="connInstitutionId"
            placeholder="inst_..."
            value={connInstitutionId}
            onChange={(e) => setConnInstitutionId(e.target.value)}
          />
        )}

        <Select
          label="Partner Kind"
          value={connPartnerKind}
          onChange={(e) =>
            setConnPartnerKind(e.target.value as PartnerKindClient)
          }
          options={ALL_PARTNER_KINDS_CLIENT.map((kind) => ({
            value: kind,
            label: PARTNER_KIND_LABELS[kind],
          }))}
        />

        <Input
          label="Partner Display Name"
          name="connPartnerName"
          placeholder="e.g., DD-oodle Campus Bridge"
          maxLength={120}
          value={connPartnerName}
          onChange={(e) => setConnPartnerName(e.target.value)}
        />

        <Input
          label="External Partner Tenant ID"
          name="connExternalTenantId"
          placeholder="ddoodle-tenant-alpha"
          value={connExternalTenantId}
          onChange={(e) => setConnExternalTenantId(e.target.value)}
        />

        <Input
          label="Bound Developer App ID (same tenant)"
          name="connDeveloperAppId"
          placeholder="devapp_..."
          value={connDeveloperAppId}
          onChange={(e) => setConnDeveloperAppId(e.target.value)}
        />

        <Input
          label="Webhook Endpoint ID (optional)"
          name="connWebhookEndpointId"
          placeholder="whk_..."
          value={connWebhookEndpointId}
          onChange={(e) => setConnWebhookEndpointId(e.target.value)}
        />

        <div className="space-y-2">
          <p className="text-xs font-medium text-[var(--color-text)]">
            Consumable Study Buddy Modules ({connEnabledModules.length} enabled)
          </p>
          <div className="flex flex-wrap gap-2">
            {ALL_INTEGRATION_MODULES_CLIENT.map((mod) => {
              const active = connEnabledModules.includes(mod);
              return (
                <button
                  key={mod}
                  type="button"
                  aria-pressed={active}
                  onClick={() => toggleModuleSelection(mod)}
                  className={cn(
                    'inline-flex min-h-9 items-center rounded-[var(--radius-md)] border px-2.5 py-1 font-mono text-xs font-medium transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--color-focus)]',
                    active
                      ? 'border-[var(--color-brand-primary)] bg-[var(--color-brand-primary-subtle)] text-[var(--color-brand-primary-ink)]'
                      : 'border-[var(--color-border)] bg-[var(--color-surface-raised)] text-[var(--color-text-muted)] hover:text-[var(--color-text)]',
                  )}
                >
                  {mod}
                </button>
              );
            })}
          </div>
        </div>

        <div className="space-y-2">
          <p className="text-xs font-medium text-[var(--color-text)]">
            Authorized Teacher Reporting Scopes ({connReportingScopes.length}{' '}
            selected)
          </p>
          <div className="flex flex-wrap gap-2">
            {ALL_TEACHER_REPORTING_SCOPES_CLIENT.map((scope) => {
              const active = connReportingScopes.includes(scope);
              return (
                <button
                  key={scope}
                  type="button"
                  aria-pressed={active}
                  onClick={() => toggleReportingScopeSelection(scope)}
                  className={cn(
                    'inline-flex min-h-9 items-center rounded-[var(--radius-md)] border px-2.5 py-1 font-mono text-xs font-medium transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--color-focus)]',
                    active
                      ? 'border-[var(--color-brand-primary)] bg-[var(--color-brand-primary-subtle)] text-[var(--color-brand-primary-ink)]'
                      : 'border-[var(--color-border)] bg-[var(--color-surface-raised)] text-[var(--color-text-muted)] hover:text-[var(--color-text)]',
                  )}
                >
                  {scope}
                </button>
              );
            })}
          </div>
        </div>

        <div className="space-y-2 rounded-lg border border-[var(--color-border)] bg-[var(--color-surface-raised)] p-3.5">
          <Checkbox
            label="Pilot mode (recommended for DD-oodle rollout)"
            checked={connPilotMode}
            onChange={(e) => setConnPilotMode(e.target.checked)}
          />
          <Checkbox
            label="Institution pilot consent accepted (required by policy)"
            hint="Confirms institution_admin authorization for selective partner sync; learner private plans remain excluded."
            checked={connPilotConsentAccepted}
            onChange={(e) => setConnPilotConsentAccepted(e.target.checked)}
          />
          <Input
            label="Pilot Consent Policy Version"
            name="connPolicyVersion"
            placeholder="v1.0-pilot"
            value={connPolicyVersion}
            onChange={(e) => setConnPolicyVersion(e.target.value)}
          />
        </div>
      </ActionDrawerForm>

      {/* Drawer: Link Partner SSO */}
      <Drawer
        open={ssoDrawerOpen}
        onClose={() => setSsoDrawerOpen(false)}
        side="right"
        bottomSheetOnMobile
        title="Link Partner SSO"
        description="Initiate a single-use state/nonce challenge and complete explicit learner consent linking."
      >
        <div className="space-y-6">
          <form
            onSubmit={(e) => {
              e.preventDefault();
              void submitInitiateSso();
            }}
            className="space-y-3 rounded-lg border border-[var(--color-border)] bg-[var(--color-surface-raised)] p-4"
            noValidate
          >
            <h3 className="text-sm font-semibold text-[var(--color-text)]">
              1. Initiate Partner SSO Handshake
            </h3>
            <Input
              label="Integration Connection ID"
              name="ssoInitConnectionId"
              placeholder="intconn_..."
              value={ssoInitConnectionId}
              onChange={(e) => setSsoInitConnectionId(e.target.value)}
            />
            <Input
              label="Partner External User ID"
              name="ssoExternalUserId"
              placeholder="ddoodle-student-42"
              value={ssoExternalUserId}
              onChange={(e) => setSsoExternalUserId(e.target.value)}
            />
            <Input
              label="Registered OAuth Redirect URI"
              name="ssoRedirectUri"
              placeholder="https://ddoodle.example.edu/sso/callback"
              value={ssoRedirectUri}
              onChange={(e) => setSsoRedirectUri(e.target.value)}
            />
            <Button
              type="submit"
              variant="secondary"
              isLoading={isInitiatingSso}
              loadingLabel="Initiating..."
            >
              <Lock className="h-4 w-4 shrink-0" aria-hidden="true" />
              <span>Initiate SSO Handshake</span>
            </Button>
          </form>

          <form
            onSubmit={(e) => {
              e.preventDefault();
              void submitCompleteSso();
            }}
            className="space-y-3 rounded-lg border border-[var(--color-border)] bg-[var(--color-surface-raised)] p-4"
            noValidate
          >
            <h3 className="text-sm font-semibold text-[var(--color-text)]">
              2. Confirm Explicit Consent &amp; Complete Link
            </h3>
            <Input
              label="Integration Connection ID"
              name="ssoCompleteConnectionId"
              placeholder="intconn_..."
              value={ssoCompleteConnectionId}
              onChange={(e) => setSsoCompleteConnectionId(e.target.value)}
            />
            <Select
              label="Link Method"
              value={ssoLinkMethod}
              onChange={(e) =>
                setSsoLinkMethod(e.target.value as PartnerLinkMethodClient)
              }
              options={[
                { value: 'sso_oauth', label: 'OAuth 2.0 SSO Bridge' },
                { value: 'lti_oidc_bridge', label: 'LTI / OIDC Bridge' },
                {
                  value: 'signed_partner_assertion',
                  label: 'Signed Partner Assertion',
                },
              ]}
            />
            <div className="grid gap-3 sm:grid-cols-2">
              <Input
                label="One-Time State"
                name="ssoStateInput"
                placeholder="Single-use state"
                value={ssoStateInput}
                onChange={(e) => setSsoStateInput(e.target.value)}
              />
              <Input
                label="One-Time Nonce"
                name="ssoNonceInput"
                placeholder="Single-use nonce"
                value={ssoNonceInput}
                onChange={(e) => setSsoNonceInput(e.target.value)}
              />
            </div>
            <Input
              label="Learner Consent Policy Version"
              name="ssoLearnerPolicyVersion"
              value={ssoLearnerPolicyVersion}
              onChange={(e) => setSsoLearnerPolicyVersion(e.target.value)}
            />
            <Checkbox
              label="I explicitly consent to link my partner identity to my universal Study Buddy account"
              hint="You can disconnect this link anytime without losing your universal Study Buddy account or personal data."
              checked={ssoLearnerConsentAccepted}
              onChange={(e) => setSsoLearnerConsentAccepted(e.target.checked)}
            />
            <Button
              type="submit"
              variant="primary"
              isLoading={isCompletingSso}
              loadingLabel="Linking..."
            >
              <Link2 className="h-4 w-4 shrink-0" aria-hidden="true" />
              <span>Complete Partner Account Link</span>
            </Button>
          </form>
        </div>
      </Drawer>

      {/* Drawer: Manage Pilot Consent & Boundaries */}
      <Drawer
        open={pilotConsentDrawerOpen}
        onClose={() => setPilotConsentDrawerOpen(false)}
        side="right"
        bottomSheetOnMobile
        title="Manage Pilot Consent"
        description="Inspect pilot consent versions, allowed teacher reporting scopes, and cascading revocation controls."
      >
        <div className="space-y-4 text-xs">
          {selectedConnection ? (
            <div className="space-y-2 rounded-lg border border-[var(--color-border)] bg-[var(--color-surface-raised)] p-4">
              <p className="text-sm font-semibold text-[var(--color-text)]">
                {selectedConnection.partnerDisplayName}
              </p>
              <p className="font-mono text-[var(--color-text-muted)]">
                Policy: {selectedConnection.pilotConsentPolicyVersion} ·
                Accepted by {selectedConnection.pilotConsentAcceptedByUserId} at{' '}
                {formatUtcTimestamp(selectedConnection.pilotConsentAcceptedAt)}
              </p>
              <p className="text-[var(--color-text-muted)]">
                Reporting Scopes:{' '}
                {selectedConnection.allowedReportingScopes.join(', ')}
              </p>
              {selectedConnection.status === 'active' ? (
                <div className="pt-2">
                  <Button
                    type="button"
                    size="sm"
                    variant="danger"
                    onClick={() => {
                      setPilotConsentDrawerOpen(false);
                      setRevokeConfirmConnection(selectedConnection);
                    }}
                  >
                    <Ban className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                    <span>Disconnect &amp; Revoke All Tokens</span>
                  </Button>
                </div>
              ) : null}
            </div>
          ) : (
            <StateSurface
              compact
              variant="empty"
              title="No active connection selected"
              description="Register a partner connection first to configure pilot consent policies."
              actionLabel="Register Partner"
              onAction={() => {
                setPilotConsentDrawerOpen(false);
                setRegisterPartnerDrawerOpen(true);
              }}
            />
          )}

          <div className="rounded-lg border border-[var(--color-border)] bg-[var(--color-surface)] p-4">
            <p className="font-semibold text-[var(--color-text)]">
              Zero Personal-Plan Leakage Guarantee
            </p>
            <p className="mt-1 leading-5 text-[var(--color-text-muted)]">
              Private personal goals, study plans (<code className="font-mono">PersonalPlanInstance.items</code>),
              notes, and bookmarks are excluded unless a learner grants explicit
              consent in Institutions &amp; Consents.
            </p>
            <div className="mt-3 flex flex-wrap gap-2">
              <Link
                href="/app/institutions"
                className="inline-flex min-h-9 items-center gap-1 rounded-[var(--radius-md)] border border-[var(--color-border)] bg-[var(--color-surface-raised)] px-3 py-1.5 font-medium text-[var(--color-text)] hover:bg-[var(--color-brand-primary-subtle)]"
              >
                <span>Open Learner Share Consents</span>
                <ArrowUpRight className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
              </Link>
            </div>
          </div>
        </div>
      </Drawer>

      {/* Drawer: New Selective Dispatch */}
      <ActionDrawerForm
        open={dispatchDrawerOpen}
        onClose={() => setDispatchDrawerOpen(false)}
        title="New Selective Dispatch"
        description="Target specific cohorts or enrolled learner IDs without mutating learner personal schedules."
        submitLabel="Dispatch Selectively"
        isSubmitting={isDispatching}
        submitDisabled={!selectedConnection}
        onSubmit={submitDispatch}
      >
        <Select
          label="Dispatch Kind"
          value={dispatchKind}
          onChange={(e) =>
            setDispatchKind(e.target.value as 'assignment' | 'assessment')
          }
          options={[
            { value: 'assignment', label: 'Academic Assignment' },
            {
              value: 'assessment',
              label: 'Published Assessment Snapshot',
            },
          ]}
        />

        {dispatchKind === 'assignment' ? (
          <Input
            label="Source Assignment ID"
            name="dispatchAssignmentId"
            placeholder="asg_..."
            value={dispatchAssignmentId}
            onChange={(e) => setDispatchAssignmentId(e.target.value)}
          />
        ) : (
          <Input
            label="Source Test ID"
            name="dispatchTestId"
            placeholder="tst_..."
            value={dispatchTestId}
            onChange={(e) => setDispatchTestId(e.target.value)}
          />
        )}

        {dispatchKind === 'assessment' ? (
          <Input
            label="Published Snapshot ID"
            name="dispatchSnapshotId"
            placeholder="snap_..."
            value={dispatchSnapshotId}
            onChange={(e) => setDispatchSnapshotId(e.target.value)}
          />
        ) : (
          <Input
            label="Partner Course Reference (optional)"
            name="dispatchExternalCourseRef"
            placeholder="ddoodle-phy-101"
            value={dispatchExternalCourseRef}
            onChange={(e) => setDispatchExternalCourseRef(e.target.value)}
          />
        )}

        <Input
          label="Target Cohort IDs (comma-separated)"
          name="dispatchCohortIdsCsv"
          placeholder="coh_alpha_1, coh_alpha_2"
          value={dispatchCohortIdsCsv}
          onChange={(e) => setDispatchCohortIdsCsv(e.target.value)}
        />
        <Input
          label="Target Learner User IDs (comma-separated)"
          name="dispatchLearnerIdsCsv"
          placeholder="learner_1, learner_2"
          value={dispatchLearnerIdsCsv}
          onChange={(e) => setDispatchLearnerIdsCsv(e.target.value)}
        />
        <Textarea
          label="Dispatch Notes (optional)"
          name="dispatchNotes"
          rows={2}
          placeholder="Instructions for partner delivery context..."
          value={dispatchNotes}
          onChange={(e) => setDispatchNotes(e.target.value)}
        />
      </ActionDrawerForm>

      <Modal
        open={revokeConfirmConnection !== null}
        onClose={() => setRevokeConfirmConnection(null)}
        title="Disconnect & Revoke All Partner Tokens?"
        description="Revoking this institutional integration immediately invalidates every active partner account link and every subject-scoped developer token bound to this integration. It never deletes learners' universal Study Buddy accounts, personal study plans, notes, or history."
      >
        <div className="space-y-4">
          {revokeConfirmConnection ? (
            <p className="font-mono text-xs text-[var(--color-text)]">
              Connection: {revokeConfirmConnection.partnerDisplayName} (
              {revokeConfirmConnection.id})
            </p>
          ) : null}
          <Input
            label="Revocation Reason"
            name="revokeConnectionReason"
            value={revokeConnectionReason}
            onChange={(e) => setRevokeConnectionReason(e.target.value)}
          />
          <div className="flex justify-end gap-2">
            <Button
              variant="secondary"
              onClick={() => setRevokeConfirmConnection(null)}
            >
              Cancel
            </Button>
            <Button
              variant="danger"
              isLoading={isRevokingConnection}
              loadingLabel="Revoking..."
              onClick={() => void handleConfirmRevokeConnection()}
            >
              <ShieldAlert className="h-4 w-4 shrink-0" aria-hidden="true" />
              <span>Confirm Disconnect &amp; Revoke</span>
            </Button>
          </div>
        </div>
      </Modal>

      <Modal
        open={revokeConfirmLink !== null}
        onClose={() => setRevokeConfirmLink(null)}
        title="Disconnect Partner Account Link?"
        description="Disconnecting revokes partner SSO access and invalidates subject-scoped tokens immediately while preserving your universal Study Buddy account, personal study plans, notes, and history."
      >
        <div className="space-y-4">
          {revokeConfirmLink ? (
            <p className="font-mono text-xs text-[var(--color-text)]">
              Link ID: {revokeConfirmLink.id} · Partner User:{' '}
              {revokeConfirmLink.partnerExternalUserId}
            </p>
          ) : null}
          <div className="flex justify-end gap-2">
            <Button
              variant="secondary"
              onClick={() => setRevokeConfirmLink(null)}
            >
              Cancel
            </Button>
            <Button
              variant="danger"
              isLoading={isRevokingLink}
              loadingLabel="Disconnecting..."
              onClick={() => void handleConfirmRevokeLink()}
            >
              <span>Confirm Disconnect</span>
            </Button>
          </div>
        </div>
      </Modal>
    </div>
  );
}
