'use client';

import { useEffect, useState, type FormEvent } from 'react';
import {
  Activity,
  AlertTriangle,
  Ban,
  CheckCircle2,
  Clock,
  Code2,
  Copy,
  FlaskConical,
  KeyRound,
  Lock,
  Plus,
  RefreshCw,
  RotateCw,
  Send,
  ShieldAlert,
  ShieldCheck,
  Terminal,
  Trash2,
  Webhook,
  X,
} from 'lucide-react';
import { StateSurface } from '@/components/feedback/StateSurface';
import { WorkspaceIcon } from '@/components/layout/WorkspaceIcons';
import { SkeletonCard, SkeletonList } from '@/components/loading/Skeletons';
import {
  Button,
  Drawer,
  Input,
  MasteryBar,
  MetricStatTile,
  Modal,
  Select,
  Tabs,
  useToast,
  type TabItem,
} from '@/components/ui';
import {
  ActionDrawerForm,
  WorkspacePageHeader,
} from '@/components/workspace/WorkspaceChrome';
import {
  ALL_DEVELOPER_SCOPES_CLIENT,
  ALL_WEBHOOK_EVENTS_CLIENT,
  type DeveloperAppClient,
  type DeveloperCredentialClient,
  type DeveloperEnvironmentClient,
  type DeveloperPlanTierClient,
  type DeveloperScopeClient,
  type DeveloperUsageMeterClient,
  type DeveloperWebhookEndpointClient,
  type WebhookDeliveryClient,
  type WebhookEventNameClient,
} from '@/components/workspace/developerClientTypes';
import { cn } from '@/lib/cn';

const CSRF_HEADER_NAME = 'x-studybuddy-csrf';
const CSRF_HEADER_VALUE = '1';

export interface DeveloperPortalViewProps {
  readonly userId: string;
  readonly initialApps: readonly DeveloperAppClient[];
  readonly initialCredentialsByApp: Readonly<
    Record<string, readonly DeveloperCredentialClient[]>
  >;
  readonly initialWebhooksByApp: Readonly<
    Record<string, readonly DeveloperWebhookEndpointClient[]>
  >;
  readonly initialDeliveriesByApp: Readonly<
    Record<string, readonly WebhookDeliveryClient[]>
  >;
  readonly initialUsageByApp: Readonly<
    Record<string, DeveloperUsageMeterClient>
  >;
  readonly persistenceConfigured?: boolean;
  readonly initialError?: string | null;
  readonly initialActiveTab?: 'apps' | 'webhooks' | 'usage';
  readonly initialOneTimeSecretBanner?: OneTimeSecretBannerState | null;
  readonly initialActionError?: {
    readonly title: string;
    readonly message: string;
  } | null;
}

interface OneTimeSecretBannerState {
  readonly title: string;
  readonly idLabel: string;
  readonly idValue: string;
  readonly secretLabel: string;
  readonly secretValue: string;
}

interface ActionErrorState {
  readonly title: string;
  readonly message: string;
  readonly onRetry?: (() => void) | null;
}

interface ApiErrorPayload {
  readonly error?: {
    readonly code?: string;
    readonly message?: string;
  };
}

const PLAN_TIER_LABELS: Record<DeveloperPlanTierClient, string> = {
  developer_free: 'Developer Free (60 req/min · 10k/mo)',
  developer_pro: 'Developer Pro (300 req/min · 250k/mo)',
  institution: 'Institution (600 req/min · 1M/mo)',
  enterprise: 'Enterprise (1,200 req/min · 5M/mo)',
  pay_as_you_go: 'Pay-As-You-Go (300 req/min · 500k/mo)',
};

const USAGE_UNIT_LABELS: Record<
  keyof DeveloperUsageMeterClient['counts'],
  string
> = {
  api_requests: 'API Requests (/api/v1/*)',
  completed_attempts: 'Completed Test Attempts',
  ai_evaluated_answers: 'AI-Evaluated Answers',
  webhook_deliveries: 'Signed Webhook Deliveries',
  active_learners: 'Active Learners',
};

const EN_US_NUMBER = new Intl.NumberFormat('en-US');

function formatCount(value: number): string {
  return EN_US_NUMBER.format(Number.isFinite(value) ? value : 0);
}

function formatTimestamp(iso: string | null): string {
  if (!iso) return 'Never';
  const parsed = Date.parse(iso);
  if (Number.isNaN(parsed)) return iso;
  return `${new Date(parsed).toISOString().slice(0, 16).replace('T', ' ')} UTC`;
}

export function DeveloperPortalView({
  userId,
  initialApps,
  initialCredentialsByApp,
  initialWebhooksByApp,
  initialDeliveriesByApp,
  initialUsageByApp,
  persistenceConfigured = true,
  initialError = null,
  initialActiveTab = 'apps',
  initialOneTimeSecretBanner = null,
  initialActionError = null,
}: DeveloperPortalViewProps) {
  const { pushToast } = useToast();

  const [apps, setApps] = useState<readonly DeveloperAppClient[]>(initialApps);
  const [selectedAppId, setSelectedAppId] = useState<string>(
    initialApps[0]?.id ?? '',
  );
  const [credentialsByApp, setCredentialsByApp] = useState<
    Record<string, readonly DeveloperCredentialClient[]>
  >({ ...initialCredentialsByApp });
  const [webhooksByApp, setWebhooksByApp] = useState<
    Record<string, readonly DeveloperWebhookEndpointClient[]>
  >({ ...initialWebhooksByApp });
  const [deliveriesByApp, setDeliveriesByApp] = useState<
    Record<string, readonly WebhookDeliveryClient[]>
  >({ ...initialDeliveriesByApp });
  const [usageByApp, setUsageByApp] = useState<
    Record<string, DeveloperUsageMeterClient>
  >({ ...initialUsageByApp });

  const [activeTab, setActiveTab] = useState<string>(initialActiveTab);
  const [registerAppDrawerOpen, setRegisterAppDrawerOpen] = useState(false);
  const [addWebhookDrawerOpen, setAddWebhookDrawerOpen] = useState(false);
  const [oauthGuideDrawerOpen, setOauthGuideDrawerOpen] = useState(false);
  const [isRefreshing, setIsRefreshing] = useState(false);
  const [loadError, setLoadError] = useState<string | null>(initialError);
  const [actionError, setActionError] = useState<ActionErrorState | null>(
    initialActionError
      ? {
          title: initialActionError.title,
          message: initialActionError.message,
          onRetry: null,
        }
      : null,
  );
  const [isOffline, setIsOffline] = useState(false);

  // Filters for apps, credentials, and webhook deliveries
  const [appSearchQuery, setAppSearchQuery] = useState('');
  const [appEnvFilter, setAppEnvFilter] = useState<
    'all' | DeveloperEnvironmentClient
  >('all');
  const [credentialStatusFilter, setCredentialStatusFilter] = useState<
    'all' | DeveloperCredentialClient['status']
  >('all');
  const [deliveryStatusFilter, setDeliveryStatusFilter] = useState<
    'all' | WebhookDeliveryClient['status']
  >('all');
  const [deliverySearchQuery, setDeliverySearchQuery] = useState('');

  // App registration form state
  const [appName, setAppName] = useState('');
  const [appDescription, setAppDescription] = useState('');
  const [appEnvironment, setAppEnvironment] =
    useState<DeveloperEnvironmentClient>('sandbox');
  const [appTier, setAppTier] =
    useState<DeveloperPlanTierClient>('developer_free');
  const [appRedirectUri, setAppRedirectUri] = useState(
    'http://localhost:3000/oauth/callback',
  );
  const [selectedScopes, setSelectedScopes] = useState<DeveloperScopeClient[]>([
    'syllabuses:read',
    'study-plans:read',
    'tests:read',
    'results:read',
    'analytics:read',
    'webhooks:manage',
  ]);
  const [isRegisteringApp, setIsRegisteringApp] = useState(false);

  // One-time secret banner state
  const [oneTimeSecretBanner, setOneTimeSecretBanner] =
    useState<OneTimeSecretBannerState | null>(initialOneTimeSecretBanner);

  // Credential mutation states
  const [isIssuingCredential, setIsIssuingCredential] = useState(false);
  const [rotatingCredentialId, setRotatingCredentialId] = useState<
    string | null
  >(null);
  const [revokeConfirmCredential, setRevokeConfirmCredential] =
    useState<DeveloperCredentialClient | null>(null);
  const [isRevokingCredential, setIsRevokingCredential] = useState(false);

  // Webhook form state
  const [webhookUrl, setWebhookUrl] = useState(
    'https://hooks.example.com/studybuddy/events',
  );
  const [selectedWebhookEvents, setSelectedWebhookEvents] = useState<
    WebhookEventNameClient[]
  >(['test_attempt.submitted', 'test_result.published']);
  const [isRegisteringWebhook, setIsRegisteringWebhook] = useState(false);
  const [testingEndpointId, setTestingEndpointId] = useState<string | null>(
    null,
  );
  const [testEventName, setTestEventName] = useState<WebhookEventNameClient>(
    'test_attempt.submitted',
  );

  // Sandbox explorer state
  const [sandboxBearerToken, setSandboxBearerToken] = useState('');
  const [sandboxEndpoint, setSandboxEndpoint] = useState<string>(
    '/api/v1/openapi',
  );
  const [sandboxIdempotencyKey, setSandboxIdempotencyKey] = useState('');
  const [isRunningSandboxCall, setIsRunningSandboxCall] = useState(false);
  const [sandboxResponseText, setSandboxResponseText] = useState<string | null>(
    null,
  );
  const [sandboxStatusLine, setSandboxStatusLine] = useState<string | null>(
    null,
  );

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

  const selectedApp =
    apps.find((candidate) => candidate.id === selectedAppId) ?? apps[0] ?? null;

  async function handleRefreshPortal() {
    if (isRefreshing) return;
    if (typeof window !== 'undefined' && !window.navigator.onLine) {
      setIsOffline(true);
      pushToast({
        variant: 'warning',
        title: 'Offline mode',
        description: 'Reconnect to refresh Developer Portal state.',
      });
      return;
    }

    setIsRefreshing(true);
    setLoadError(null);
    try {
      const response = await fetch('/api/workspace/developers/apps', {
        method: 'GET',
        headers: { Accept: 'application/json' },
        cache: 'no-store',
      });
      const payload = (await response.json().catch(() => ({}))) as {
        apps?: DeveloperAppClient[];
        credentialsByApp?: Record<string, DeveloperCredentialClient[]>;
        webhooksByApp?: Record<string, DeveloperWebhookEndpointClient[]>;
        deliveriesByApp?: Record<string, WebhookDeliveryClient[]>;
        usageByApp?: Record<string, DeveloperUsageMeterClient>;
      } & ApiErrorPayload;

      if (!response.ok || !payload.apps) {
        throw new Error(
          payload.error?.message ?? 'Unable to load developer applications.',
        );
      }

      setApps(payload.apps);
      if (
        payload.apps.length > 0 &&
        !payload.apps.some((a) => a.id === selectedAppId)
      ) {
        setSelectedAppId(payload.apps[0]!.id);
      }
      setCredentialsByApp(payload.credentialsByApp ?? {});
      setWebhooksByApp(payload.webhooksByApp ?? {});
      setDeliveriesByApp(payload.deliveriesByApp ?? {});
      setUsageByApp(payload.usageByApp ?? {});
      setIsOffline(false);
    } catch (error) {
      const msg =
        error instanceof Error
          ? error.message
          : 'Unable to refresh Developer Portal.';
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

  function toggleScopeSelection(scope: DeveloperScopeClient) {
    setSelectedScopes((current) =>
      current.includes(scope)
        ? current.filter((item) => item !== scope)
        : [...current, scope],
    );
  }

  function toggleWebhookEventSelection(eventName: WebhookEventNameClient) {
    setSelectedWebhookEvents((current) =>
      current.includes(eventName)
        ? current.filter((item) => item !== eventName)
        : [...current, eventName],
    );
  }

  async function submitRegisterApp() {
    if (isRegisteringApp) return;

    const trimmedName = appName.trim();
    if (trimmedName.length < 2) {
      const msg = 'Enter an application name (2 to 120 characters).';
      setActionError({
        title: 'Application name required',
        message: msg,
        onRetry: null,
      });
      pushToast({
        variant: 'warning',
        title: 'Application name required',
        description: msg,
      });
      return;
    }
    if (selectedScopes.length === 0) {
      const msg = 'Choose at least one restricted non-admin OAuth/API scope.';
      setActionError({
        title: 'Select at least one scope',
        message: msg,
        onRetry: null,
      });
      pushToast({
        variant: 'warning',
        title: 'Select at least one scope',
        description: msg,
      });
      return;
    }

    setIsRegisteringApp(true);
    setActionError(null);
    try {
      const redirectUris = appRedirectUri.trim()
        ? [appRedirectUri.trim()]
        : [];
      const response = await fetch('/api/workspace/developers/apps', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          [CSRF_HEADER_NAME]: CSRF_HEADER_VALUE,
        },
        body: JSON.stringify({
          action: 'register_app',
          name: trimmedName,
          description: appDescription.trim(),
          environment: appEnvironment,
          tier: appTier,
          redirectUris,
          allowedScopes: selectedScopes,
        }),
      });

      const payload = (await response.json().catch(() => ({}))) as {
        app?: DeveloperAppClient;
      } & ApiErrorPayload;

      if (!response.ok || !payload.app) {
        throw new Error(
          payload.error?.message ?? 'Could not register developer application.',
        );
      }

      const created = payload.app;
      setApps((current) => [...current, created]);
      setSelectedAppId(created.id);
      setAppName('');
      setAppDescription('');
      setRegisterAppDrawerOpen(false);
      pushToast({
        variant: 'success',
        title: 'Developer application registered',
        description: `${created.name} (${created.environment}) is ready to issue scoped credentials.`,
      });
      await handleRefreshPortal();
    } catch (error) {
      const message =
        error instanceof Error
          ? error.message
          : 'Could not register developer application.';
      setActionError({
        title: 'Application registration failed',
        message,
        onRetry: () => void submitRegisterApp(),
      });
      pushToast({
        variant: 'danger',
        title: 'Registration failed',
        description: message,
      });
    } finally {
      setIsRegisteringApp(false);
    }
  }

  function handleRegisterApp(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    void submitRegisterApp();
  }

  async function handleIssueCredential() {
    if (!selectedApp || isIssuingCredential) return;
    setIsIssuingCredential(true);
    setActionError(null);
    try {
      const response = await fetch('/api/workspace/developers/apps', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          [CSRF_HEADER_NAME]: CSRF_HEADER_VALUE,
        },
        body: JSON.stringify({
          action: 'issue_credential',
          appId: selectedApp.id,
          scopes: selectedApp.allowedScopes,
        }),
      });

      const payload = (await response.json().catch(() => ({}))) as {
        credential?: DeveloperCredentialClient;
        clientSecretOnce?: string;
      } & ApiErrorPayload;

      if (!response.ok || !payload.credential || !payload.clientSecretOnce) {
        throw new Error(
          payload.error?.message ?? 'Could not issue developer credential.',
        );
      }

      const createdCred = payload.credential;
      setCredentialsByApp((current) => ({
        ...current,
        [selectedApp.id]: [...(current[selectedApp.id] ?? []), createdCred],
      }));
      setOneTimeSecretBanner({
        title: 'One-Time Client Secret Issued (Save Now — Never Shown Again)',
        idLabel: 'Client ID (credentialId)',
        idValue: createdCred.id,
        secretLabel: 'Plaintext Client Secret',
        secretValue: payload.clientSecretOnce,
      });
      pushToast({
        variant: 'success',
        title: 'Client credential issued',
        description:
          'Copy your one-time plaintext client secret now. Only the SHA-256 hash is stored at rest.',
      });
    } catch (error) {
      const message =
        error instanceof Error
          ? error.message
          : 'Unable to issue developer credential.';
      setActionError({
        title: 'Credential issuance failed',
        message,
        onRetry: () => void handleIssueCredential(),
      });
      pushToast({
        variant: 'danger',
        title: 'Credential issuance failed',
        description: message,
      });
    } finally {
      setIsIssuingCredential(false);
    }
  }

  async function handleRotateCredential(credentialId: string) {
    if (!selectedApp || rotatingCredentialId) return;
    setRotatingCredentialId(credentialId);
    setActionError(null);
    try {
      const response = await fetch('/api/workspace/developers/apps', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          [CSRF_HEADER_NAME]: CSRF_HEADER_VALUE,
        },
        body: JSON.stringify({
          action: 'rotate_credential',
          credentialId,
        }),
      });

      const payload = (await response.json().catch(() => ({}))) as {
        credential?: DeveloperCredentialClient;
        clientSecretOnce?: string;
      } & ApiErrorPayload;

      if (!response.ok || !payload.credential || !payload.clientSecretOnce) {
        throw new Error(
          payload.error?.message ?? 'Could not rotate credential.',
        );
      }

      setOneTimeSecretBanner({
        title: 'Rotated Client Secret Issued (Save Now — Never Shown Again)',
        idLabel: 'New Client ID (credentialId)',
        idValue: payload.credential.id,
        secretLabel: 'New Plaintext Client Secret',
        secretValue: payload.clientSecretOnce,
      });
      pushToast({
        variant: 'success',
        title: 'Credential rotated',
        description:
          'Previous credential marked rotated and replacement one-time secret generated.',
      });
      await handleRefreshPortal();
    } catch (error) {
      const message =
        error instanceof Error
          ? error.message
          : 'Unable to rotate credential.';
      setActionError({
        title: 'Credential rotation failed',
        message,
        onRetry: () => void handleRotateCredential(credentialId),
      });
      pushToast({
        variant: 'danger',
        title: 'Rotation failed',
        description: message,
      });
    } finally {
      setRotatingCredentialId(null);
    }
  }

  async function handleConfirmRevokeCredential() {
    if (!revokeConfirmCredential || isRevokingCredential) return;
    const targetCred = revokeConfirmCredential;
    setIsRevokingCredential(true);
    setActionError(null);
    try {
      const response = await fetch('/api/workspace/developers/apps', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          [CSRF_HEADER_NAME]: CSRF_HEADER_VALUE,
        },
        body: JSON.stringify({
          action: 'revoke_credential',
          credentialId: targetCred.id,
        }),
      });

      const payload = (await response.json().catch(() => ({}))) as {
        credential?: DeveloperCredentialClient;
      } & ApiErrorPayload;

      if (!response.ok || !payload.credential) {
        throw new Error(
          payload.error?.message ?? 'Could not revoke credential.',
        );
      }

      setRevokeConfirmCredential(null);
      pushToast({
        variant: 'success',
        title: 'Credential revoked',
        description: 'This credential can no longer mint OAuth access tokens.',
      });
      await handleRefreshPortal();
    } catch (error) {
      const message =
        error instanceof Error
          ? error.message
          : 'Unable to revoke credential.';
      setRevokeConfirmCredential(null);
      setActionError({
        title: 'Credential revocation failed',
        message,
        onRetry: () => setRevokeConfirmCredential(targetCred),
      });
      pushToast({
        variant: 'danger',
        title: 'Revocation failed',
        description: message,
      });
    } finally {
      setIsRevokingCredential(false);
    }
  }

  async function submitRegisterWebhook() {
    if (!selectedApp || isRegisteringWebhook) return;
    if (selectedWebhookEvents.length === 0) {
      const msg = 'Choose which versioned events should trigger deliveries.';
      setActionError({
        title: 'Select at least one webhook event',
        message: msg,
        onRetry: null,
      });
      pushToast({
        variant: 'warning',
        title: 'Select at least one webhook event',
        description: msg,
      });
      return;
    }

    setIsRegisteringWebhook(true);
    setActionError(null);
    try {
      const response = await fetch('/api/workspace/developers/apps', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          [CSRF_HEADER_NAME]: CSRF_HEADER_VALUE,
        },
        body: JSON.stringify({
          action: 'register_webhook',
          appId: selectedApp.id,
          url: webhookUrl.trim(),
          subscribedEvents: selectedWebhookEvents,
        }),
      });

      const payload = (await response.json().catch(() => ({}))) as {
        endpoint?: DeveloperWebhookEndpointClient;
        signingSecretOnce?: string;
      } & ApiErrorPayload;

      if (!response.ok || !payload.endpoint || !payload.signingSecretOnce) {
        throw new Error(
          payload.error?.message ?? 'Could not register webhook endpoint.',
        );
      }

      setOneTimeSecretBanner({
        title:
          'One-Time Webhook Signing Secret Issued (Save Now — Never Shown Again)',
        idLabel: 'Webhook Endpoint ID',
        idValue: payload.endpoint.id,
        secretLabel: 'HMAC-SHA256 Signing Secret',
        secretValue: payload.signingSecretOnce,
      });
      setAddWebhookDrawerOpen(false);
      pushToast({
        variant: 'success',
        title: 'Webhook endpoint registered',
        description:
          'Copy your one-time HMAC-SHA256 signing secret now to verify X-StudyBuddy-Signature headers.',
      });
      await handleRefreshPortal();
    } catch (error) {
      const message =
        error instanceof Error
          ? error.message
          : 'Unable to register webhook endpoint.';
      setActionError({
        title: 'Webhook registration failed',
        message,
        onRetry: () => void submitRegisterWebhook(),
      });
      pushToast({
        variant: 'danger',
        title: 'Webhook registration failed',
        description: message,
      });
    } finally {
      setIsRegisteringWebhook(false);
    }
  }

  function handleRegisterWebhook(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    void submitRegisterWebhook();
  }

  async function handleTestWebhook(endpoint: DeveloperWebhookEndpointClient) {
    if (!selectedApp || testingEndpointId) return;
    setTestingEndpointId(endpoint.id);
    setActionError(null);
    try {
      const chosenEvent = endpoint.subscribedEvents.includes(testEventName)
        ? testEventName
        : endpoint.subscribedEvents[0] ?? 'test_attempt.submitted';

      const response = await fetch('/api/workspace/developers/apps', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          [CSRF_HEADER_NAME]: CSRF_HEADER_VALUE,
        },
        body: JSON.stringify({
          action: 'test_webhook',
          appId: selectedApp.id,
          endpointId: endpoint.id,
          eventName: chosenEvent,
          data: {
            sandboxTest: true,
            sampleAttemptId: 'att_sandbox_demo',
          },
        }),
      });

      const payload = (await response.json().catch(() => ({}))) as {
        delivery?: WebhookDeliveryClient;
      } & ApiErrorPayload;

      if (!response.ok || !payload.delivery) {
        throw new Error(
          payload.error?.message ?? 'Could not enqueue test webhook event.',
        );
      }

      pushToast({
        variant: 'success',
        title: 'Signed webhook event enqueued',
        description: `Event ${payload.delivery.eventName} signed with X-StudyBuddy-Signature (${payload.delivery.signatureHeader.slice(0, 26)}...).`,
      });
      await handleRefreshPortal();
    } catch (error) {
      const message =
        error instanceof Error
          ? error.message
          : 'Unable to dispatch sandbox test webhook.';
      setActionError({
        title: 'Signed test event dispatch failed',
        message,
        onRetry: () => void handleTestWebhook(endpoint),
      });
      pushToast({
        variant: 'danger',
        title: 'Test dispatch failed',
        description: message,
      });
    } finally {
      setTestingEndpointId(null);
    }
  }

  async function handleRunSandboxExplorer(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (isRunningSandboxCall) return;
    setIsRunningSandboxCall(true);
    setSandboxResponseText(null);
    setSandboxStatusLine(null);

    try {
      const headers: Record<string, string> = {
        Accept: 'application/json',
      };
      if (sandboxBearerToken.trim()) {
        headers.Authorization = `Bearer ${sandboxBearerToken.trim()}`;
      }
      if (sandboxIdempotencyKey.trim()) {
        headers['Idempotency-Key'] = sandboxIdempotencyKey.trim();
      }

      const response = await fetch(sandboxEndpoint, {
        method: 'GET',
        headers,
        cache: 'no-store',
      });

      const rateRemaining = response.headers.get('x-ratelimit-remaining');
      const rateReset = response.headers.get('x-ratelimit-reset');
      const cacheControl = response.headers.get('cache-control');
      const json = await response.json().catch(() => ({}));

      setSandboxStatusLine(
        `HTTP ${response.status} · Cache-Control: ${cacheControl ?? 'none'}${
          rateRemaining !== null
            ? ` · X-RateLimit-Remaining: ${rateRemaining}`
            : ''
        }${rateReset ? ` · Reset: ${rateReset}` : ''}`,
      );
      setSandboxResponseText(JSON.stringify(json, null, 2));
    } catch (error) {
      const msg =
        error instanceof Error
          ? error.message
          : 'Failed to execute sandbox API request.';
      setSandboxStatusLine('Request error');
      setSandboxResponseText(msg);
      setActionError({
        title: 'Sandbox API call failed',
        message: msg,
        onRetry: null,
      });
    } finally {
      setIsRunningSandboxCall(false);
    }
  }

  async function handleCopyText(label: string, text: string) {
    try {
      if (typeof navigator !== 'undefined' && navigator.clipboard) {
        await navigator.clipboard.writeText(text);
        pushToast({
          variant: 'success',
          title: `${label} copied`,
          description: 'Copied to clipboard.',
        });
      }
    } catch {
      pushToast({
        variant: 'info',
        title: label,
        description: 'Select and copy the displayed value manually.',
      });
    }
  }

  if (!persistenceConfigured) {
    return (
      <div className="mx-auto w-full max-w-6xl space-y-6 px-4 py-8 sm:px-6">
        <StateSurface
          variant="empty"
          badgeLabel="Persistence setup needed"
          title="Developer Platform persistence is not configured in this environment"
          description="Configure Firebase Admin credentials and Firestore to persist developer applications, SHA-256 hashed credentials, OAuth 2.0 tokens, signed webhooks, and usage meters."
          actionLabel="Open OpenAPI 3.1 JSON"
          actionHref="/api/v1/openapi"
          secondaryActionLabel="Back to Learner Overview"
          secondaryActionHref="/app"
        />
      </div>
    );
  }

  const normalizedAppQuery = appSearchQuery.trim().toLowerCase();
  const filteredApps = apps.filter((candidate) => {
    if (appEnvFilter !== 'all' && candidate.environment !== appEnvFilter) {
      return false;
    }
    if (!normalizedAppQuery) return true;
    return (
      candidate.name.toLowerCase().includes(normalizedAppQuery) ||
      candidate.description.toLowerCase().includes(normalizedAppQuery) ||
      candidate.id.toLowerCase().includes(normalizedAppQuery)
    );
  });

  const activeCredentials = selectedApp
    ? credentialsByApp[selectedApp.id] ?? []
    : [];
  const filteredCredentials = activeCredentials.filter((cred) =>
    credentialStatusFilter === 'all'
      ? true
      : cred.status === credentialStatusFilter,
  );
  const activeWebhooks = selectedApp ? webhooksByApp[selectedApp.id] ?? [] : [];
  const activeDeliveries = selectedApp
    ? deliveriesByApp[selectedApp.id] ?? []
    : [];
  const normalizedDeliveryQuery = deliverySearchQuery.trim().toLowerCase();
  const filteredDeliveries = activeDeliveries.filter((del) => {
    if (
      deliveryStatusFilter !== 'all' &&
      del.status !== deliveryStatusFilter
    ) {
      return false;
    }
    if (!normalizedDeliveryQuery) return true;
    return (
      del.eventName.toLowerCase().includes(normalizedDeliveryQuery) ||
      del.eventId.toLowerCase().includes(normalizedDeliveryQuery) ||
      (del.lastError ?? '').toLowerCase().includes(normalizedDeliveryQuery)
    );
  });
  const activeUsage = selectedApp ? usageByApp[selectedApp.id] ?? null : null;

  function renderEnvironmentBadge(env: DeveloperEnvironmentClient) {
    if (env === 'production') {
      return (
        <span className="inline-flex items-center gap-1 rounded-[var(--radius-sm)] border border-[var(--color-brand-primary)] bg-[var(--color-brand-primary-subtle)] px-2 py-0.5 text-xs font-semibold text-[var(--color-brand-primary-ink)]">
          <Lock className="h-3 w-3 shrink-0" aria-hidden="true" />
          <span>Production</span>
        </span>
      );
    }
    return (
      <span className="inline-flex items-center gap-1 rounded-[var(--radius-sm)] border border-[var(--color-border)] bg-[var(--color-surface-raised)] px-2 py-0.5 text-xs font-semibold text-[var(--color-text)]">
        <FlaskConical className="h-3 w-3 shrink-0" aria-hidden="true" />
        <span>Sandbox</span>
      </span>
    );
  }

  function renderCredentialStatusBadge(
    status: DeveloperCredentialClient['status'],
  ) {
    if (status === 'active') {
      return (
        <span className="inline-flex items-center gap-1 rounded-[var(--radius-sm)] bg-[var(--color-brand-primary-subtle)] px-2 py-0.5 text-xs font-semibold text-[var(--color-brand-primary-ink)]">
          <CheckCircle2 className="h-3 w-3 shrink-0" aria-hidden="true" />
          <span>Active</span>
        </span>
      );
    }
    if (status === 'rotated') {
      return (
        <span className="inline-flex items-center gap-1 rounded-[var(--radius-sm)] border border-[var(--color-border)] bg-[var(--color-surface-raised)] px-2 py-0.5 text-xs font-semibold text-[var(--color-text-muted)]">
          <RotateCw className="h-3 w-3 shrink-0" aria-hidden="true" />
          <span>Rotated</span>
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

  function renderDeliveryStatusBadge(del: WebhookDeliveryClient) {
    if (del.status === 'delivered') {
      return (
        <span className="inline-flex items-center gap-1 rounded-[var(--radius-sm)] bg-[var(--color-brand-primary-subtle)] px-2 py-0.5 font-mono text-xs font-semibold text-[var(--color-brand-primary-ink)]">
          <CheckCircle2 className="h-3 w-3 shrink-0" aria-hidden="true" />
          <span>
            Delivered ({del.attemptCount}/{del.maxAttempts} attempts)
          </span>
        </span>
      );
    }
    if (del.status === 'retrying') {
      return (
        <span className="inline-flex items-center gap-1 rounded-[var(--radius-sm)] border border-[var(--color-warning)] bg-[var(--color-surface-raised)] px-2 py-0.5 font-mono text-xs font-semibold text-[var(--color-warning)]">
          <RefreshCw className="h-3 w-3 shrink-0" aria-hidden="true" />
          <span>
            Retrying ({del.attemptCount}/{del.maxAttempts} attempts)
          </span>
        </span>
      );
    }
    if (del.status === 'dead_letter') {
      return (
        <span className="inline-flex items-center gap-1 rounded-[var(--radius-sm)] border border-[var(--color-danger)] bg-[var(--color-surface-raised)] px-2 py-0.5 font-mono text-xs font-semibold text-[var(--color-danger)]">
          <AlertTriangle className="h-3 w-3 shrink-0" aria-hidden="true" />
          <span>
            Dead Letter ({del.attemptCount}/{del.maxAttempts} attempts)
          </span>
        </span>
      );
    }
    return (
      <span className="inline-flex items-center gap-1 rounded-[var(--radius-sm)] border border-[var(--color-border)] bg-[var(--color-surface-raised)] px-2 py-0.5 font-mono text-xs font-semibold text-[var(--color-text)]">
        <Clock className="h-3 w-3 shrink-0" aria-hidden="true" />
        <span>
          Pending ({del.attemptCount}/{del.maxAttempts} attempts)
        </span>
      </span>
    );
  }

  const appsAndCredentialsTab = (
    <div className="space-y-6">
      {apps.length === 0 ? (
        <StateSurface
          variant="empty"
          badgeLabel="No developer apps yet"
          title="Register your first Developer Platform application"
          description="Developer applications issue SHA-256 hashed credentials, exchange OAuth 2.0 PKCE S256 or client_credentials tokens, and subscribe to HMAC-SHA256 signed webhooks."
          actionLabel="Register App"
          onAction={() => setRegisterAppDrawerOpen(true)}
        />
      ) : (
        <>
          <section
            aria-labelledby="registered-apps-directory-heading"
            className="rounded-xl border border-[var(--color-border)] bg-[var(--color-surface)] p-5 shadow-[var(--shadow-sm)]"
          >
            <div className="flex flex-wrap items-end justify-between gap-3">
              <div>
                <h2
                  id="registered-apps-directory-heading"
                  className="text-base font-semibold text-[var(--color-text)]"
                >
                  Registered Applications ({apps.length})
                </h2>
                <p className="mt-0.5 text-xs text-[var(--color-text-muted)]">
                  Select an application to inspect credentials, webhooks, and
                  monthly usage meters.
                </p>
              </div>
              <div className="flex flex-wrap items-end gap-3">
                <div className="w-56">
                  <Input
                    label="Filter applications"
                    name="appSearchQuery"
                    placeholder="Search name or app ID"
                    value={appSearchQuery}
                    onChange={(e) => setAppSearchQuery(e.target.value)}
                  />
                </div>
                <div className="w-44">
                  <Select
                    label="Environment filter"
                    value={appEnvFilter}
                    onChange={(e) =>
                      setAppEnvFilter(
                        e.target.value as 'all' | DeveloperEnvironmentClient,
                      )
                    }
                    options={[
                      { value: 'all', label: 'All environments' },
                      { value: 'sandbox', label: 'Sandbox only' },
                      { value: 'production', label: 'Production only' },
                    ]}
                  />
                </div>
                {(appSearchQuery.trim().length > 0 || appEnvFilter !== 'all') ? (
                  <Button
                    type="button"
                    size="sm"
                    variant="ghost"
                    onClick={() => {
                      setAppSearchQuery('');
                      setAppEnvFilter('all');
                    }}
                  >
                    Reset filters
                  </Button>
                ) : null}
              </div>
            </div>

            {filteredApps.length === 0 ? (
              <div className="mt-4">
                <StateSurface
                  compact
                  variant="empty"
                  badgeLabel="No matching apps"
                  title="No applications match your filter"
                  description="Clear the search text or environment filter to inspect all registered applications."
                  actionLabel="Reset filters"
                  onAction={() => {
                    setAppSearchQuery('');
                    setAppEnvFilter('all');
                  }}
                />
              </div>
            ) : (
              <ul className="mt-4 grid gap-3 sm:grid-cols-2">
                {filteredApps.map((appItem) => {
                  const isSelected = selectedApp?.id === appItem.id;
                  return (
                    <li
                      key={appItem.id}
                      className={cn(
                        'rounded-lg border p-3.5 transition-colors',
                        isSelected
                          ? 'border-[var(--color-brand-primary)] bg-[var(--color-brand-primary-subtle)]'
                          : 'border-[var(--color-border)] bg-[var(--color-surface-raised)]',
                      )}
                    >
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <span className="text-sm font-semibold text-[var(--color-text)]">
                          {appItem.name}
                        </span>
                        <div className="flex flex-wrap items-center gap-1.5">
                          {renderEnvironmentBadge(appItem.environment)}
                          <span className="rounded-[var(--radius-sm)] border border-[var(--color-border)] bg-[var(--color-surface)] px-2 py-0.5 font-mono text-xs text-[var(--color-text-muted)]">
                            {appItem.rateLimitPerMinute} req/min
                          </span>
                        </div>
                      </div>
                      <p className="mt-1 line-clamp-2 text-xs text-[var(--color-text-muted)]">
                        {appItem.description || 'No description provided.'}
                      </p>
                      <div className="mt-3 flex flex-wrap items-center justify-between gap-2">
                        <code className="font-mono text-xs text-[var(--color-text-muted)]">
                          {appItem.id}
                        </code>
                        <Button
                          size="sm"
                          variant={isSelected ? 'primary' : 'secondary'}
                          onClick={() => setSelectedAppId(appItem.id)}
                        >
                          <span>{isSelected ? 'Selected' : 'Select App'}</span>
                        </Button>
                      </div>
                    </li>
                  );
                })}
              </ul>
            )}
          </section>

          <section
            aria-labelledby="credentials-management-heading"
            className="rounded-xl border border-[var(--color-border)] bg-[var(--color-surface)] p-5 shadow-[var(--shadow-sm)]"
          >
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <div className="flex flex-wrap items-center gap-2">
                  <h2
                    id="credentials-management-heading"
                    className="text-base font-semibold text-[var(--color-text)]"
                  >
                    Scoped Client Credentials &amp; Rotation
                  </h2>
                  {selectedApp
                    ? renderEnvironmentBadge(selectedApp.environment)
                    : null}
                </div>
                <p className="mt-0.5 text-xs text-[var(--color-text-muted)]">
                  Plaintext secrets are displayed only once at creation or
                  rotation. Only the key prefix and SHA-256 hash are persisted.
                </p>
              </div>

              <div className="flex flex-wrap items-end gap-2">
                {activeCredentials.length > 0 ? (
                  <div className="w-40">
                    <Select
                      label="Status filter"
                      value={credentialStatusFilter}
                      onChange={(e) =>
                        setCredentialStatusFilter(
                          e.target.value as
                            | 'all'
                            | DeveloperCredentialClient['status'],
                        )
                      }
                      options={[
                        { value: 'all', label: 'All statuses' },
                        { value: 'active', label: 'Active' },
                        { value: 'rotated', label: 'Rotated' },
                        { value: 'revoked', label: 'Revoked' },
                      ]}
                    />
                  </div>
                ) : null}

                {selectedApp ? (
                  <Button
                    size="sm"
                    variant="primary"
                    isLoading={isIssuingCredential}
                    loadingLabel="Issuing..."
                    onClick={() => void handleIssueCredential()}
                  >
                    <KeyRound className="h-4 w-4 shrink-0" aria-hidden="true" />
                    <span>Issue New Credential</span>
                  </Button>
                ) : null}
              </div>
            </div>

            {activeCredentials.length === 0 ? (
              <div className="mt-4">
                <StateSurface
                  compact
                  variant="empty"
                  badgeLabel="No credentials issued"
                  title="Issue a client credential for this application"
                  description="Generate a scoped Client ID and one-time Client Secret to authenticate OAuth 2.0 token requests."
                  actionLabel="Issue New Credential"
                  onAction={() => void handleIssueCredential()}
                />
              </div>
            ) : filteredCredentials.length === 0 ? (
              <div className="mt-4">
                <StateSurface
                  compact
                  variant="empty"
                  badgeLabel="No matching credentials"
                  title="No credentials match this status filter"
                  description="Reset the credential status filter to view all active, rotated, and revoked credentials."
                  actionLabel="Reset filters"
                  onAction={() => setCredentialStatusFilter('all')}
                />
              </div>
            ) : (
              <ul className="mt-4 divide-y divide-[var(--color-divider)]">
                {filteredCredentials.map((cred) => (
                  <li
                    key={cred.id}
                    className="flex flex-wrap items-center justify-between gap-3 py-3.5 first:pt-0 last:pb-0"
                  >
                    <div className="min-w-0 flex-1 space-y-1">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="font-mono text-sm font-semibold text-[var(--color-text)]">
                          {cred.id}
                        </span>
                        <span className="rounded-[var(--radius-sm)] border border-[var(--color-border)] bg-[var(--color-surface-raised)] px-2 py-0.5 font-mono text-xs text-[var(--color-text-muted)]">
                          Prefix: {cred.keyPrefix}...
                        </span>
                        {renderCredentialStatusBadge(cred.status)}
                      </div>
                      <p className="text-xs text-[var(--color-text-muted)]">
                        Scopes: {cred.scopes.join(', ')} · Created:{' '}
                        {formatTimestamp(cred.createdAt)} · Last used:{' '}
                        {formatTimestamp(cred.lastUsedAt)}
                      </p>
                    </div>

                    {cred.status === 'active' ? (
                      <div className="flex flex-wrap items-center gap-2">
                        <Button
                          size="sm"
                          variant="secondary"
                          isLoading={rotatingCredentialId === cred.id}
                          loadingLabel="Rotating..."
                          onClick={() => void handleRotateCredential(cred.id)}
                        >
                          <RotateCw
                            className="h-3.5 w-3.5 shrink-0"
                            aria-hidden="true"
                          />
                          <span>Rotate</span>
                        </Button>
                        <Button
                          size="sm"
                          variant="danger"
                          onClick={() => setRevokeConfirmCredential(cred)}
                        >
                          <Trash2
                            className="h-3.5 w-3.5 shrink-0"
                            aria-hidden="true"
                          />
                          <span>Revoke</span>
                        </Button>
                      </div>
                    ) : null}
                  </li>
                ))}
              </ul>
            )}
          </section>
        </>
      )}
    </div>
  );

  const webhooksTab = (
    <div className="space-y-6">
      {!selectedApp ? (
        <StateSurface
          variant="empty"
          badgeLabel="Select an application"
          title="Register or select a developer application first"
          description="Webhooks and delivery logs are scoped per developer application."
          actionLabel="Register an Application"
          onAction={() => setActiveTab('apps')}
        />
      ) : (
        <>
          <section
            aria-labelledby="webhook-endpoints-list-heading"
            className="rounded-xl border border-[var(--color-border)] bg-[var(--color-surface)] p-5 shadow-[var(--shadow-sm)]"
          >
            <div className="flex flex-wrap items-end justify-between gap-3">
              <div>
                <div className="flex flex-wrap items-center gap-2">
                  <h2
                    id="webhook-endpoints-list-heading"
                    className="text-base font-semibold text-[var(--color-text)]"
                  >
                    Active Webhook Endpoints ({activeWebhooks.length})
                  </h2>
                  {renderEnvironmentBadge(selectedApp.environment)}
                </div>
                <p className="mt-0.5 text-xs text-[var(--color-text-muted)]">
                  Signed via{' '}
                  <code className="font-mono text-[var(--color-text)]">
                    X-StudyBuddy-Signature
                  </code>{' '}
                  with exponential retries before{' '}
                  <code className="font-mono">dead_letter</code>.
                </p>
              </div>
              <div className="flex flex-wrap items-end gap-2">
                <div className="w-60">
                  <Select
                    label="Test event type"
                    value={testEventName}
                    onChange={(e) =>
                      setTestEventName(e.target.value as WebhookEventNameClient)
                    }
                    options={ALL_WEBHOOK_EVENTS_CLIENT.map((ev) => ({
                      value: ev,
                      label: ev,
                    }))}
                  />
                </div>
                <Button
                  type="button"
                  size="sm"
                  variant="primary"
                  onClick={() => setAddWebhookDrawerOpen(true)}
                >
                  <Plus className="h-4 w-4 shrink-0" aria-hidden="true" />
                  <span>Add Webhook</span>
                </Button>
              </div>
            </div>

            {activeWebhooks.length === 0 ? (
              <div className="mt-4">
                <StateSurface
                  compact
                  variant="empty"
                  badgeLabel="No webhooks registered"
                  title="No webhook endpoints configured for this app"
                  description="Register an HTTPS endpoint to receive signed real-time event payloads."
                  actionLabel="Add Webhook"
                  onAction={() => setAddWebhookDrawerOpen(true)}
                />
              </div>
            ) : (
              <ul className="mt-4 divide-y divide-[var(--color-divider)]">
                {activeWebhooks.map((ep) => (
                  <li
                    key={ep.id}
                    className="flex flex-wrap items-center justify-between gap-3 py-3 first:pt-0 last:pb-0"
                  >
                    <div className="min-w-0 flex-1 space-y-1">
                      <p className="truncate font-mono text-sm font-medium text-[var(--color-text)]">
                        {ep.url}
                      </p>
                      <p className="text-xs text-[var(--color-text-muted)]">
                        ID: <code className="font-mono">{ep.id}</code> · Secret
                        last 4:{' '}
                        <code className="font-mono">
                          ...{ep.signingSecretLast4}
                        </code>{' '}
                        · Events: {ep.subscribedEvents.join(', ')}
                      </p>
                    </div>
                    <Button
                      size="sm"
                      variant="secondary"
                      isLoading={testingEndpointId === ep.id}
                      loadingLabel="Sending..."
                      onClick={() => void handleTestWebhook(ep)}
                    >
                      <Send
                        className="h-3.5 w-3.5 shrink-0"
                        aria-hidden="true"
                      />
                      <span>Send Signed Test Event</span>
                    </Button>
                  </li>
                ))}
              </ul>
            )}
          </section>

          <section
            aria-labelledby="webhook-deliveries-heading"
            className="rounded-xl border border-[var(--color-border)] bg-[var(--color-surface)] p-5 shadow-[var(--shadow-sm)]"
          >
            <div className="flex flex-wrap items-end justify-between gap-3">
              <h2
                id="webhook-deliveries-heading"
                className="text-base font-semibold text-[var(--color-text)]"
              >
                Webhook Delivery Log &amp; Retry Queue ({activeDeliveries.length}
                )
              </h2>

              {activeDeliveries.length > 0 ? (
                <div className="flex flex-wrap items-end gap-3">
                  <div className="w-52">
                    <Input
                      label="Search deliveries"
                      name="deliverySearchQuery"
                      placeholder="Event or error text"
                      value={deliverySearchQuery}
                      onChange={(e) => setDeliverySearchQuery(e.target.value)}
                    />
                  </div>
                  <div className="w-44">
                    <Select
                      label="Delivery status"
                      value={deliveryStatusFilter}
                      onChange={(e) =>
                        setDeliveryStatusFilter(
                          e.target.value as
                            | 'all'
                            | WebhookDeliveryClient['status'],
                        )
                      }
                      options={[
                        { value: 'all', label: 'All delivery states' },
                        { value: 'pending', label: 'Pending' },
                        { value: 'delivered', label: 'Delivered' },
                        { value: 'retrying', label: 'Retrying' },
                        { value: 'dead_letter', label: 'Dead Letter' },
                      ]}
                    />
                  </div>
                </div>
              ) : null}
            </div>

            {activeDeliveries.length === 0 ? (
              <div className="mt-4">
                <StateSurface
                  compact
                  variant="empty"
                  badgeLabel="No deliveries yet"
                  title="No webhook deliveries recorded"
                  description="Use 'Send Signed Test Event' above to inspect HMAC-SHA256 signature headers and payload envelopes."
                />
              </div>
            ) : filteredDeliveries.length === 0 ? (
              <div className="mt-4">
                <StateSurface
                  compact
                  variant="empty"
                  badgeLabel="No matching deliveries"
                  title="No webhook deliveries match your filter"
                  description="Clear the search query or status filter to inspect all webhook delivery attempts."
                  actionLabel="Reset filters"
                  onAction={() => {
                    setDeliveryStatusFilter('all');
                    setDeliverySearchQuery('');
                  }}
                />
              </div>
            ) : (
              <ul className="mt-4 divide-y divide-[var(--color-divider)]">
                {filteredDeliveries.map((del) => (
                  <li key={del.id} className="space-y-1.5 py-3 first:pt-0 last:pb-0">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <span className="font-mono text-xs font-semibold text-[var(--color-text)]">
                        {del.eventName} · {del.eventId}
                      </span>
                      {renderDeliveryStatusBadge(del)}
                    </div>
                    <p className="truncate font-mono text-xs text-[var(--color-text-muted)]">
                      X-StudyBuddy-Signature: {del.signatureHeader}
                    </p>
                    {del.lastError ? (
                      <p className="text-xs text-[var(--color-danger)]">
                        Last error: {del.lastError}
                      </p>
                    ) : null}
                  </li>
                ))}
              </ul>
            )}
          </section>
        </>
      )}
    </div>
  );

  const usageAndSandboxTab = (
    <div className="space-y-6">
      {selectedApp && activeUsage ? (
        <section
          aria-labelledby="usage-meters-heading"
          className="rounded-xl border border-[var(--color-border)] bg-[var(--color-surface)] p-5 shadow-[var(--shadow-sm)]"
        >
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <div className="flex flex-wrap items-center gap-2">
                <Activity
                  className="h-4 w-4 shrink-0 text-[var(--color-brand-primary-ink)]"
                  aria-hidden="true"
                />
                <h2
                  id="usage-meters-heading"
                  className="text-base font-semibold text-[var(--color-text)]"
                >
                  Service-Specific Usage Metering ({selectedApp.name} ·{' '}
                  {activeUsage.periodKey})
                </h2>
                {renderEnvironmentBadge(selectedApp.environment)}
              </div>
              <p className="mt-0.5 text-xs text-[var(--color-text-muted)]">
                Tier: <code className="font-mono">{selectedApp.tier}</code> ·
                Rate limit:{' '}
                <code className="font-mono">
                  {selectedApp.rateLimitPerMinute} req/min
                </code>{' '}
                · Monthly request quota:{' '}
                <code className="font-mono">
                  {formatCount(activeUsage.counts.api_requests ?? 0)} /{' '}
                  {formatCount(activeUsage.monthlyRequestQuota)}
                </code>
              </p>
            </div>
          </div>

          <div className="mt-4">
            <MasteryBar
              label={`Monthly API Quota (${selectedApp.name})`}
              value={activeUsage.counts.api_requests ?? 0}
              max={activeUsage.monthlyRequestQuota}
              meta={`${formatCount(activeUsage.counts.api_requests ?? 0)} / ${formatCount(activeUsage.monthlyRequestQuota)}`}
              tone="primary"
            />
          </div>

          <div className="mt-4 grid gap-3 sm:grid-cols-2 lg:grid-cols-5">
            {(
              Object.keys(USAGE_UNIT_LABELS) as Array<
                keyof DeveloperUsageMeterClient['counts']
              >
            ).map((unit) => (
              <div
                key={unit}
                className="rounded-lg border border-[var(--color-border)] bg-[var(--color-surface-raised)] p-3.5"
              >
                <p className="text-xs font-medium text-[var(--color-text-muted)]">
                  {USAGE_UNIT_LABELS[unit]}
                </p>
                <p className="mt-1 font-mono text-lg font-semibold text-[var(--color-text)] tabular-nums">
                  {formatCount(activeUsage.counts[unit] ?? 0)}
                </p>
              </div>
            ))}
          </div>
        </section>
      ) : (
        <StateSurface
          compact
          variant="empty"
          badgeLabel="No active usage meter"
          title="Select or register an application to track usage meters"
          description="Five metered service units (API requests, completed attempts, AI-evaluated answers, webhook deliveries, and active learners) are tracked monthly per app."
          actionLabel="Go to Apps & Credentials"
          onAction={() => setActiveTab('apps')}
        />
      )}

      <section
        aria-labelledby="sandbox-explorer-heading"
        className="rounded-xl border border-[var(--color-border)] bg-[var(--color-surface)] p-5 shadow-[var(--shadow-sm)]"
      >
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <Terminal
              className="h-4 w-4 shrink-0 text-[var(--color-brand-primary-ink)]"
              aria-hidden="true"
            />
            <h2
              id="sandbox-explorer-heading"
              className="text-base font-semibold text-[var(--color-text)]"
            >
              Interactive REST API v1 Sandbox Explorer &amp; SDK Reference
            </h2>
          </div>
          <div className="flex flex-wrap items-center gap-2 text-xs">
            <a
              href="/api/v1/openapi"
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex min-h-9 items-center gap-1 rounded-[var(--radius-md)] border border-[var(--color-border)] bg-[var(--color-surface-raised)] px-2.5 py-1 font-mono font-medium text-[var(--color-text)] hover:bg-[var(--color-brand-primary-subtle)]"
            >
              <span>OpenAPI 3.1.0 JSON</span>
            </a>
            <span className="rounded-[var(--radius-sm)] border border-[var(--color-border)] bg-[var(--color-surface-raised)] px-2 py-1 font-mono text-[var(--color-text-muted)]">
              TypeScript: sdk/typescript/study-buddy-sdk.ts
            </span>
            <span className="rounded-[var(--radius-sm)] border border-[var(--color-border)] bg-[var(--color-surface-raised)] px-2 py-1 font-mono text-[var(--color-text-muted)]">
              Python: sdk/python/study_buddy_sdk.py
            </span>
          </div>
        </div>
        <p className="mt-1 text-xs text-[var(--color-text-muted)]">
          Test versioned <code className="font-mono">/api/v1/*</code> endpoints
          with a Bearer access token or inspect the public OpenAPI 3.1.0
          contract at <code className="font-mono">/api/v1/openapi</code>.
        </p>

        <form
          onSubmit={(e) => void handleRunSandboxExplorer(e)}
          className="mt-4 space-y-4"
          noValidate
        >
          <div className="grid gap-4 sm:grid-cols-3">
            <Select
              label="GET Endpoint"
              value={sandboxEndpoint}
              onChange={(e) => setSandboxEndpoint(e.target.value)}
              options={[
                {
                  value: '/api/v1/openapi',
                  label: 'GET /api/v1/openapi (Public OpenAPI 3.1.0)',
                },
                {
                  value: '/api/v1/syllabuses',
                  label: 'GET /api/v1/syllabuses (syllabuses:read)',
                },
                {
                  value: '/api/v1/study-plans',
                  label: 'GET /api/v1/study-plans (study-plans:read)',
                },
                {
                  value: '/api/v1/tests',
                  label: 'GET /api/v1/tests (tests:read)',
                },
                {
                  value: '/api/v1/test-attempts',
                  label: 'GET /api/v1/test-attempts (attempts:read)',
                },
                {
                  value: '/api/v1/analytics',
                  label: 'GET /api/v1/analytics (analytics:read)',
                },
                {
                  value: '/api/v1/webhooks',
                  label: 'GET /api/v1/webhooks (webhooks:manage)',
                },
              ]}
            />
            <Input
              label="Bearer Access Token (optional for /api/v1/openapi)"
              name="sandboxBearerToken"
              placeholder="sb_test_at_..."
              value={sandboxBearerToken}
              onChange={(e) => setSandboxBearerToken(e.target.value)}
            />
            <Input
              label="Idempotency-Key Header (optional)"
              name="sandboxIdempotencyKey"
              placeholder="idem-sandbox-001"
              value={sandboxIdempotencyKey}
              onChange={(e) => setSandboxIdempotencyKey(e.target.value)}
            />
          </div>

          <div className="flex justify-end">
            <Button
              type="submit"
              variant="primary"
              isLoading={isRunningSandboxCall}
              loadingLabel="Executing..."
            >
              <Code2 className="h-4 w-4 shrink-0" aria-hidden="true" />
              <span>Execute API v1 Request</span>
            </Button>
          </div>
        </form>

        {sandboxStatusLine ? (
          <div className="mt-4 rounded-lg border border-[var(--color-border)] bg-[var(--color-surface-raised)] p-3.5">
            <p className="font-mono text-xs font-semibold text-[var(--color-brand-primary-ink)]">
              {sandboxStatusLine}
            </p>
            {sandboxResponseText ? (
              <pre className="mt-2 max-h-72 overflow-auto font-mono text-xs text-[var(--color-text)]">
                {sandboxResponseText}
              </pre>
            ) : null}
          </div>
        ) : null}
      </section>
    </div>
  );

  const tabItems: readonly TabItem[] = [
    {
      id: 'apps',
      label: 'Apps & Credentials',
      content: appsAndCredentialsTab,
    },
    {
      id: 'webhooks',
      label: 'Webhooks & Deliveries',
      content: webhooksTab,
    },
    {
      id: 'usage',
      label: 'Usage, Rate Limits & Sandbox Explorer',
      content: usageAndSandboxTab,
    },
  ];

  const totalActiveKeysCount = Object.values(credentialsByApp)
    .flat()
    .filter((cred) => cred.status === 'active').length;
  const totalWebhooksCount = Object.values(webhooksByApp).flat().length;
  const activeUsageQuota = activeUsage?.monthlyRequestQuota ?? 10000;
  const activeUsageRequests = activeUsage?.counts.api_requests ?? 0;

  return (
    <div className="mx-auto w-full max-w-6xl space-y-6 px-4 py-6 sm:px-6 sm:py-8">
      <WorkspacePageHeader
        groupLabel="Developer Platform"
        title="Developer Platform & Public REST API v1"
        subtitle={`Manage Sandbox and Production applications with restricted non-admin scopes for account ${userId}, SHA-256 hashed credentials, PKCE S256 OAuth flows, HMAC-SHA256 webhooks, and OpenAPI 3.1.0 SDK integrations.`}
        actions={
          <>
            <Button
              type="button"
              size="sm"
              variant="primary"
              onClick={() => setRegisterAppDrawerOpen(true)}
            >
              <Plus className="h-4 w-4 shrink-0" aria-hidden="true" />
              <span>Register App</span>
            </Button>
            {selectedApp ? (
              <Button
                type="button"
                size="sm"
                variant="secondary"
                onClick={() => setAddWebhookDrawerOpen(true)}
              >
                <Webhook className="h-4 w-4 shrink-0" aria-hidden="true" />
                <span>Add Webhook</span>
              </Button>
            ) : null}
            <Button
              type="button"
              size="sm"
              variant="secondary"
              onClick={() => setOauthGuideDrawerOpen(true)}
            >
              <KeyRound className="h-4 w-4 shrink-0" aria-hidden="true" />
              <span>OAuth 2.0 PKCE Guide</span>
            </Button>
            <a
              href="/api/v1/openapi"
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex min-h-11 items-center gap-1.5 rounded-[var(--radius-md)] border border-[var(--color-border)] bg-[var(--color-surface)] px-3 py-2 text-xs font-medium text-[var(--color-text)] hover:bg-[var(--color-brand-primary-subtle)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--color-focus)]"
            >
              <Code2 className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
              <span>OpenAPI 3.1.0</span>
            </a>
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

      {/* KPI Strip & Active App Quota Meter */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <MetricStatTile
          label="Registered Apps"
          value={apps.length}
          caption="Sandbox & production OAuth clients"
          icon={<WorkspaceIcon id="code" size={16} />}
          tone="primary"
        />
        <MetricStatTile
          label="Active Keys"
          value={totalActiveKeysCount}
          caption="SHA-256 hashed credentials"
          icon={<WorkspaceIcon id="shield" size={16} />}
          tone="secondary"
        />
        <MetricStatTile
          label="Webhooks"
          value={totalWebhooksCount}
          caption="HMAC-SHA256 signed endpoints"
          icon={<WorkspaceIcon id="link" size={16} />}
          tone="accent"
        />
        <MetricStatTile
          label="Monthly API Quota"
          value={
            activeUsage
              ? `${formatCount(activeUsageRequests)} / ${formatCount(activeUsageQuota)}`
              : '0 / 10,000'
          }
          caption={
            selectedApp
              ? `${selectedApp.rateLimitPerMinute} req/min (${selectedApp.tier})`
              : 'Select an app to monitor usage'
          }
          icon={<WorkspaceIcon id="chart" size={16} />}
          tone="success"
        />
      </div>

      {activeUsage ? (
        <div className="rounded-xl border border-[var(--color-border)] bg-[var(--color-surface)] p-4 shadow-[var(--shadow-sm)] sm:p-5">
          <MasteryBar
            label={`API Quota Utilization · ${selectedApp?.name ?? 'Selected App'} (${activeUsage.periodKey})`}
            value={activeUsageRequests}
            max={activeUsageQuota}
            threshold={80}
            meta={`${formatCount(activeUsageRequests)} / ${formatCount(activeUsageQuota)} requests`}
            tone="primary"
          />
        </div>
      ) : null}

      {apps.length > 0 ? (
        <div className="flex flex-wrap items-end justify-between gap-4 rounded-xl border border-[var(--color-border)] bg-[var(--color-surface)] p-4 shadow-[var(--shadow-sm)]">
          <div className="w-full sm:w-72">
            <Select
              label="Active Application"
              value={selectedApp?.id ?? ''}
              onChange={(e) => setSelectedAppId(e.target.value)}
              options={apps.map((app) => ({
                value: app.id,
                label: `${app.name} (${app.environment})`,
              }))}
            />
          </div>
          <div
            role="note"
            aria-label="Developer platform security invariants"
            className="flex min-w-0 flex-1 items-start gap-3 rounded-lg border border-[var(--color-border)] bg-[var(--color-surface-raised)] p-3"
          >
            <ShieldCheck
              className="mt-0.5 h-5 w-5 shrink-0 text-[var(--color-brand-secondary-ink)]"
              aria-hidden="true"
            />
            <div className="min-w-0 space-y-0.5 text-xs text-[var(--color-text-muted)]">
              <p className="font-semibold text-[var(--color-text)]">
                API Credentials Are Not User Passwords — No Admin Wildcard Scopes
                · SHA-256 Hashed Secrets · Zero Pre-Release Exam Leakage
              </p>
              <p>
                Client secrets, OAuth codes, Bearer tokens, and webhook signing keys
                are SHA-256 hashed at rest with Idempotency-Key replay protection.
              </p>
            </div>
          </div>
        </div>
      ) : (
        <div
          role="note"
          aria-label="Developer platform security invariants"
          className="flex items-start gap-3 rounded-lg border border-[var(--color-border)] bg-[var(--color-surface-raised)] p-3.5"
        >
          <ShieldCheck
            className="mt-0.5 h-5 w-5 shrink-0 text-[var(--color-brand-secondary-ink)]"
            aria-hidden="true"
          />
          <div className="min-w-0 space-y-1 text-xs text-[var(--color-text-muted)]">
            <p className="font-semibold text-[var(--color-text)]">
              API Credentials Are Not User Passwords — No Admin Wildcard Scopes
              · SHA-256 Hashed Secrets · Zero Pre-Release Exam Leakage
            </p>
            <p>
              All client secrets, OAuth authorization codes, Bearer tokens, and
              webhook signing keys are hashed with SHA-256 at rest.
            </p>
          </div>
        </div>
      )}

      {isOffline ? (
        <StateSurface
          compact
          variant="offline"
          badgeLabel="Offline"
          title="You are currently offline"
          description="Reconnect before issuing credentials, rotating secrets, or registering webhooks."
          actionLabel="Retry sync"
          onAction={() => void handleRefreshPortal()}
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
                Could not refresh Developer Portal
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

      {oneTimeSecretBanner ? (
        <section
          role="region"
          aria-label="One-time credential secret alert"
          className="rounded-xl border-2 border-[var(--color-brand-primary)] bg-[var(--color-brand-primary-subtle)] p-5 shadow-[var(--shadow-sm)]"
        >
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div className="space-y-1">
              <div className="flex items-center gap-2">
                <ShieldAlert
                  className="h-5 w-5 shrink-0 text-[var(--color-brand-primary-ink)]"
                  aria-hidden="true"
                />
                <h2 className="text-sm font-semibold text-[var(--color-text)]">
                  {oneTimeSecretBanner.title}
                </h2>
              </div>
              <p className="text-xs text-[var(--color-text-muted)]">
                Store this secret in your server-side secret manager now. Study
                Buddy stores only the SHA-256 hash and cannot recover the
                plaintext secret after you dismiss this banner.
              </p>
            </div>
            <Button
              size="sm"
              variant="secondary"
              onClick={() => setOneTimeSecretBanner(null)}
            >
              <CheckCircle2 className="h-4 w-4 shrink-0" aria-hidden="true" />
              <span>I Have Saved This Secret</span>
            </Button>
          </div>

          <div className="mt-3 grid gap-3 sm:grid-cols-2">
            <div className="rounded-lg border border-[var(--color-border)] bg-[var(--color-surface)] p-3">
              <p className="text-xs font-medium text-[var(--color-text-muted)]">
                {oneTimeSecretBanner.idLabel}
              </p>
              <div className="mt-1 flex items-center justify-between gap-2">
                <code className="truncate font-mono text-xs font-semibold text-[var(--color-text)]">
                  {oneTimeSecretBanner.idValue}
                </code>
                <Button
                  size="sm"
                  variant="ghost"
                  onClick={() =>
                    void handleCopyText(
                      oneTimeSecretBanner.idLabel,
                      oneTimeSecretBanner.idValue,
                    )
                  }
                >
                  <Copy className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>Copy</span>
                </Button>
              </div>
            </div>

            <div className="rounded-lg border border-[var(--color-border)] bg-[var(--color-surface)] p-3">
              <p className="text-xs font-medium text-[var(--color-text-muted)]">
                {oneTimeSecretBanner.secretLabel}
              </p>
              <div className="mt-1 flex items-center justify-between gap-2">
                <code className="truncate font-mono text-xs font-semibold text-[var(--color-brand-primary-ink)]">
                  {oneTimeSecretBanner.secretValue}
                </code>
                <Button
                  size="sm"
                  variant="ghost"
                  onClick={() =>
                    void handleCopyText(
                      oneTimeSecretBanner.secretLabel,
                      oneTimeSecretBanner.secretValue,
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

      {isRefreshing && apps.length === 0 ? (
        <div className="space-y-4">
          <SkeletonCard />
          <SkeletonList rows={3} />
        </div>
      ) : (
        <Tabs
          ariaLabel="Developer Portal sections"
          items={tabItems}
          value={activeTab}
          onValueChange={setActiveTab}
        />
      )}

      {/* Drawer: Register Application */}
      <ActionDrawerForm
        open={registerAppDrawerOpen}
        onClose={() => setRegisterAppDrawerOpen(false)}
        title="Register App"
        description="Create a Sandbox or Production OAuth 2.0 & REST API v1 integration with restricted non-admin scopes."
        submitLabel="Register Application"
        isSubmitting={isRegisteringApp}
        onSubmit={handleRegisterApp}
      >
        <Input
          label="Application name"
          name="appName"
          placeholder="e.g., Campus LMS Sync Connector"
          maxLength={120}
          value={appName}
          onChange={(e) => setAppName(e.target.value)}
        />
        <Input
          label="Description"
          name="appDescription"
          placeholder="e.g., Syncs syllabuses, study plans, and released results"
          maxLength={300}
          value={appDescription}
          onChange={(e) => setAppDescription(e.target.value)}
        />
        <Select
          label="Environment"
          value={appEnvironment}
          onChange={(e) =>
            setAppEnvironment(e.target.value as DeveloperEnvironmentClient)
          }
          options={[
            {
              value: 'sandbox',
              label: 'Sandbox (sb_test_* · localhost allowed)',
            },
            {
              value: 'production',
              label: 'Production (sb_live_* · HTTPS required)',
            },
          ]}
        />
        <Select
          label="Plan Tier & Rate Limit"
          value={appTier}
          onChange={(e) =>
            setAppTier(e.target.value as DeveloperPlanTierClient)
          }
          options={(
            Object.keys(PLAN_TIER_LABELS) as DeveloperPlanTierClient[]
          ).map((tier) => ({
            value: tier,
            label: PLAN_TIER_LABELS[tier],
          }))}
        />
        <Input
          label="OAuth 2.0 Redirect URI"
          name="redirectUri"
          placeholder="https://app.example.com/oauth/callback"
          value={appRedirectUri}
          onChange={(e) => setAppRedirectUri(e.target.value)}
        />
        <div>
          <p className="text-xs font-medium text-[var(--color-text)]">
            Allowed Non-Admin Scopes ({selectedScopes.length} selected)
          </p>
          <p className="mt-0.5 text-xs text-[var(--color-text-muted)]">
            Wildcard (<code className="font-mono">*</code>) and platform-admin
            scopes are strictly forbidden on external developer tokens.
          </p>
          <div className="mt-2 flex flex-wrap gap-2">
            {ALL_DEVELOPER_SCOPES_CLIENT.map((scope) => {
              const active = selectedScopes.includes(scope);
              return (
                <button
                  key={scope}
                  type="button"
                  aria-pressed={active}
                  onClick={() => toggleScopeSelection(scope)}
                  className={cn(
                    'inline-flex min-h-9 items-center gap-1.5 rounded-[var(--radius-md)] border px-2.5 py-1 font-mono text-xs font-medium transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--color-focus)]',
                    active
                      ? 'border-[var(--color-brand-primary)] bg-[var(--color-brand-primary-subtle)] text-[var(--color-brand-primary-ink)]'
                      : 'border-[var(--color-border)] bg-[var(--color-surface-raised)] text-[var(--color-text-muted)] hover:text-[var(--color-text)]',
                  )}
                >
                  <span>{scope}</span>
                </button>
              );
            })}
          </div>
        </div>
      </ActionDrawerForm>

      {/* Drawer: Add Webhook Endpoint */}
      <ActionDrawerForm
        open={addWebhookDrawerOpen}
        onClose={() => setAddWebhookDrawerOpen(false)}
        title="Add Webhook"
        description={
          selectedApp
            ? `Register a signed HMAC-SHA256 endpoint for ${selectedApp.name}.`
            : 'Select a developer app first.'
        }
        submitLabel="Register Webhook Endpoint"
        isSubmitting={isRegisteringWebhook}
        submitDisabled={!selectedApp}
        onSubmit={handleRegisterWebhook}
      >
        <Input
          label="Endpoint URL (HTTPS required in production; SSRF metadata IPs blocked)"
          name="webhookUrl"
          placeholder="https://hooks.example.com/studybuddy/events"
          value={webhookUrl}
          onChange={(e) => setWebhookUrl(e.target.value)}
        />
        <div>
          <p className="text-xs font-medium text-[var(--color-text)]">
            Subscribed Events ({selectedWebhookEvents.length} selected)
          </p>
          <div className="mt-2 flex flex-wrap gap-2">
            {ALL_WEBHOOK_EVENTS_CLIENT.map((eventName) => {
              const active = selectedWebhookEvents.includes(eventName);
              return (
                <button
                  key={eventName}
                  type="button"
                  aria-pressed={active}
                  onClick={() => toggleWebhookEventSelection(eventName)}
                  className={cn(
                    'inline-flex min-h-9 items-center gap-1.5 rounded-[var(--radius-md)] border px-2.5 py-1 font-mono text-xs font-medium transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--color-focus)]',
                    active
                      ? 'border-[var(--color-brand-primary)] bg-[var(--color-brand-primary-subtle)] text-[var(--color-brand-primary-ink)]'
                      : 'border-[var(--color-border)] bg-[var(--color-surface-raised)] text-[var(--color-text-muted)] hover:text-[var(--color-text)]',
                  )}
                >
                  <span>{eventName}</span>
                </button>
              );
            })}
          </div>
        </div>
      </ActionDrawerForm>

      {/* Drawer: OAuth 2.0 PKCE & Client Credentials Reference */}
      <Drawer
        open={oauthGuideDrawerOpen}
        onClose={() => setOauthGuideDrawerOpen(false)}
        side="right"
        bottomSheetOnMobile
        title="OAuth 2.0 PKCE & Client Credentials"
        description="Integration guide for Study Buddy REST API v1 and HMAC-SHA256 webhooks."
      >
        <div className="space-y-4 text-xs text-[var(--color-text-muted)]">
          <div className="rounded-lg border border-[var(--color-border)] bg-[var(--color-surface-raised)] p-3.5">
            <p className="font-semibold text-[var(--color-text)]">
              1. Authorization Code + PKCE (S256)
            </p>
            <p className="mt-1 leading-5">
              Exchange single-use authorization codes at{' '}
              <code className="font-mono text-[var(--color-text)]">POST /api/v1/oauth/token</code>{' '}
              with an exact registered <code className="font-mono">redirectUri</code> and 43+ char{' '}
              <code className="font-mono">codeVerifier</code> matching SHA-256 S256 challenge.
            </p>
          </div>
          <div className="rounded-lg border border-[var(--color-border)] bg-[var(--color-surface-raised)] p-3.5">
            <p className="font-semibold text-[var(--color-text)]">
              2. Client Credentials Grant
            </p>
            <p className="mt-1 leading-5">
              Server-to-server connectors exchange <code className="font-mono">credentialId</code> and
              one-time <code className="font-mono">clientSecret</code> for short-lived Bearer tokens.
            </p>
          </div>
          <div className="rounded-lg border border-[var(--color-border)] bg-[var(--color-surface-raised)] p-3.5">
            <p className="font-semibold text-[var(--color-text)]">
              3. Official SDKs &amp; Spec
            </p>
            <ul className="mt-1.5 space-y-1 font-mono text-[var(--color-text)]">
              <li>OpenAPI 3.1.0: /api/v1/openapi</li>
              <li>TypeScript: sdk/typescript/study-buddy-sdk.ts</li>
              <li>Python: sdk/python/study_buddy_sdk.py</li>
            </ul>
          </div>
        </div>
      </Drawer>

      <Modal
        open={revokeConfirmCredential !== null}
        onClose={() => setRevokeConfirmCredential(null)}
        title="Revoke Developer Credential?"
        description="Revoking this credential immediately prevents it from minting new OAuth 2.0 access tokens. This action cannot be undone."
      >
        <div className="space-y-4">
          {revokeConfirmCredential ? (
            <p className="font-mono text-xs text-[var(--color-text)]">
              Credential ID: {revokeConfirmCredential.id} (Prefix:{' '}
              {revokeConfirmCredential.keyPrefix}...)
            </p>
          ) : null}
          <div className="flex justify-end gap-2">
            <Button
              variant="secondary"
              onClick={() => setRevokeConfirmCredential(null)}
            >
              Cancel
            </Button>
            <Button
              variant="danger"
              isLoading={isRevokingCredential}
              loadingLabel="Revoking..."
              onClick={() => void handleConfirmRevokeCredential()}
            >
              Confirm Revoke
            </Button>
          </div>
        </div>
      </Modal>
    </div>
  );
}
