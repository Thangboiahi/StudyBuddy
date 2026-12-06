'use client';

import { useMemo, useState, type FormEvent } from 'react';
import Link from 'next/link';
import {
  AlertTriangle,
  CalendarClock,
  CheckCircle2,
  ClipboardCheck,
  ExternalLink,
  FileText,
  Film,
  Lock,
  Paperclip,
  Play,
  Plus,
  Radio,
  RefreshCw,
  ShieldAlert,
  ShieldCheck,
  Square,
  Trash2,
  Users,
  Video,
  X,
  XCircle,
} from 'lucide-react';
import { StateSurface } from '@/components/feedback/StateSurface';
import { WorkspaceIcon } from '@/components/layout/WorkspaceIcons';
import {
  Button,
  Collapsible,
  Input,
  MetricStatTile,
  Modal,
  Select,
  Tabs,
  Textarea,
  useToast,
  type SelectOption,
  type TabItem,
} from '@/components/ui';
import {
  ActionDrawerForm,
  WorkspacePageHeader,
} from '@/components/workspace/WorkspaceChrome';
import { cn } from '@/lib/cn';
import {
  LIVE_ACCESS_MODEL_LABELS,
  LIVE_ATTACHMENT_KIND_LABELS,
  LIVE_ATTENDANCE_STATUS_LABELS,
  LIVE_RECORDING_VISIBILITY_LABELS,
  LIVE_SESSION_KIND_LABELS,
  LIVE_SESSION_STATUS_LABELS,
  type LiveAttendanceRecordClient,
  type LiveAttendanceStatusClient,
  type LiveInstitutionOptionClient,
  type LiveRecordingRecordClient,
  type LiveRecordingVisibilityClient,
  type LiveSessionAccessModelClient,
  type LiveSessionAccessViewClient,
  type LiveSessionAttachmentKindClient,
  type LiveSessionAttachmentRecordClient,
  type LiveSessionDirectoryItemClient,
  type LiveSessionKindClient,
  type LiveSessionProvisioningModeClient,
  type LiveSessionStatusClient,
  type LiveSessionSummaryClient,
  type LiveSessionAttendanceSummaryClient,
  type LiveWorkspaceScopeClient,
} from './liveLearningClientTypes';

const CSRF_HEADER_NAME = 'x-studybuddy-csrf';
const CSRF_HEADER_VALUE = '1';

export type LiveWorkspaceTabId = 'sessions' | 'host' | 'attendance';

export interface LiveLearningWorkspaceViewProps {
  readonly userId: string;
  readonly institutions: readonly LiveInstitutionOptionClient[];
  readonly initialSessions: readonly LiveSessionDirectoryItemClient[];
  readonly initialAccessView: LiveSessionAccessViewClient | null;
  readonly initialAttendanceSummary: LiveSessionAttendanceSummaryClient | null;
  readonly providerConfigured: boolean;
  readonly persistenceConfigured?: boolean;
  readonly initialError?: string | null;
  readonly initialActiveTab?: LiveWorkspaceTabId;
  readonly initialActionError?: string | null;
  readonly initialSearchQuery?: string;
  readonly initialStatusFilter?: 'all' | LiveSessionStatusClient;
  readonly initialScopeFilter?: 'all' | LiveWorkspaceScopeClient;
}

interface ApiErrorPayload {
  readonly error?: {
    readonly code?: string;
    readonly message?: string;
  };
}

function isSafeHttpsHref(value: string | null | undefined): value is string {
  if (!value) {
    return false;
  }
  try {
    const parsed = new URL(value);
    return parsed.protocol === 'https:';
  } catch {
    return false;
  }
}

function formatIsoWindow(iso: string): string {
  const ts = Date.parse(iso);
  if (Number.isNaN(ts)) {
    return iso;
  }
  return `${new Date(ts).toISOString().slice(0, 16).replace('T', ' ')} UTC`;
}

function formatDurationSeconds(seconds: number | null): string {
  if (seconds === null || seconds < 0) {
    return '—';
  }
  const mins = Math.floor(seconds / 60);
  const rem = seconds % 60;
  if (mins === 0) {
    return `${rem}s`;
  }
  return rem > 0 ? `${mins}m ${rem}s` : `${mins}m`;
}

function parseCommaList(raw: string): string[] {
  return raw
    .split(',')
    .map((item) => item.trim())
    .filter((item) => item.length > 0);
}

function renderStatusBadge(status: LiveSessionStatusClient) {
  switch (status) {
    case 'live':
      return (
        <span className="inline-flex items-center gap-1 rounded-[var(--radius-sm)] border border-[var(--color-success)] bg-[var(--color-surface-raised)] px-2 py-0.5 text-xs font-semibold text-[var(--color-success-ink)]">
          <Radio className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
          <span>{LIVE_SESSION_STATUS_LABELS.live}</span>
        </span>
      );
    case 'scheduled':
      return (
        <span className="inline-flex items-center gap-1 rounded-[var(--radius-sm)] border border-[var(--color-border)] bg-[var(--color-brand-primary-subtle)] px-2 py-0.5 text-xs font-semibold text-[var(--color-brand-primary-ink)]">
          <CalendarClock className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
          <span>{LIVE_SESSION_STATUS_LABELS.scheduled}</span>
        </span>
      );
    case 'ended':
      return (
        <span className="inline-flex items-center gap-1 rounded-[var(--radius-sm)] border border-[var(--color-border)] bg-[var(--color-surface-raised)] px-2 py-0.5 text-xs font-medium text-[var(--color-text-muted)]">
          <CheckCircle2 className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
          <span>{LIVE_SESSION_STATUS_LABELS.ended}</span>
        </span>
      );
    case 'cancelled':
      return (
        <span className="inline-flex items-center gap-1 rounded-[var(--radius-sm)] border border-[var(--color-danger)] bg-[var(--color-surface-raised)] px-2 py-0.5 text-xs font-semibold text-[var(--color-danger-ink)]">
          <XCircle className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
          <span>{LIVE_SESSION_STATUS_LABELS.cancelled}</span>
        </span>
      );
  }
}

function renderAccessBadge(canJoin: boolean, accessReason: string) {
  if (canJoin) {
    return (
      <span className="inline-flex items-center gap-1 rounded-[var(--radius-sm)] border border-[var(--color-success)] bg-[var(--color-surface-raised)] px-2 py-0.5 text-xs font-semibold text-[var(--color-success-ink)]">
        <ShieldCheck className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
        <span>Access Granted</span>
      </span>
    );
  }
  if (accessReason === 'DENIED_NOT_TARGETED') {
    return (
      <span className="inline-flex items-center gap-1 rounded-[var(--radius-sm)] border border-[var(--color-warning)] bg-[var(--color-surface-raised)] px-2 py-0.5 text-xs font-semibold text-[var(--color-warning-ink)]">
        <Lock className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
        <span>Not Targeted</span>
      </span>
    );
  }
  if (accessReason === 'SESSION_ENDED' || accessReason === 'SESSION_CANCELLED') {
    return (
      <span className="inline-flex items-center gap-1 rounded-[var(--radius-sm)] border border-[var(--color-border)] bg-[var(--color-surface-raised)] px-2 py-0.5 text-xs font-medium text-[var(--color-text-muted)]">
        <Square className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
        <span>
          {accessReason === 'SESSION_ENDED'
            ? 'Session Ended'
            : 'Session Cancelled'}
        </span>
      </span>
    );
  }
  return (
    <span className="inline-flex items-center gap-1 rounded-[var(--radius-sm)] border border-[var(--color-warning)] bg-[var(--color-surface-raised)] px-2 py-0.5 text-xs font-semibold text-[var(--color-warning-ink)]">
      <Lock className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
      <span>Entitlement Required</span>
    </span>
  );
}

function renderAttendanceStatusBadge(status: LiveAttendanceStatusClient) {
  switch (status) {
    case 'attended':
      return (
        <span className="inline-flex items-center gap-1 rounded-[var(--radius-sm)] border border-[var(--color-success)] bg-[var(--color-surface)] px-2 py-0.5 text-xs font-semibold text-[var(--color-success-ink)]">
          <CheckCircle2 className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
          <span>{LIVE_ATTENDANCE_STATUS_LABELS.attended}</span>
        </span>
      );
    case 'joined':
      return (
        <span className="inline-flex items-center gap-1 rounded-[var(--radius-sm)] border border-[var(--color-border)] bg-[var(--color-brand-primary-subtle)] px-2 py-0.5 text-xs font-semibold text-[var(--color-brand-primary-ink)]">
          <Play className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
          <span>{LIVE_ATTENDANCE_STATUS_LABELS.joined}</span>
        </span>
      );
    case 'registered':
      return (
        <span className="inline-flex items-center gap-1 rounded-[var(--radius-sm)] border border-[var(--color-border)] bg-[var(--color-surface)] px-2 py-0.5 text-xs font-medium text-[var(--color-text-muted)]">
          <CalendarClock className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
          <span>{LIVE_ATTENDANCE_STATUS_LABELS.registered}</span>
        </span>
      );
    case 'absent':
      return (
        <span className="inline-flex items-center gap-1 rounded-[var(--radius-sm)] border border-[var(--color-danger)] bg-[var(--color-surface)] px-2 py-0.5 text-xs font-semibold text-[var(--color-danger-ink)]">
          <XCircle className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
          <span>{LIVE_ATTENDANCE_STATUS_LABELS.absent}</span>
        </span>
      );
    case 'excused':
      return (
        <span className="inline-flex items-center gap-1 rounded-[var(--radius-sm)] border border-[var(--color-warning)] bg-[var(--color-surface)] px-2 py-0.5 text-xs font-semibold text-[var(--color-warning-ink)]">
          <ShieldCheck className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
          <span>{LIVE_ATTENDANCE_STATUS_LABELS.excused}</span>
        </span>
      );
  }
}

const STATUS_FILTER_OPTIONS: readonly SelectOption[] = [
  { value: 'all', label: 'All statuses' },
  { value: 'scheduled', label: 'Scheduled' },
  { value: 'live', label: 'Live Now' },
  { value: 'ended', label: 'Ended' },
  { value: 'cancelled', label: 'Cancelled' },
];

const SCOPE_FILTER_OPTIONS: readonly SelectOption[] = [
  { value: 'all', label: 'All scopes' },
  { value: 'personal', label: 'Personal Workspace' },
  { value: 'institution', label: 'Institutional Scope' },
];

const SESSION_KIND_OPTIONS: readonly SelectOption[] = [
  { value: 'live_class', label: LIVE_SESSION_KIND_LABELS.live_class },
  { value: 'doubt_clearing', label: LIVE_SESSION_KIND_LABELS.doubt_clearing },
  { value: 'mentoring', label: LIVE_SESSION_KIND_LABELS.mentoring },
  { value: 'workshop', label: LIVE_SESSION_KIND_LABELS.workshop },
  { value: 'revision_live', label: LIVE_SESSION_KIND_LABELS.revision_live },
];

const PROVISIONING_MODE_OPTIONS: readonly SelectOption[] = [
  { value: 'external_https_link', label: 'External HTTPS Meeting Link' },
  {
    value: 'provider_managed',
    label: 'Provider-Managed Room (Adapter-Gated)',
  },
];

const ATTACHMENT_KIND_OPTIONS: readonly SelectOption[] = [
  { value: 'note', label: LIVE_ATTACHMENT_KIND_LABELS.note },
  { value: 'resource', label: LIVE_ATTACHMENT_KIND_LABELS.resource },
  { value: 'assignment_ref', label: LIVE_ATTACHMENT_KIND_LABELS.assignment_ref },
  { value: 'practice_ref', label: LIVE_ATTACHMENT_KIND_LABELS.practice_ref },
];

const RECORDING_VISIBILITY_OPTIONS: readonly SelectOption[] = [
  {
    value: 'session_participants_only',
    label: LIVE_RECORDING_VISIBILITY_LABELS.session_participants_only,
  },
  {
    value: 'institution_targeted',
    label: LIVE_RECORDING_VISIBILITY_LABELS.institution_targeted,
  },
  {
    value: 'entitlement_required',
    label: LIVE_RECORDING_VISIBILITY_LABELS.entitlement_required,
  },
];

const ATTENDANCE_STATUS_OPTIONS: readonly SelectOption[] = [
  { value: 'attended', label: LIVE_ATTENDANCE_STATUS_LABELS.attended },
  { value: 'joined', label: LIVE_ATTENDANCE_STATUS_LABELS.joined },
  { value: 'registered', label: LIVE_ATTENDANCE_STATUS_LABELS.registered },
  { value: 'absent', label: LIVE_ATTENDANCE_STATUS_LABELS.absent },
  { value: 'excused', label: LIVE_ATTENDANCE_STATUS_LABELS.excused },
];

export function LiveLearningWorkspaceView({
  userId,
  institutions,
  initialSessions,
  initialAccessView,
  initialAttendanceSummary,
  providerConfigured: initialProviderConfigured,
  persistenceConfigured = true,
  initialError = null,
  initialActiveTab = 'sessions',
  initialActionError = null,
  initialSearchQuery = '',
  initialStatusFilter = 'all',
  initialScopeFilter = 'all',
}: LiveLearningWorkspaceViewProps) {
  const { pushToast } = useToast();

  const [activeTab, setActiveTab] = useState<string>(initialActiveTab);
  const [providerConfigured, setProviderConfigured] = useState<boolean>(
    initialProviderConfigured,
  );
  const [sessions, setSessions] =
    useState<readonly LiveSessionDirectoryItemClient[]>(initialSessions);
  const [selectedSessionId, setSelectedSessionId] = useState<string>(
    initialAccessView?.session.id ?? initialSessions[0]?.session.id ?? '',
  );
  const [accessView, setAccessView] =
    useState<LiveSessionAccessViewClient | null>(initialAccessView);
  const [attendanceSummary, setAttendanceSummary] =
    useState<LiveSessionAttendanceSummaryClient | null>(
      initialAttendanceSummary,
    );

  // Filters
  const [searchQuery, setSearchQuery] = useState(initialSearchQuery);
  const [statusFilter, setStatusFilter] = useState<string>(initialStatusFilter);
  const [scopeFilter, setScopeFilter] = useState<string>(initialScopeFilter);

  // Loading & inline recovery banners (preserve drafts on error)
  const [isRefreshing, setIsRefreshing] = useState(false);
  const [isLoadingAccessView, setIsLoadingAccessView] = useState(false);
  const [isLoadingAttendance, setIsLoadingAttendance] = useState(false);
  const [isJoining, setIsJoining] = useState(false);
  const [isSubmittingSession, setIsSubmittingSession] = useState(false);
  const [isTransitioningStatus, setIsTransitioningStatus] = useState(false);
  const [isAddingAttachment, setIsAddingAttachment] = useState(false);
  const [isPublishingRecording, setIsPublishingRecording] = useState(false);
  const [isRevokingRecording, setIsRevokingRecording] = useState(false);
  const [isMarkingAttendance, setIsMarkingAttendance] = useState(false);

  const [loadError, setLoadError] = useState<string | null>(initialError);
  const [actionError, setActionError] = useState<string | null>(
    initialActionError,
  );
  const [retryAction, setRetryAction] = useState<(() => void) | null>(null);

  // Host session creation draft state
  const [workspaceScope, setWorkspaceScope] =
    useState<LiveWorkspaceScopeClient>('personal');
  const [institutionId, setInstitutionId] = useState<string>(
    institutions[0]?.id ?? '',
  );
  const [sessionTitle, setSessionTitle] = useState('');
  const [sessionDescription, setSessionDescription] = useState('');
  const [sessionKind, setSessionKind] =
    useState<LiveSessionKindClient>('live_class');
  const [provisioningMode, setProvisioningMode] =
    useState<LiveSessionProvisioningModeClient>('external_https_link');
  const [externalJoinUrl, setExternalJoinUrl] = useState('');
  const [scheduledStartAt, setScheduledStartAt] = useState(
    '2026-12-15T10:00:00.000Z',
  );
  const [scheduledEndAt, setScheduledEndAt] = useState(
    '2026-12-15T11:00:00.000Z',
  );
  const [timezone, setTimezone] = useState('UTC');
  const [maxParticipantsInput, setMaxParticipantsInput] = useState('');
  const [accessModel, setAccessModel] =
    useState<LiveSessionAccessModelClient>('free_open');
  const [targetCohortsInput, setTargetCohortsInput] = useState('');
  const [targetLearnersInput, setTargetLearnersInput] = useState('');
  const [linkedStudyPlanId, setLinkedStudyPlanId] = useState('');
  const [linkedAssignmentId, setLinkedAssignmentId] = useState('');

  // Attachment draft state
  const [attachmentKind, setAttachmentKind] =
    useState<LiveSessionAttachmentKindClient>('resource');
  const [attachmentTitle, setAttachmentTitle] = useState('');
  const [attachmentReferenceId, setAttachmentReferenceId] = useState('');
  const [attachmentExternalUrl, setAttachmentExternalUrl] = useState('');

  // Recording publish draft state
  const [recordingTitle, setRecordingTitle] = useState('');
  const [recordingUrl, setRecordingUrl] = useState('');
  const [recordingDurationInput, setRecordingDurationInput] = useState('');
  const [recordingVisibility, setRecordingVisibility] = useState<
    Exclude<LiveRecordingVisibilityClient, 'revoked'>
  >('session_participants_only');

  // Attendance mark draft state
  const [markLearnerUserId, setMarkLearnerUserId] = useState('');
  const [markStatus, setMarkStatus] =
    useState<LiveAttendanceStatusClient>('attended');
  const [markDurationInput, setMarkDurationInput] = useState('1800');

  // Confirmation modal & progressive disclosure drawer state
  const [scheduleDrawerOpen, setScheduleDrawerOpen] = useState(false);
  const [attachmentDrawerOpen, setAttachmentDrawerOpen] = useState(false);
  const [recordingDrawerOpen, setRecordingDrawerOpen] = useState(false);
  const [markAttendanceDrawerOpen, setMarkAttendanceDrawerOpen] = useState(false);
  const [pendingCancelSession, setPendingCancelSession] =
    useState<LiveSessionSummaryClient | null>(null);
  const [pendingRevokeRecording, setPendingRevokeRecording] =
    useState<LiveRecordingRecordClient | null>(null);

  const filteredSessions = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return sessions.filter((entry) => {
      if (statusFilter !== 'all' && entry.session.status !== statusFilter) {
        return false;
      }
      if (
        scopeFilter !== 'all' &&
        entry.session.workspaceScope !== scopeFilter
      ) {
        return false;
      }
      if (!q) {
        return true;
      }
      return (
        entry.session.title.toLowerCase().includes(q) ||
        entry.session.description.toLowerCase().includes(q) ||
        entry.session.sessionKind.toLowerCase().includes(q) ||
        entry.session.id.toLowerCase().includes(q)
      );
    });
  }, [sessions, searchQuery, statusFilter, scopeFilter]);

  const hasActiveFilters =
    searchQuery.trim().length > 0 ||
    statusFilter !== 'all' ||
    scopeFilter !== 'all';

  const selectedIsHostOrStaff = useMemo(() => {
    if (!accessView) {
      return false;
    }
    const sess = accessView.session;
    if (
      sess.hostUserId === userId ||
      sess.coHostUserIds.includes(userId)
    ) {
      return true;
    }
    if (sess.workspaceScope === 'institution' && sess.institutionId) {
      const inst = institutions.find((i) => i.id === sess.institutionId);
      if (
        inst &&
        (inst.roles.includes('institution_admin') ||
          inst.roles.includes('teacher'))
      ) {
        return true;
      }
    }
    return false;
  }, [accessView, userId, institutions]);

  const accessModelOptions: readonly SelectOption[] = useMemo(() => {
    if (workspaceScope === 'institution') {
      return [
        {
          value: 'institution_targeted',
          label: LIVE_ACCESS_MODEL_LABELS.institution_targeted,
        },
      ];
    }
    return [
      { value: 'free_open', label: LIVE_ACCESS_MODEL_LABELS.free_open },
      { value: 'invite_only', label: LIVE_ACCESS_MODEL_LABELS.invite_only },
      {
        value: 'entitlement_required',
        label: LIVE_ACCESS_MODEL_LABELS.entitlement_required,
      },
    ];
  }, [workspaceScope]);

  const institutionOptions: readonly SelectOption[] = useMemo(
    () =>
      institutions.map((inst) => ({
        value: inst.id,
        label: `${inst.name} (${inst.roles.join(', ')})`,
      })),
    [institutions],
  );

  function resetFilters() {
    setSearchQuery('');
    setStatusFilter('all');
    setScopeFilter('all');
  }

  async function refreshDirectory(selectId?: string) {
    setIsRefreshing(true);
    setLoadError(null);
    try {
      const res = await fetch('/api/workspace/live/sessions', {
        method: 'GET',
        headers: { Accept: 'application/json' },
        cache: 'no-store',
      });
      const payload = (await res.json().catch(() => ({}))) as {
        sessions?: LiveSessionDirectoryItemClient[];
        providerConfigured?: boolean;
      } & ApiErrorPayload;
      if (!res.ok || !payload.sessions) {
        throw new Error(
          payload.error?.message ?? 'Unable to load live learning sessions.',
        );
      }
      setSessions(payload.sessions);
      if (typeof payload.providerConfigured === 'boolean') {
        setProviderConfigured(payload.providerConfigured);
      }
      const nextId =
        selectId ??
        (selectedSessionId &&
        payload.sessions.some((s) => s.session.id === selectedSessionId)
          ? selectedSessionId
          : (payload.sessions[0]?.session.id ?? ''));
      setSelectedSessionId(nextId);
      if (nextId) {
        await loadSessionAccessView(nextId);
      } else {
        setAccessView(null);
        setAttendanceSummary(null);
      }
    } catch (error) {
      const msg =
        error instanceof Error
          ? error.message
          : 'Unable to load live learning sessions.';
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

  async function loadSessionAccessView(sessionId: string) {
    if (!sessionId) {
      return;
    }
    setIsLoadingAccessView(true);
    setLoadError(null);
    try {
      const res = await fetch(
        `/api/workspace/live/sessions?sessionId=${encodeURIComponent(sessionId)}`,
        {
          method: 'GET',
          headers: { Accept: 'application/json' },
          cache: 'no-store',
        },
      );
      const payload = (await res.json().catch(() => ({}))) as {
        accessView?: LiveSessionAccessViewClient;
        providerConfigured?: boolean;
      } & ApiErrorPayload;
      if (!res.ok || !payload.accessView) {
        throw new Error(
          payload.error?.message ?? 'Unable to inspect live session access.',
        );
      }
      setAccessView(payload.accessView);
      setSelectedSessionId(sessionId);
      if (typeof payload.providerConfigured === 'boolean') {
        setProviderConfigured(payload.providerConfigured);
      }
    } catch (error) {
      const msg =
        error instanceof Error
          ? error.message
          : 'Unable to inspect live session access.';
      setLoadError(msg);
    } finally {
      setIsLoadingAccessView(false);
    }
  }

  async function loadAttendanceSummary(sessionId: string) {
    if (!sessionId) {
      return;
    }
    setIsLoadingAttendance(true);
    setActionError(null);
    try {
      const res = await fetch(
        `/api/workspace/live/attendance?sessionId=${encodeURIComponent(sessionId)}`,
        {
          method: 'GET',
          headers: { Accept: 'application/json' },
          cache: 'no-store',
        },
      );
      const payload = (await res.json().catch(() => ({}))) as {
        summary?: LiveSessionAttendanceSummaryClient;
      } & ApiErrorPayload;
      if (!res.ok || !payload.summary) {
        throw new Error(
          payload.error?.message ??
            'Unable to load live session attendance summary.',
        );
      }
      setAttendanceSummary(payload.summary);
      setRetryAction(null);
    } catch (error) {
      const msg =
        error instanceof Error
          ? error.message
          : 'Unable to load attendance summary.';
      setActionError(msg);
      setRetryAction(() => () => void loadAttendanceSummary(sessionId));
    } finally {
      setIsLoadingAttendance(false);
    }
  }

  async function handleJoinSession(sessionId: string) {
    setIsJoining(true);
    setActionError(null);
    try {
      const res = await fetch('/api/workspace/live/attendance', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          [CSRF_HEADER_NAME]: CSRF_HEADER_VALUE,
        },
        body: JSON.stringify({
          action: 'join',
          sessionId,
        }),
      });
      const payload = (await res.json().catch(() => ({}))) as {
        attendance?: LiveAttendanceRecordClient;
        accessView?: LiveSessionAccessViewClient;
      } & ApiErrorPayload;
      if (!res.ok || !payload.accessView) {
        throw new Error(
          payload.error?.message ?? 'Unable to join live session.',
        );
      }
      setAccessView(payload.accessView);
      setRetryAction(null);
      pushToast({
        variant: 'success',
        title: 'Attendance recorded',
        description:
          'Your join was recorded. Open the verified HTTPS session room link below.',
      });
    } catch (error) {
      const msg =
        error instanceof Error ? error.message : 'Unable to join live session.';
      setActionError(msg);
      setRetryAction(() => () => void handleJoinSession(sessionId));
      pushToast({
        variant: 'danger',
        title: 'Join blocked',
        description: msg,
      });
    } finally {
      setIsJoining(false);
    }
  }

  async function handleCreateSession(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (isSubmittingSession) {
      return;
    }

    setActionError(null);
    setIsSubmittingSession(true);
    try {
      const parsedMax =
        maxParticipantsInput.trim().length > 0
          ? Number.parseInt(maxParticipantsInput.trim(), 10)
          : null;

      const res = await fetch('/api/workspace/live/sessions', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          [CSRF_HEADER_NAME]: CSRF_HEADER_VALUE,
        },
        body: JSON.stringify({
          action: 'create_session',
          workspaceScope,
          institutionId: workspaceScope === 'institution' ? institutionId : null,
          title: sessionTitle.trim(),
          description: sessionDescription.trim(),
          sessionKind,
          provisioningMode,
          externalJoinUrl:
            provisioningMode === 'external_https_link'
              ? externalJoinUrl.trim()
              : null,
          scheduledStartAt: scheduledStartAt.trim(),
          scheduledEndAt: scheduledEndAt.trim(),
          timezone: timezone.trim(),
          maxParticipants: Number.isNaN(parsedMax) ? null : parsedMax,
          accessModel:
            workspaceScope === 'institution'
              ? 'institution_targeted'
              : accessModel,
          targetCohortIds:
            workspaceScope === 'institution'
              ? parseCommaList(targetCohortsInput)
              : [],
          targetLearnerUserIds: parseCommaList(targetLearnersInput),
          linkedStudyPlanId: linkedStudyPlanId.trim() || null,
          linkedAssignmentId: linkedAssignmentId.trim() || null,
        }),
      });
      const payload = (await res.json().catch(() => ({}))) as {
        session?: LiveSessionSummaryClient;
      } & ApiErrorPayload;
      if (!res.ok || !payload.session) {
        throw new Error(
          payload.error?.message ?? 'Unable to schedule live session.',
        );
      }

      const createdId = payload.session.id;
      setSessionTitle('');
      setSessionDescription('');
      setExternalJoinUrl('');
      setMaxParticipantsInput('');
      setTargetCohortsInput('');
      setTargetLearnersInput('');
      setLinkedStudyPlanId('');
      setLinkedAssignmentId('');
      setScheduleDrawerOpen(false);
      pushToast({
        variant: 'success',
        title: 'Live session scheduled',
        description: `Created "${payload.session.title}". Personal learner plans remain untouched.`,
      });
      await refreshDirectory(createdId);
      setActiveTab('sessions');
    } catch (error) {
      const msg =
        error instanceof Error
          ? error.message
          : 'Unable to schedule live session.';
      setActionError(msg);
      pushToast({
        variant: 'danger',
        title: 'Scheduling failed',
        description: msg,
      });
    } finally {
      setIsSubmittingSession(false);
    }
  }

  async function handleTransitionStatus(
    sessionId: string,
    nextStatus: 'live' | 'ended' | 'cancelled',
  ) {
    setIsTransitioningStatus(true);
    setActionError(null);
    try {
      const res = await fetch('/api/workspace/live/sessions', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          [CSRF_HEADER_NAME]: CSRF_HEADER_VALUE,
        },
        body: JSON.stringify({
          action: 'transition_status',
          sessionId,
          nextStatus,
        }),
      });
      const payload = (await res.json().catch(() => ({}))) as {
        session?: LiveSessionSummaryClient;
      } & ApiErrorPayload;
      if (!res.ok || !payload.session) {
        throw new Error(
          payload.error?.message ?? 'Unable to update live session status.',
        );
      }
      setPendingCancelSession(null);
      setRetryAction(null);
      pushToast({
        variant: 'success',
        title: 'Session status updated',
        description: `Session is now ${LIVE_SESSION_STATUS_LABELS[payload.session.status]}.`,
      });
      await refreshDirectory(sessionId);
    } catch (error) {
      const msg =
        error instanceof Error
          ? error.message
          : 'Unable to update live session status.';
      setActionError(msg);
      setRetryAction(
        () => () => void handleTransitionStatus(sessionId, nextStatus),
      );
      pushToast({
        variant: 'danger',
        title: 'Status update failed',
        description: msg,
      });
    } finally {
      setIsTransitioningStatus(false);
    }
  }

  async function handleAddAttachment(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!selectedSessionId || isAddingAttachment) {
      return;
    }
    setActionError(null);
    setIsAddingAttachment(true);
    try {
      const res = await fetch('/api/workspace/live/sessions', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          [CSRF_HEADER_NAME]: CSRF_HEADER_VALUE,
        },
        body: JSON.stringify({
          action: 'add_attachment',
          sessionId: selectedSessionId,
          kind: attachmentKind,
          title: attachmentTitle.trim(),
          referenceId: attachmentReferenceId.trim() || null,
          externalUrl: attachmentExternalUrl.trim() || null,
        }),
      });
      const payload = (await res.json().catch(() => ({}))) as {
        attachment?: LiveSessionAttachmentRecordClient;
      } & ApiErrorPayload;
      if (!res.ok || !payload.attachment) {
        throw new Error(
          payload.error?.message ?? 'Unable to add session attachment.',
        );
      }
      setAttachmentTitle('');
      setAttachmentReferenceId('');
      setAttachmentExternalUrl('');
      setAttachmentDrawerOpen(false);
      pushToast({
        variant: 'success',
        title: 'Attachment added',
        description: `Linked "${payload.attachment.title}" to this session.`,
      });
      await loadSessionAccessView(selectedSessionId);
    } catch (error) {
      const msg =
        error instanceof Error
          ? error.message
          : 'Unable to add session attachment.';
      setActionError(msg);
    } finally {
      setIsAddingAttachment(false);
    }
  }

  async function handlePublishRecording(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!selectedSessionId || isPublishingRecording) {
      return;
    }
    setActionError(null);
    setIsPublishingRecording(true);
    try {
      const parsedDuration =
        recordingDurationInput.trim().length > 0
          ? Number.parseInt(recordingDurationInput.trim(), 10)
          : null;

      const res = await fetch('/api/workspace/live/recordings', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          [CSRF_HEADER_NAME]: CSRF_HEADER_VALUE,
        },
        body: JSON.stringify({
          action: 'publish_recording',
          sessionId: selectedSessionId,
          title: recordingTitle.trim(),
          recordingUrl: recordingUrl.trim(),
          durationSeconds: Number.isNaN(parsedDuration) ? null : parsedDuration,
          visibility: recordingVisibility,
        }),
      });
      const payload = (await res.json().catch(() => ({}))) as {
        recording?: LiveRecordingRecordClient;
      } & ApiErrorPayload;
      if (!res.ok || !payload.recording) {
        throw new Error(
          payload.error?.message ?? 'Unable to publish session recording.',
        );
      }
      setRecordingTitle('');
      setRecordingUrl('');
      setRecordingDurationInput('');
      setRecordingDrawerOpen(false);
      pushToast({
        variant: 'success',
        title: 'Recording published',
        description:
          'Recording is gated according to its configured visibility and ADR-0009 entitlements.',
      });
      await loadSessionAccessView(selectedSessionId);
    } catch (error) {
      const msg =
        error instanceof Error
          ? error.message
          : 'Unable to publish session recording.';
      setActionError(msg);
    } finally {
      setIsPublishingRecording(false);
    }
  }

  async function handleRevokeRecording(recording: LiveRecordingRecordClient) {
    if (isRevokingRecording) {
      return;
    }
    setActionError(null);
    setIsRevokingRecording(true);
    try {
      const res = await fetch('/api/workspace/live/recordings', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          [CSRF_HEADER_NAME]: CSRF_HEADER_VALUE,
        },
        body: JSON.stringify({
          action: 'revoke_recording',
          sessionId: recording.sessionId,
          recordingId: recording.id,
        }),
      });
      const payload = (await res.json().catch(() => ({}))) as {
        recording?: LiveRecordingRecordClient;
      } & ApiErrorPayload;
      if (!res.ok || !payload.recording) {
        throw new Error(
          payload.error?.message ?? 'Unable to revoke recording.',
        );
      }
      setPendingRevokeRecording(null);
      setRetryAction(null);
      pushToast({
        variant: 'success',
        title: 'Recording revoked',
        description: 'Playback access has been removed immediately.',
      });
      await loadSessionAccessView(recording.sessionId);
    } catch (error) {
      const msg =
        error instanceof Error ? error.message : 'Unable to revoke recording.';
      setActionError(msg);
      setRetryAction(() => () => void handleRevokeRecording(recording));
    } finally {
      setIsRevokingRecording(false);
    }
  }

  async function handleMarkAttendance(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!selectedSessionId || isMarkingAttendance) {
      return;
    }
    setActionError(null);
    setIsMarkingAttendance(true);
    try {
      const parsedDuration =
        markDurationInput.trim().length > 0
          ? Number.parseInt(markDurationInput.trim(), 10)
          : 0;
      const res = await fetch('/api/workspace/live/attendance', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          [CSRF_HEADER_NAME]: CSRF_HEADER_VALUE,
        },
        body: JSON.stringify({
          action: 'mark_attendance',
          sessionId: selectedSessionId,
          learnerUserId: markLearnerUserId.trim(),
          status: markStatus,
          durationSeconds: Number.isNaN(parsedDuration) ? 0 : parsedDuration,
        }),
      });
      const payload = (await res.json().catch(() => ({}))) as {
        attendance?: LiveAttendanceRecordClient;
      } & ApiErrorPayload;
      if (!res.ok || !payload.attendance) {
        throw new Error(
          payload.error?.message ?? 'Unable to mark learner attendance.',
        );
      }
      setMarkLearnerUserId('');
      setMarkAttendanceDrawerOpen(false);
      pushToast({
        variant: 'success',
        title: 'Attendance updated',
        description: `Marked ${payload.attendance.learnerUserId} as ${LIVE_ATTENDANCE_STATUS_LABELS[payload.attendance.status]}.`,
      });
      await loadAttendanceSummary(selectedSessionId);
    } catch (error) {
      const msg =
        error instanceof Error
          ? error.message
          : 'Unable to mark learner attendance.';
      setActionError(msg);
    } finally {
      setIsMarkingAttendance(false);
    }
  }

  if (!persistenceConfigured) {
    return (
      <div className="mx-auto w-full max-w-6xl space-y-6 px-4 py-8 sm:px-6">
        <StateSurface
          variant="empty"
          badgeLabel="Persistence setup needed"
          title="Live Learning persistence is not configured"
          description="Configure Firebase Admin credentials and Firestore to schedule, join, and manage live classes, attendance, and gated session recordings."
          actionLabel="Open Account & Preferences"
          actionHref="/app/account"
          secondaryActionLabel="Back to Learner Overview"
          secondaryActionHref="/app"
        />
      </div>
    );
  }

  const sessionsTabContent = (
    <div className="space-y-6">
      <div className="rounded-xl border border-[var(--color-border)] bg-[var(--color-surface)] p-4 shadow-[var(--shadow-sm)] sm:p-5">
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
          <Input
            label="Search sessions"
            name="liveSessionSearch"
            placeholder="Title, topic, kind, or session ID"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
          />
          <Select
            label="Status"
            name="liveStatusFilter"
            options={STATUS_FILTER_OPTIONS}
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value)}
          />
          <Select
            label="Workspace scope"
            name="liveScopeFilter"
            options={SCOPE_FILTER_OPTIONS}
            value={scopeFilter}
            onChange={(e) => setScopeFilter(e.target.value)}
          />
          <div className="flex items-end gap-2">
            {hasActiveFilters ? (
              <Button variant="secondary" onClick={resetFilters}>
                Reset filters
              </Button>
            ) : null}
            <Button
              variant="secondary"
              isLoading={isRefreshing}
              loadingLabel="Refreshing..."
              onClick={() => void refreshDirectory()}
            >
              <RefreshCw className="h-4 w-4 shrink-0" aria-hidden="true" />
              <span>Refresh</span>
            </Button>
          </div>
        </div>
      </div>

      {sessions.length === 0 ? (
        <StateSurface
          variant="empty"
          badgeLabel="No live sessions"
          title="No live learning sessions available yet"
          description="Schedule a personal study room or institutional cohort class in Host & Schedule Studio, or explore institutional cohorts and community discovery."
          actionLabel="Open Host Studio"
          onAction={() => setActiveTab('host')}
          secondaryActionLabel="Discover Community"
          secondaryActionHref="/app/discover"
        />
      ) : filteredSessions.length === 0 ? (
        <StateSurface
          variant="empty"
          badgeLabel="No matching sessions"
          title="No live sessions match your current filters"
          description="Clear search terms or status/scope filters to view all authorised sessions."
          actionLabel="Reset filters"
          onAction={resetFilters}
        />
      ) : (
        <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.4fr)]">
          <section
            aria-labelledby="live-directory-heading"
            className="space-y-3 rounded-xl border border-[var(--color-border)] bg-[var(--color-surface)] p-4 shadow-[var(--shadow-sm)] sm:p-5"
          >
            <div className="flex items-center justify-between gap-2">
              <h2
                id="live-directory-heading"
                className="text-base font-semibold text-[var(--color-text)]"
              >
                Authorised Sessions ({filteredSessions.length})
              </h2>
            </div>

            <ul className="space-y-2.5">
              {filteredSessions.map((item) => {
                const isSelected = item.session.id === selectedSessionId;
                return (
                  <li key={item.session.id}>
                    <button
                      type="button"
                      onClick={() => void loadSessionAccessView(item.session.id)}
                      aria-current={isSelected ? 'true' : undefined}
                      className={cn(
                        'w-full rounded-[var(--radius-md)] border p-3.5 text-left transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--color-focus)]',
                        isSelected
                          ? 'border-[var(--color-brand-primary)] bg-[var(--color-brand-primary-subtle)]'
                          : 'border-[var(--color-border)] bg-[var(--color-surface-raised)] hover:bg-[var(--color-surface)]',
                      )}
                    >
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <span className="text-sm font-semibold text-[var(--color-text)]">
                          {item.session.title}
                        </span>
                        {renderStatusBadge(item.session.status)}
                      </div>
                      <p className="mt-1 text-xs text-[var(--color-text-muted)]">
                        {LIVE_SESSION_KIND_LABELS[item.session.sessionKind]} ·{' '}
                        {item.session.workspaceScope === 'institution'
                          ? 'Institution'
                          : 'Personal'}{' '}
                        · {formatIsoWindow(item.session.scheduledStartAt)} (
                        {item.session.timezone})
                      </p>
                      <div className="mt-2 flex flex-wrap items-center gap-2">
                        {renderAccessBadge(item.canJoin, item.accessReason)}
                        <span className="text-xs text-[var(--color-text-muted)] tabular-nums">
                          {item.recordingsCount} recording(s) ·{' '}
                          {item.attachmentsCount} attachment(s)
                        </span>
                      </div>
                    </button>
                  </li>
                );
              })}
            </ul>
          </section>

          <section
            aria-labelledby="live-detail-heading"
            className="space-y-4 rounded-xl border border-[var(--color-border)] bg-[var(--color-surface)] p-4 shadow-[var(--shadow-sm)] sm:p-5"
          >
            {isLoadingAccessView ? (
              <p className="text-sm text-[var(--color-text-muted)]">
                Evaluating session access and entitlements...
              </p>
            ) : !accessView ? (
              <StateSurface
                compact
                variant="empty"
                badgeLabel="Select a session"
                title="Choose a live session to inspect join access and recordings"
                description="Join links and recordings are strictly resolved per session after verifying targeting and ADR-0009 entitlements."
              />
            ) : (
              <>
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div className="min-w-0 space-y-1">
                    <h2
                      id="live-detail-heading"
                      className="text-lg font-semibold text-[var(--color-text)]"
                    >
                      {accessView.session.title}
                    </h2>
                    <p className="text-xs text-[var(--color-text-muted)]">
                      {LIVE_SESSION_KIND_LABELS[accessView.session.sessionKind]}{' '}
                      ·{' '}
                      {
                        LIVE_ACCESS_MODEL_LABELS[
                          accessView.session.accessModel
                        ]
                      }{' '}
                      · {formatIsoWindow(accessView.session.scheduledStartAt)} –{' '}
                      {formatIsoWindow(accessView.session.scheduledEndAt)} (
                      {accessView.session.timezone})
                    </p>
                  </div>
                  <div className="flex flex-wrap items-center gap-2">
                    {renderStatusBadge(accessView.session.status)}
                    {renderAccessBadge(
                      accessView.canJoin,
                      accessView.accessReason,
                    )}
                  </div>
                </div>

                {accessView.session.description ? (
                  <p className="text-sm leading-6 text-[var(--color-text-muted)]">
                    {accessView.session.description}
                  </p>
                ) : null}

                <div
                  role="note"
                  className="flex items-start gap-2.5 rounded-lg border border-[var(--color-border)] bg-[var(--color-surface-raised)] p-3 text-xs text-[var(--color-text-muted)]"
                >
                  <ShieldCheck
                    className="mt-0.5 h-4 w-4 shrink-0 text-[var(--color-brand-secondary-ink)]"
                    aria-hidden="true"
                  />
                  <div>
                    <p className="font-semibold text-[var(--color-text)]">
                      Personal Study Plans Never Overwritten
                    </p>
                    <p className="mt-0.5">
                      {accessView.personalScheduleBoundaryNote}
                    </p>
                  </div>
                </div>

                {/* Join Controls */}
                <div className="rounded-lg border border-[var(--color-border)] bg-[var(--color-surface-raised)] p-4">
                  <div className="flex flex-wrap items-center justify-between gap-3">
                    <div className="space-y-0.5">
                      <p className="text-sm font-semibold text-[var(--color-text)]">
                        Session Room Access
                      </p>
                      <p className="text-xs text-[var(--color-text-muted)]">
                        Access code:{' '}
                        <code className="font-mono text-[var(--color-text)]">
                          {accessView.accessReason}
                        </code>
                        {accessView.session.maxParticipants !== null
                          ? ` · Capacity: ${accessView.session.maxParticipants}`
                          : ''}
                      </p>
                    </div>

                    <div className="flex flex-wrap items-center gap-2">
                      {accessView.canJoin &&
                      accessView.session.status === 'live' ? (
                        <Button
                          variant="primary"
                          isLoading={isJoining}
                          loadingLabel="Joining..."
                          onClick={() =>
                            void handleJoinSession(accessView.session.id)
                          }
                        >
                          <Video className="h-4 w-4 shrink-0" aria-hidden="true" />
                          <span>Join Live Session</span>
                        </Button>
                      ) : null}

                      {accessView.canJoin &&
                      (accessView.session.status === 'scheduled' ||
                        accessView.session.status === 'live') &&
                      isSafeHttpsHref(accessView.joinUrl) ? (
                        <a
                          href={accessView.joinUrl}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="inline-flex min-h-11 items-center gap-1.5 rounded-[var(--radius-md)] border border-[var(--color-border)] bg-[var(--color-surface)] px-3.5 py-2 text-xs font-semibold text-[var(--color-text)] transition-colors hover:bg-[var(--color-brand-primary-subtle)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--color-focus)]"
                        >
                          <ExternalLink
                            className="h-3.5 w-3.5 shrink-0"
                            aria-hidden="true"
                          />
                          <span>Open Verified Room URL</span>
                        </a>
                      ) : (
                        <span className="inline-flex items-center gap-1.5 text-xs font-medium text-[var(--color-text-muted)]">
                          <Lock className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                          <span>
                            {accessView.session.status === 'ended' ||
                            accessView.session.status === 'cancelled'
                              ? 'Room link closed'
                              : 'Room link withheld until authorised'}
                          </span>
                        </span>
                      )}
                    </div>
                  </div>

                  {accessView.myAttendance ? (
                    <div className="mt-2.5 flex flex-wrap items-center gap-2 text-xs text-[var(--color-text-muted)]">
                      <span>Your attendance:</span>
                      {renderAttendanceStatusBadge(
                        accessView.myAttendance.status,
                      )}
                      <span>
                        (duration:{' '}
                        {formatDurationSeconds(
                          accessView.myAttendance.durationSeconds,
                        )}
                        )
                      </span>
                    </div>
                  ) : null}
                </div>

                {/* Attachments */}
                <div className="space-y-2">
                  <h3 className="flex items-center gap-1.5 text-sm font-semibold text-[var(--color-text)]">
                    <Paperclip className="h-4 w-4 shrink-0" aria-hidden="true" />
                    <span>
                      Session Attachments ({accessView.attachments.length})
                    </span>
                  </h3>
                  {accessView.attachments.length === 0 ? (
                    <StateSurface
                      compact
                      variant="empty"
                      badgeLabel="No attachments"
                      title="No study attachments linked to this session yet"
                      description="Hosts can link study notes, resources, assignments, or practice references from Host & Schedule Studio."
                      actionLabel={
                        selectedIsHostOrStaff
                          ? 'Open Host Studio'
                          : 'View Assignments'
                      }
                      onAction={
                        selectedIsHostOrStaff
                          ? () => setActiveTab('host')
                          : undefined
                      }
                      actionHref={
                        selectedIsHostOrStaff ? undefined : '/app/assignments'
                      }
                    />
                  ) : (
                    <ul className="divide-y divide-[var(--color-divider)] rounded-lg border border-[var(--color-border)] bg-[var(--color-surface-raised)]">
                      {accessView.attachments.map((att) => (
                        <li
                          key={att.id}
                          className="flex flex-wrap items-center justify-between gap-2 p-3 text-xs"
                        >
                          <div className="min-w-0">
                            <p className="font-medium text-[var(--color-text)]">
                              {att.title}
                            </p>
                            <p className="text-[var(--color-text-muted)]">
                              {LIVE_ATTACHMENT_KIND_LABELS[att.kind]}
                              {att.referenceId
                                ? ` · Ref: ${att.referenceId}`
                                : ''}
                            </p>
                          </div>
                          {isSafeHttpsHref(att.externalUrl) ? (
                            <a
                              href={att.externalUrl}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="inline-flex min-h-11 items-center gap-1 rounded-[var(--radius-md)] border border-[var(--color-border)] bg-[var(--color-surface)] px-3 py-1.5 font-medium text-[var(--color-text)] hover:bg-[var(--color-brand-primary-subtle)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--color-focus)]"
                            >
                              <FileText
                                className="h-3.5 w-3.5 shrink-0"
                                aria-hidden="true"
                              />
                              <span>Open</span>
                            </a>
                          ) : null}
                        </li>
                      ))}
                    </ul>
                  )}
                </div>

                {/* Recordings */}
                <div className="space-y-2">
                  <h3 className="flex items-center gap-1.5 text-sm font-semibold text-[var(--color-text)]">
                    <Film className="h-4 w-4 shrink-0" aria-hidden="true" />
                    <span>
                      Session Recordings ({accessView.recordings.length})
                    </span>
                  </h3>
                  {accessView.recordings.length === 0 ? (
                    <StateSurface
                      compact
                      variant="empty"
                      badgeLabel="No recordings"
                      title="No authorised recordings available for this session"
                      description="Recordings appear only after a host publishes an HTTPS replay link and your targeting or ADR-0009 entitlement passes."
                      actionLabel={
                        selectedIsHostOrStaff
                          ? 'Publish Recording'
                          : 'Explore Discover'
                      }
                      onAction={
                        selectedIsHostOrStaff
                          ? () => setActiveTab('host')
                          : undefined
                      }
                      actionHref={
                        selectedIsHostOrStaff ? undefined : '/app/discover'
                      }
                    />
                  ) : (
                    <ul className="divide-y divide-[var(--color-divider)] rounded-lg border border-[var(--color-border)] bg-[var(--color-surface-raised)]">
                      {accessView.recordings.map((rec) => (
                        <li
                          key={rec.id}
                          className="flex flex-wrap items-center justify-between gap-2 p-3 text-xs"
                        >
                          <div className="min-w-0">
                            <p className="font-medium text-[var(--color-text)]">
                              {rec.title}
                            </p>
                            <p className="text-[var(--color-text-muted)]">
                              Visibility: {rec.visibility} · Duration:{' '}
                              {formatDurationSeconds(rec.durationSeconds)}
                            </p>
                          </div>
                          <div className="flex flex-wrap items-center gap-2">
                            {isSafeHttpsHref(rec.recordingUrl) ? (
                              <a
                                href={rec.recordingUrl}
                                target="_blank"
                                rel="noopener noreferrer"
                                className="inline-flex min-h-11 items-center gap-1 rounded-[var(--radius-md)] border border-[var(--color-border)] bg-[var(--color-surface)] px-3 py-1.5 font-medium text-[var(--color-text)] hover:bg-[var(--color-brand-primary-subtle)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--color-focus)]"
                              >
                                <Play
                                  className="h-3.5 w-3.5 shrink-0"
                                  aria-hidden="true"
                                />
                                <span>Watch Recording</span>
                              </a>
                            ) : null}
                            {selectedIsHostOrStaff ? (
                              <Button
                                size="sm"
                                variant="danger"
                                onClick={() => setPendingRevokeRecording(rec)}
                              >
                                <Trash2
                                  className="h-3.5 w-3.5 shrink-0"
                                  aria-hidden="true"
                                />
                                <span>Revoke</span>
                              </Button>
                            ) : null}
                          </div>
                        </li>
                      ))}
                    </ul>
                  )}
                </div>
              </>
            )}
          </section>
        </div>
      )}
    </div>
  );

  const hostTabContent = (
    <div className="space-y-6">
      <section
        aria-labelledby="schedule-live-session-heading"
        className="flex flex-wrap items-center justify-between gap-4 rounded-xl border border-[var(--color-border)] bg-[var(--color-surface)] p-5 shadow-[var(--shadow-sm)]"
      >
        <div className="min-w-0 flex-1">
          <h2
            id="schedule-live-session-heading"
            className="text-base font-semibold text-[var(--color-text)]"
          >
            Schedule New Live Session
          </h2>
          <p className="mt-1 text-xs text-[var(--color-text-muted)]">
            Create a personal study room or a selectively targeted institutional
            class. Institutional sessions require explicit target cohorts or
            learners and never overwrite personal learner study plans.
          </p>
        </div>
        <Button
          type="button"
          variant="primary"
          onClick={() => setScheduleDrawerOpen(true)}
        >
          <Plus className="h-4 w-4 shrink-0" aria-hidden="true" />
          <span>Schedule Live Session</span>
        </Button>
      </section>

      {accessView && selectedIsHostOrStaff ? (
        <div className="grid gap-6 lg:grid-cols-2">
          <section
            aria-labelledby="host-lifecycle-heading"
            className="space-y-4 rounded-xl border border-[var(--color-border)] bg-[var(--color-surface)] p-5 shadow-[var(--shadow-sm)]"
          >
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h3
                id="host-lifecycle-heading"
                className="text-base font-semibold text-[var(--color-text)]"
              >
                Lifecycle Controls: {accessView.session.title}
              </h3>
              {renderStatusBadge(accessView.session.status)}
            </div>
            <p className="text-xs text-[var(--color-text-muted)]">
              Window: {formatIsoWindow(accessView.session.scheduledStartAt)} –{' '}
              {formatIsoWindow(accessView.session.scheduledEndAt)} ({accessView.session.timezone})
            </p>
            <div className="flex flex-wrap items-center gap-2">
              {accessView.session.status === 'scheduled' ? (
                <Button
                  variant="primary"
                  isLoading={isTransitioningStatus}
                  loadingLabel="Starting..."
                  onClick={() =>
                    void handleTransitionStatus(accessView.session.id, 'live')
                  }
                >
                  <Play className="h-4 w-4 shrink-0" aria-hidden="true" />
                  <span>Start Live</span>
                </Button>
              ) : null}
              {accessView.session.status === 'live' ? (
                <Button
                  variant="secondary"
                  isLoading={isTransitioningStatus}
                  loadingLabel="Ending..."
                  onClick={() =>
                    void handleTransitionStatus(accessView.session.id, 'ended')
                  }
                >
                  <Square className="h-4 w-4 shrink-0" aria-hidden="true" />
                  <span>End Session</span>
                </Button>
              ) : null}
              {accessView.session.status === 'scheduled' ||
              accessView.session.status === 'live' ? (
                <Button
                  variant="danger"
                  disabled={isTransitioningStatus}
                  onClick={() => setPendingCancelSession(accessView.session)}
                >
                  <XCircle className="h-4 w-4 shrink-0" aria-hidden="true" />
                  <span>Cancel Session</span>
                </Button>
              ) : (
                <p className="text-xs text-[var(--color-text-muted)]">
                  This session is in a terminal state (
                  {LIVE_SESSION_STATUS_LABELS[accessView.session.status]}).
                </p>
              )}
              <Button
                type="button"
                size="sm"
                variant="secondary"
                onClick={() => setAttachmentDrawerOpen(true)}
              >
                <Paperclip className="h-4 w-4 shrink-0" aria-hidden="true" />
                <span>Add Attachment</span>
              </Button>
            </div>
          </section>

          <section
            aria-labelledby="host-recording-heading"
            className="space-y-4 rounded-xl border border-[var(--color-border)] bg-[var(--color-surface)] p-5 shadow-[var(--shadow-sm)]"
          >
            <div className="flex flex-wrap items-start justify-between gap-3">
              <div className="min-w-0 flex-1">
                <h3
                  id="host-recording-heading"
                  className="text-base font-semibold text-[var(--color-text)]"
                >
                  Publish Session Recording
                </h3>
                <p className="mt-1 text-xs text-[var(--color-text-muted)]">
                  Recordings require an HTTPS URL and enforce participant,
                  institutional, or ADR-0009 entitlement gating. Revoking a
                  recording immediately removes playback access.
                </p>
              </div>
              <Button
                type="button"
                variant="primary"
                size="sm"
                onClick={() => setRecordingDrawerOpen(true)}
              >
                <Film className="h-4 w-4 shrink-0" aria-hidden="true" />
                <span>Publish Recording</span>
              </Button>
            </div>

            {accessView.recordings.length > 0 ? (
              <ul className="divide-y divide-[var(--color-divider)] rounded-lg border border-[var(--color-border)] bg-[var(--color-surface-raised)]">
                {accessView.recordings.map((rec) => (
                  <li
                    key={rec.id}
                    className="flex flex-wrap items-center justify-between gap-2 p-3 text-xs"
                  >
                    <div className="min-w-0">
                      <p className="font-medium text-[var(--color-text)]">
                        {rec.title}
                      </p>
                      <p className="text-[var(--color-text-muted)]">
                        Visibility: {rec.visibility} · Duration:{' '}
                        {formatDurationSeconds(rec.durationSeconds)}
                      </p>
                    </div>
                    <Button
                      size="sm"
                      variant="danger"
                      onClick={() => setPendingRevokeRecording(rec)}
                    >
                      <Trash2 className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                      <span>Revoke</span>
                    </Button>
                  </li>
                ))}
              </ul>
            ) : (
              <p className="text-xs text-[var(--color-text-muted)]">
                No recordings published for this session yet.
              </p>
            )}
          </section>
        </div>
      ) : null}
    </div>
  );

  const attendanceTabContent = (
    <div className="space-y-6">
      <section
        aria-labelledby="attendance-summary-heading"
        className="space-y-4 rounded-xl border border-[var(--color-border)] bg-[var(--color-surface)] p-5 shadow-[var(--shadow-sm)]"
      >
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2
              id="attendance-summary-heading"
              className="text-base font-semibold text-[var(--color-text)]"
            >
              Attendance &amp; Host Zero-PII Summary
            </h2>
            <p className="mt-0.5 text-xs text-[var(--color-text-muted)]">
              Host, co-host, and authorised institutional staff can inspect
              live participation metrics and mark learner attendance.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            {selectedSessionId && selectedIsHostOrStaff ? (
              <Button
                type="button"
                size="sm"
                variant="primary"
                onClick={() => setMarkAttendanceDrawerOpen(true)}
              >
                <ClipboardCheck className="h-4 w-4 shrink-0" aria-hidden="true" />
                <span>Mark Learner Attendance</span>
              </Button>
            ) : null}
            {selectedSessionId ? (
              <Button
                size="sm"
                variant="secondary"
                isLoading={isLoadingAttendance}
                loadingLabel="Loading..."
                onClick={() => void loadAttendanceSummary(selectedSessionId)}
              >
                <RefreshCw className="h-4 w-4 shrink-0" aria-hidden="true" />
                <span>Load Summary</span>
              </Button>
            ) : null}
          </div>
        </div>

        {!selectedSessionId ? (
          <StateSurface
            compact
            variant="empty"
            badgeLabel="No session selected"
            title="Select a live session first"
            description="Choose a session from the Sessions tab to inspect host attendance metrics or mark learner attendance."
            actionLabel="Go to Sessions"
            onAction={() => setActiveTab('sessions')}
          />
        ) : !attendanceSummary ? (
          <StateSurface
            compact
            variant="empty"
            badgeLabel="Summary not loaded"
            title="Load host attendance summary"
            description="Only the session host, co-host, or authorised institutional staff can read session attendance summaries."
            actionLabel="Load Summary"
            onAction={() => void loadAttendanceSummary(selectedSessionId)}
          />
        ) : (
          <div className="space-y-4">
            <div
              role="note"
              className="flex items-start gap-2.5 rounded-lg border border-[var(--color-border)] bg-[var(--color-surface-raised)] p-3 text-xs text-[var(--color-text-muted)]"
            >
              <ShieldCheck
                className="mt-0.5 h-4 w-4 shrink-0 text-[var(--color-brand-secondary-ink)]"
                aria-hidden="true"
              />
              <span>{attendanceSummary.boundaryNotice}</span>
            </div>

            <div className="grid gap-3 sm:grid-cols-3 lg:grid-cols-6">
              <div className="rounded-lg border border-[var(--color-border)] bg-[var(--color-surface-raised)] p-3">
                <p className="text-xs text-[var(--color-text-muted)]">
                  Targeted / Reg.
                </p>
                <p className="mt-1 text-lg font-semibold text-[var(--color-text)] tabular-nums">
                  {attendanceSummary.targetedOrRegisteredCount}
                </p>
              </div>
              <div className="rounded-lg border border-[var(--color-border)] bg-[var(--color-surface-raised)] p-3">
                <p className="text-xs text-[var(--color-text-muted)]">Joined</p>
                <p className="mt-1 text-lg font-semibold text-[var(--color-text)] tabular-nums">
                  {attendanceSummary.joinedCount}
                </p>
              </div>
              <div className="rounded-lg border border-[var(--color-border)] bg-[var(--color-surface-raised)] p-3">
                <p className="text-xs text-[var(--color-text-muted)]">
                  Attended
                </p>
                <p className="mt-1 text-lg font-semibold text-[var(--color-text)] tabular-nums">
                  {attendanceSummary.attendedCount}
                </p>
              </div>
              <div className="rounded-lg border border-[var(--color-border)] bg-[var(--color-surface-raised)] p-3">
                <p className="text-xs text-[var(--color-text-muted)]">Absent</p>
                <p className="mt-1 text-lg font-semibold text-[var(--color-text)] tabular-nums">
                  {attendanceSummary.absentCount}
                </p>
              </div>
              <div className="rounded-lg border border-[var(--color-border)] bg-[var(--color-surface-raised)] p-3">
                <p className="text-xs text-[var(--color-text-muted)]">
                  Excused
                </p>
                <p className="mt-1 text-lg font-semibold text-[var(--color-text)] tabular-nums">
                  {attendanceSummary.excusedCount}
                </p>
              </div>
              <div className="rounded-lg border border-[var(--color-border)] bg-[var(--color-surface-raised)] p-3">
                <p className="text-xs text-[var(--color-text-muted)]">
                  Avg. Duration
                </p>
                <p className="mt-1 text-lg font-semibold text-[var(--color-text)] tabular-nums">
                  {formatDurationSeconds(
                    attendanceSummary.averageDurationSeconds,
                  )}
                </p>
              </div>
            </div>

            {attendanceSummary.records.length > 0 ? (
              <ul className="divide-y divide-[var(--color-divider)] rounded-lg border border-[var(--color-border)] bg-[var(--color-surface-raised)]">
                {attendanceSummary.records.map((rec) => (
                  <li
                    key={rec.id}
                    className="flex flex-wrap items-center justify-between gap-2 p-3 text-xs"
                  >
                    <div>
                      <p className="font-mono font-medium text-[var(--color-text)]">
                        {rec.learnerUserId}
                      </p>
                      <p className="text-[var(--color-text-muted)]">
                        Source: {rec.source} · Duration:{' '}
                        {formatDurationSeconds(rec.durationSeconds)}
                      </p>
                    </div>
                    {renderAttendanceStatusBadge(rec.status)}
                  </li>
                ))}
              </ul>
            ) : (
              <StateSurface
                compact
                variant="empty"
                badgeLabel="No attendance logged"
                title="No individual attendance records logged yet"
                description="Attendance records populate automatically when authorised learners join or when a host marks attendance below."
              />
            )}
          </div>
        )}
      </section>

    </div>
  );

  const liveNowCount = sessions.filter((s) => s.session.status === 'live').length;
  const upcomingCount = sessions.filter(
    (s) => s.session.status === 'scheduled',
  ).length;
  const recordedCount = sessions.reduce((acc, s) => acc + s.recordingsCount, 0);
  const attendanceRecordsCount = attendanceSummary
    ? attendanceSummary.records.length
    : 0;

  const tabItems: readonly TabItem[] = [
    {
      id: 'sessions',
      label: 'Upcoming & Live',
      content: sessionsTabContent,
    },
    {
      id: 'host',
      label: 'Recordings & Replay',
      content: hostTabContent,
    },
    {
      id: 'attendance',
      label: 'Attendance & Access',
      content: attendanceTabContent,
    },
  ];

  return (
    <div className="mx-auto w-full max-w-6xl space-y-6 px-4 py-6 sm:px-6 sm:py-8">
      <WorkspacePageHeader
        groupLabel="Live Learning"
        title="Live Classes, Doubt Clearing & Recordings"
        subtitle="Join selectively targeted institutional classes or entitled workshops, manage host lifecycles and attendance, and access gated session recordings without modifying your personal study plans."
        actions={
          <>
            <Button
              type="button"
              variant="primary"
              size="sm"
              onClick={() => setScheduleDrawerOpen(true)}
            >
              <Plus className="h-4 w-4 shrink-0" aria-hidden="true" />
              <span>Schedule Live Session</span>
            </Button>
            <Link
              href="/app/institutions"
              className="inline-flex min-h-11 items-center gap-1.5 rounded-[var(--radius-md)] border border-[var(--color-border)] bg-[var(--color-surface-raised)] px-3 py-2 text-xs font-medium text-[var(--color-text)] hover:bg-[var(--color-brand-primary-subtle)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--color-focus)]"
            >
              <Users className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
              <span>Institutions</span>
            </Link>
            <Link
              href="/app/assignments"
              className="inline-flex min-h-11 items-center gap-1.5 rounded-[var(--radius-md)] border border-[var(--color-border)] bg-[var(--color-surface-raised)] px-3 py-2 text-xs font-medium text-[var(--color-text)] hover:bg-[var(--color-brand-primary-subtle)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--color-focus)]"
            >
              <ClipboardCheck
                className="h-3.5 w-3.5 shrink-0"
                aria-hidden="true"
              />
              <span>Assignments</span>
            </Link>
            <Link
              href="/app/discover"
              className="inline-flex min-h-11 items-center gap-1.5 rounded-[var(--radius-md)] border border-[var(--color-border)] bg-[var(--color-surface-raised)] px-3 py-2 text-xs font-medium text-[var(--color-text)] hover:bg-[var(--color-brand-primary-subtle)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--color-focus)]"
            >
              <span>Discover</span>
            </Link>
          </>
        }
      />

      {/* KPI Strip */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <MetricStatTile
          label="Live Now"
          value={liveNowCount}
          caption="Active rooms open for authorised join"
          icon={<WorkspaceIcon id="radio" size={16} />}
          tone="success"
        />
        <MetricStatTile
          label="Upcoming"
          value={upcomingCount}
          caption="Scheduled personal or cohort sessions"
          icon={<WorkspaceIcon id="calendar" size={16} />}
          tone="primary"
        />
        <MetricStatTile
          label="Recorded"
          value={recordedCount}
          caption="Entitlement-gated session replays"
          icon={<WorkspaceIcon id="history" size={16} />}
          tone="secondary"
        />
        <MetricStatTile
          label="Attendance Records"
          value={attendanceRecordsCount}
          caption="Zero-PII host & join attendance logs"
          icon={<WorkspaceIcon id="clipboard" size={16} />}
          tone="accent"
        />
      </div>

      {/* Provider Readiness Notice (ADR-0012) */}
      {!providerConfigured ? (
        <div
          role="status"
          aria-label="Live video provider readiness notice"
          className="flex items-start gap-3 rounded-xl border border-[var(--color-warning)] bg-[var(--color-warning-subtle)] p-4 text-xs"
        >
          <ShieldAlert
            className="mt-0.5 h-4 w-4 shrink-0 text-[var(--color-warning-ink)]"
            aria-hidden="true"
          />
          <div className="min-w-0 space-y-0.5">
            <p className="font-semibold text-[var(--color-warning-ink)]">
              Live Video Provider Adapter Not Configured (ADR-0012 Readiness Gate)
            </p>
            <p className="text-[var(--color-text)]">
              Provider-managed room provisioning (
              <code className="font-mono">provider_managed</code>
              ) fails closed with{' '}
              <code className="font-mono">LIVE_PROVIDER_NOT_CONFIGURED</code>{' '}
              until external video provider credentials and readiness approvals are
              configured. Sessions using verified{' '}
              <code className="font-mono">external_https_link</code> rooms remain
              supported.
            </p>
          </div>
        </div>
      ) : null}

      {loadError ? (
        <div
          role="alert"
          className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-[var(--color-danger)] bg-[var(--color-surface)] p-4 text-sm text-[var(--color-danger-ink)]"
        >
          <div className="flex items-start gap-2.5">
            <AlertTriangle
              className="mt-0.5 h-4 w-4 shrink-0"
              aria-hidden="true"
            />
            <span>{loadError}</span>
          </div>
          <div className="flex items-center gap-2">
            <Button
              size="sm"
              variant="secondary"
              onClick={() => void refreshDirectory()}
            >
              Retry
            </Button>
            <Button
              size="sm"
              variant="ghost"
              onClick={() => setLoadError(null)}
            >
              <X className="h-4 w-4 shrink-0" aria-hidden="true" />
              <span>Dismiss</span>
            </Button>
          </div>
        </div>
      ) : null}

      {actionError ? (
        <div
          role="alert"
          className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-[var(--color-danger)] bg-[var(--color-surface)] p-4 text-sm text-[var(--color-danger-ink)]"
        >
          <div className="flex items-start gap-2.5">
            <AlertTriangle
              className="mt-0.5 h-4 w-4 shrink-0"
              aria-hidden="true"
            />
            <span>{actionError}</span>
          </div>
          <div className="flex items-center gap-2">
            <Button
              size="sm"
              variant="secondary"
              onClick={() => {
                if (retryAction) {
                  retryAction();
                } else {
                  void refreshDirectory(selectedSessionId || undefined);
                }
              }}
            >
              Retry
            </Button>
            <Button
              size="sm"
              variant="ghost"
              onClick={() => {
                setActionError(null);
                setRetryAction(null);
              }}
            >
              <X className="h-4 w-4 shrink-0" aria-hidden="true" />
              <span>Dismiss</span>
            </Button>
          </div>
        </div>
      ) : null}

      <Tabs
        ariaLabel="Live learning workspace sections"
        items={tabItems}
        value={activeTab}
        onValueChange={setActiveTab}
      />

      {/* Drawer: Schedule Live Session */}
      <ActionDrawerForm
        open={scheduleDrawerOpen}
        onClose={() => setScheduleDrawerOpen(false)}
        title="Schedule Live Session"
        description="Create a personal study room or selectively targeted institutional session without altering personal study schedules."
        submitLabel="Schedule Live Session"
        isSubmitting={isSubmittingSession}
        onSubmit={(e) => void handleCreateSession(e)}
      >
        <Select
          label="Workspace scope"
          name="workspaceScope"
          options={[
            { value: 'personal', label: 'Personal Workspace' },
            {
              value: 'institution',
              label: 'Institutional Cohort/Learner Targeted',
              disabled: institutions.length === 0,
            },
          ]}
          value={workspaceScope}
          onChange={(e) => {
            const nextScope = e.target.value as LiveWorkspaceScopeClient;
            setWorkspaceScope(nextScope);
            if (nextScope === 'institution') {
              setAccessModel('institution_targeted');
            } else if (accessModel === 'institution_targeted') {
              setAccessModel('free_open');
            }
          }}
        />

        {workspaceScope === 'institution' ? (
          <Select
            label="Institution"
            name="institutionId"
            options={institutionOptions}
            value={institutionId}
            onChange={(e) => setInstitutionId(e.target.value)}
          />
        ) : null}

        <div className="grid gap-3 sm:grid-cols-2">
          <Select
            label="Session kind"
            name="sessionKind"
            options={SESSION_KIND_OPTIONS}
            value={sessionKind}
            onChange={(e) =>
              setSessionKind(e.target.value as LiveSessionKindClient)
            }
          />
          <Select
            label="Access model"
            name="accessModel"
            options={accessModelOptions}
            value={
              workspaceScope === 'institution'
                ? 'institution_targeted'
                : accessModel
            }
            onChange={(e) =>
              setAccessModel(e.target.value as LiveSessionAccessModelClient)
            }
          />
        </div>

        <div className="grid gap-3 sm:grid-cols-2">
          <Select
            label="Provisioning mode"
            name="provisioningMode"
            options={PROVISIONING_MODE_OPTIONS}
            value={provisioningMode}
            onChange={(e) =>
              setProvisioningMode(
                e.target.value as LiveSessionProvisioningModeClient,
              )
            }
          />
          <Input
            label="Timezone"
            name="timezone"
            placeholder="e.g., UTC or Asia/Kolkata"
            value={timezone}
            onChange={(e) => setTimezone(e.target.value)}
          />
        </div>

        <Input
          label="Session title"
          name="sessionTitle"
          placeholder="e.g., Electrostatics Doubt Clearing — Batch 1"
          maxLength={200}
          value={sessionTitle}
          onChange={(e) => setSessionTitle(e.target.value)}
        />

        {provisioningMode === 'external_https_link' ? (
          <Input
            label="External HTTPS join URL"
            name="externalJoinUrl"
            placeholder="https://meet.example.com/physics-batch-1"
            value={externalJoinUrl}
            onChange={(e) => setExternalJoinUrl(e.target.value)}
            hint="Strict https:// only; localhost, private, and metadata hosts are blocked."
          />
        ) : null}

        <Input
          label="Max participants (optional)"
          name="maxParticipants"
          type="number"
          min={1}
          placeholder="e.g., 50"
          value={maxParticipantsInput}
          onChange={(e) => setMaxParticipantsInput(e.target.value)}
        />

        <Textarea
          label="Description"
          name="sessionDescription"
          rows={2}
          placeholder="Agenda, prerequisite topics, or materials to review before joining."
          value={sessionDescription}
          onChange={(e) => setSessionDescription(e.target.value)}
        />

        <div className="grid gap-3 sm:grid-cols-2">
          <Input
            label="Scheduled start (ISO-8601)"
            name="scheduledStartAt"
            value={scheduledStartAt}
            onChange={(e) => setScheduledStartAt(e.target.value)}
          />
          <Input
            label="Scheduled end (ISO-8601)"
            name="scheduledEndAt"
            value={scheduledEndAt}
            onChange={(e) => setScheduledEndAt(e.target.value)}
          />
        </div>

        <Collapsible title="Targeting & Academic References (Optional for personal; targets required for institution)">
          <div className="grid gap-3 pt-2 sm:grid-cols-2">
            {workspaceScope === 'institution' ? (
              <Input
                label="Target cohort IDs (comma-separated)"
                name="targetCohortIds"
                placeholder="cohort_1, cohort_2"
                value={targetCohortsInput}
                onChange={(e) => setTargetCohortsInput(e.target.value)}
              />
            ) : null}
            <Input
              label="Target / invited learner user IDs (comma-separated)"
              name="targetLearnerUserIds"
              placeholder="student_a, student_b"
              value={targetLearnersInput}
              onChange={(e) => setTargetLearnersInput(e.target.value)}
            />
            <Input
              label="Linked study plan ID (optional)"
              name="linkedStudyPlanId"
              placeholder="plan_..."
              value={linkedStudyPlanId}
              onChange={(e) => setLinkedStudyPlanId(e.target.value)}
            />
            <Input
              label="Linked assignment ID (optional)"
              name="linkedAssignmentId"
              placeholder="asg_..."
              value={linkedAssignmentId}
              onChange={(e) => setLinkedAssignmentId(e.target.value)}
            />
          </div>
        </Collapsible>
      </ActionDrawerForm>

      {/* Drawer: Add Session Attachment */}
      <ActionDrawerForm
        open={attachmentDrawerOpen}
        onClose={() => setAttachmentDrawerOpen(false)}
        title="Attach Study Material or Reference"
        description="Link notes, resources, assignments, or practice sets to this live session."
        submitLabel="Add Attachment"
        isSubmitting={isAddingAttachment}
        submitDisabled={!selectedSessionId}
        onSubmit={(e) => void handleAddAttachment(e)}
      >
        <Select
          label="Attachment kind"
          name="attachmentKind"
          options={ATTACHMENT_KIND_OPTIONS}
          value={attachmentKind}
          onChange={(e) =>
            setAttachmentKind(e.target.value as LiveSessionAttachmentKindClient)
          }
        />
        <Input
          label="Title"
          name="attachmentTitle"
          placeholder="e.g., Gauss Law Worksheet"
          value={attachmentTitle}
          onChange={(e) => setAttachmentTitle(e.target.value)}
        />
        <Input
          label="Internal reference ID (optional)"
          name="attachmentReferenceId"
          placeholder="res_... or asg_..."
          value={attachmentReferenceId}
          onChange={(e) => setAttachmentReferenceId(e.target.value)}
        />
        <Input
          label="External HTTPS URL (optional)"
          name="attachmentExternalUrl"
          placeholder="https://resources.example.com/worksheet.pdf"
          value={attachmentExternalUrl}
          onChange={(e) => setAttachmentExternalUrl(e.target.value)}
        />
      </ActionDrawerForm>

      {/* Drawer: Publish Session Recording */}
      <ActionDrawerForm
        open={recordingDrawerOpen}
        onClose={() => setRecordingDrawerOpen(false)}
        title="Publish Session Recording"
        description="Recordings require HTTPS URLs and respect session participant, institutional, or ADR-0009 entitlements."
        submitLabel="Publish Recording"
        isSubmitting={isPublishingRecording}
        submitDisabled={!selectedSessionId}
        onSubmit={(e) => void handlePublishRecording(e)}
      >
        <Input
          label="Recording title"
          name="recordingTitle"
          placeholder="e.g., Electrostatics Session Replay"
          value={recordingTitle}
          onChange={(e) => setRecordingTitle(e.target.value)}
        />
        <Input
          label="Recording HTTPS URL"
          name="recordingUrl"
          placeholder="https://recordings.example.com/session-replay.mp4"
          value={recordingUrl}
          onChange={(e) => setRecordingUrl(e.target.value)}
        />
        <Select
          label="Recording visibility"
          name="recordingVisibility"
          options={RECORDING_VISIBILITY_OPTIONS}
          value={recordingVisibility}
          onChange={(e) =>
            setRecordingVisibility(
              e.target.value as Exclude<
                LiveRecordingVisibilityClient,
                'revoked'
              >,
            )
          }
        />
        <Input
          label="Duration (seconds, optional)"
          name="recordingDuration"
          type="number"
          min={0}
          placeholder="3600"
          value={recordingDurationInput}
          onChange={(e) => setRecordingDurationInput(e.target.value)}
        />
      </ActionDrawerForm>

      {/* Drawer: Mark Learner Attendance */}
      <ActionDrawerForm
        open={markAttendanceDrawerOpen}
        onClose={() => setMarkAttendanceDrawerOpen(false)}
        title="Mark Learner Attendance"
        description="Update individual attendance status and participation duration for this session."
        submitLabel="Save Attendance"
        isSubmitting={isMarkingAttendance}
        submitDisabled={!selectedSessionId}
        onSubmit={(e) => void handleMarkAttendance(e)}
      >
        <Input
          label="Learner user ID"
          name="markLearnerUserId"
          placeholder="student_a"
          value={markLearnerUserId}
          onChange={(e) => setMarkLearnerUserId(e.target.value)}
        />
        <Select
          label="Attendance status"
          name="markStatus"
          options={ATTENDANCE_STATUS_OPTIONS}
          value={markStatus}
          onChange={(e) =>
            setMarkStatus(e.target.value as LiveAttendanceStatusClient)
          }
        />
        <Input
          label="Duration (seconds)"
          name="markDurationSeconds"
          type="number"
          min={0}
          value={markDurationInput}
          onChange={(e) => setMarkDurationInput(e.target.value)}
        />
      </ActionDrawerForm>

      {/* Confirmation Modal: Cancel Live Session */}
      <Modal
        open={pendingCancelSession !== null}
        onClose={() => setPendingCancelSession(null)}
        title="Cancel Live Session"
        description="Cancelling this session immediately closes join access and cannot be undone. Personal learner study plans remain untouched."
        footer={
          <div className="flex justify-end gap-2">
            <Button
              variant="secondary"
              onClick={() => setPendingCancelSession(null)}
            >
              Keep Session
            </Button>
            <Button
              variant="danger"
              isLoading={isTransitioningStatus}
              loadingLabel="Cancelling..."
              onClick={() => {
                if (pendingCancelSession) {
                  void handleTransitionStatus(
                    pendingCancelSession.id,
                    'cancelled',
                  );
                }
              }}
            >
              Confirm Cancel Session
            </Button>
          </div>
        }
      >
        {pendingCancelSession ? (
          <p className="text-sm text-[var(--color-text-muted)]">
            Are you sure you want to cancel{' '}
            <strong className="text-[var(--color-text)]">
              {pendingCancelSession.title}
            </strong>
            ?
          </p>
        ) : null}
      </Modal>

      {/* Confirmation Modal: Revoke Recording */}
      <Modal
        open={pendingRevokeRecording !== null}
        onClose={() => setPendingRevokeRecording(null)}
        title="Revoke Session Recording"
        description="Revoking a recording immediately removes playback access for all learners and hides the recording URL."
        footer={
          <div className="flex justify-end gap-2">
            <Button
              variant="secondary"
              onClick={() => setPendingRevokeRecording(null)}
            >
              Cancel
            </Button>
            <Button
              variant="danger"
              isLoading={isRevokingRecording}
              loadingLabel="Revoking..."
              onClick={() => {
                if (pendingRevokeRecording) {
                  void handleRevokeRecording(pendingRevokeRecording);
                }
              }}
            >
              Confirm Revoke Recording
            </Button>
          </div>
        }
      >
        {pendingRevokeRecording ? (
          <p className="text-sm text-[var(--color-text-muted)]">
            Are you sure you want to revoke{' '}
            <strong className="text-[var(--color-text)]">
              {pendingRevokeRecording.title}
            </strong>
            ?
          </p>
        ) : null}
      </Modal>
    </div>
  );
}
