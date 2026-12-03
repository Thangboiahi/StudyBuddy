'use client';

import { useState, type FormEvent } from 'react';
import Link from 'next/link';
import {
  AlertCircle,
  ArrowRight,
  Building2,
  CheckCircle2,
  ClipboardList,
  Lock,
  LogOut,
  RefreshCw,
  ShieldAlert,
  ShieldCheck,
  Users,
} from 'lucide-react';
import { StateSurface } from '@/components/feedback/StateSurface';
import {
  Button,
  Checkbox,
  Input,
  Select,
  Tabs,
  Textarea,
  useToast,
  type SelectOption,
} from '@/components/ui';
import {
  ALL_INSTITUTION_ROLES,
  PERSONAL_SHARE_CONSENT_SCOPE_DEFINITIONS,
  formatInstitutionRoleLabel,
  type CohortStructureKindClient,
  type InstitutionClient,
  type InstitutionCohortClient,
  type InstitutionMembershipClient,
  type InstitutionMembershipStatusClient,
  type InstitutionRoleClient,
  type InstitutionalDistributionClient,
  type PersonalShareConsentClient,
  type PersonalShareConsentScopeClient,
  type UserInstitutionSummaryClient,
} from './institutionClientTypes';

const CSRF_HEADER_NAME = 'x-studybuddy-csrf';
const CSRF_HEADER_VALUE = '1';

export interface InstitutionWorkspaceViewProps {
  readonly userId: string;
  readonly initialInstitutions?: readonly UserInstitutionSummaryClient[];
  readonly initialSelectedInstitutionId?: string | null;
  readonly initialMemberships?: readonly InstitutionMembershipClient[];
  readonly initialCohorts?: readonly InstitutionCohortClient[];
  readonly initialDistributions?: readonly InstitutionalDistributionClient[];
  readonly initialConsents?: readonly PersonalShareConsentClient[];
  readonly initialActiveTab?: 'directory' | 'memberships' | 'cohorts' | 'consents';
  readonly persistenceConfigured?: boolean;
  readonly initialError?: string | null;
}

interface ApiErrorPayload {
  readonly error?: {
    readonly code?: string;
    readonly message?: string;
  };
}

const COHORT_KIND_OPTIONS: readonly SelectOption[] = [
  { value: 'class', label: 'Class' },
  { value: 'course', label: 'Course' },
  { value: 'batch', label: 'Batch' },
  { value: 'group', label: 'Study Group' },
];

const MEMBERSHIP_STATUS_OPTIONS: readonly SelectOption[] = [
  { value: 'active', label: 'Active' },
  { value: 'invited', label: 'Invited' },
  { value: 'suspended', label: 'Suspended' },
  { value: 'left', label: 'Left' },
];

const DISTRIBUTION_KIND_OPTIONS: readonly SelectOption[] = [
  { value: 'notice', label: 'Announcement / Notice' },
  { value: 'syllabus_ref', label: 'Syllabus Reference' },
  { value: 'resource_ref', label: 'Resource Reference' },
  { value: 'schedule_notice', label: 'Schedule Notice' },
];

function parseCsvIds(raw: string): string[] {
  return Array.from(
    new Set(
      raw
        .split(/[\s,]+/)
        .map((item) => item.trim())
        .filter(Boolean),
    ),
  );
}

export function InstitutionWorkspaceView({
  userId,
  initialInstitutions = [],
  initialSelectedInstitutionId = null,
  initialMemberships = [],
  initialCohorts = [],
  initialDistributions = [],
  initialConsents = [],
  initialActiveTab = 'directory',
  persistenceConfigured = true,
  initialError = null,
}: InstitutionWorkspaceViewProps) {
  const { pushToast } = useToast();

  const [activeTab, setActiveTab] = useState<string>(initialActiveTab);
  const [institutions, setInstitutions] =
    useState<readonly UserInstitutionSummaryClient[]>(initialInstitutions);
  const [selectedInstitutionId, setSelectedInstitutionId] = useState<string>(
    initialSelectedInstitutionId ?? initialInstitutions[0]?.institution.id ?? '',
  );
  const [memberships, setMemberships] =
    useState<readonly InstitutionMembershipClient[]>(initialMemberships);
  const [cohorts, setCohorts] =
    useState<readonly InstitutionCohortClient[]>(initialCohorts);
  const [distributions, setDistributions] =
    useState<readonly InstitutionalDistributionClient[]>(initialDistributions);
  const [consents, setConsents] =
    useState<readonly PersonalShareConsentClient[]>(initialConsents);

  const [loadingWorkspace, setLoadingWorkspace] = useState(false);
  const [actionError, setActionError] = useState<string | null>(initialError);
  const [lastRetryAction, setLastRetryAction] = useState<(() => Promise<void>) | null>(
    null,
  );

  // Create institution draft (preserved on error)
  const [instName, setInstName] = useState('');
  const [instSlug, setInstSlug] = useState('');
  const [instDescription, setInstDescription] = useState('');
  const [creatingInst, setCreatingInst] = useState(false);

  // Manage membership draft
  const [targetUserId, setTargetUserId] = useState('');
  const [targetRoles, setTargetRoles] = useState<InstitutionRoleClient[]>(['student']);
  const [targetStatus, setTargetStatus] =
    useState<InstitutionMembershipStatusClient>('active');
  const [savingMembership, setSavingMembership] = useState(false);

  // Create cohort draft
  const [cohortKind, setCohortKind] = useState<CohortStructureKindClient>('class');
  const [cohortName, setCohortName] = useState('');
  const [cohortCode, setCohortCode] = useState('');
  const [cohortTerm, setCohortTerm] = useState('');
  const [cohortDescription, setCohortDescription] = useState('');
  const [cohortTeachersCsv, setCohortTeachersCsv] = useState('');
  const [cohortStudentsCsv, setCohortStudentsCsv] = useState('');
  const [creatingCohort, setCreatingCohort] = useState(false);

  // Update cohort roster draft
  const [rosterCohortId, setRosterCohortId] = useState(
    initialCohorts[0]?.id ?? '',
  );
  const [rosterTeachersCsv, setRosterTeachersCsv] = useState('');
  const [rosterStudentsCsv, setRosterStudentsCsv] = useState('');
  const [rosterStatus, setRosterStatus] = useState<'active' | 'archived'>('active');
  const [updatingRoster, setUpdatingRoster] = useState(false);

  // Selective notice draft
  const [noticeTitle, setNoticeTitle] = useState('');
  const [noticeBody, setNoticeBody] = useState('');
  const [noticeKind, setNoticeKind] = useState<
    'notice' | 'syllabus_ref' | 'resource_ref' | 'schedule_notice'
  >('notice');
  const [noticeScope, setNoticeScope] = useState<'cohort' | 'selected_learners'>('cohort');
  const [noticeCohortIdsCsv, setNoticeCohortIdsCsv] = useState('');
  const [noticeLearnersCsv, setNoticeLearnersCsv] = useState('');
  const [publishingNotice, setPublishingNotice] = useState(false);

  // Consents & Leave state
  const [updatingConsentScope, setUpdatingConsentScope] =
    useState<PersonalShareConsentScopeClient | null>(null);
  const [confirmLeaveChecked, setConfirmLeaveChecked] = useState(false);
  const [leavingInstitution, setLeavingInstitution] = useState(false);

  const selectedSummary =
    institutions.find((item) => item.institution.id === selectedInstitutionId) ??
    null;
  const activeInstitution: InstitutionClient | null =
    selectedSummary?.institution ?? null;
  const callerRoles = selectedSummary?.membership.roles ?? [];
  const isAdmin = callerRoles.includes('institution_admin');
  const isStaff = isAdmin || callerRoles.includes('teacher');

  async function loadWorkspaceDetails(institutionId: string) {
    if (!institutionId) {
      setMemberships([]);
      setCohorts([]);
      setDistributions([]);
      return;
    }

    setLoadingWorkspace(true);
    setActionError(null);

    try {
      const [wsRes, consentsRes, noticesRes] = await Promise.all([
        fetch(
          `/api/workspace/institutions/workspaces?institutionId=${encodeURIComponent(institutionId)}`,
          { method: 'GET', cache: 'no-store' },
        ),
        fetch(
          `/api/workspace/institutions/consents?institutionId=${encodeURIComponent(institutionId)}`,
          { method: 'GET', cache: 'no-store' },
        ),
        fetch(
          `/api/workspace/institutions/assignments?institutionId=${encodeURIComponent(institutionId)}`,
          { method: 'GET', cache: 'no-store' },
        ),
      ]);

      const wsPayload = (await wsRes.json().catch(() => ({}))) as ApiErrorPayload & {
        readonly memberships?: InstitutionMembershipClient[];
        readonly cohorts?: InstitutionCohortClient[];
      };

      if (!wsRes.ok) {
        setActionError(
          wsPayload.error?.message ?? 'Unable to load institutional workspace.',
        );
        return;
      }

      const nextCohorts = wsPayload.cohorts ?? [];
      setMemberships(wsPayload.memberships ?? []);
      setCohorts(nextCohorts);
      const firstCohort = nextCohorts[0];
      if (firstCohort && !nextCohorts.some((c) => c.id === rosterCohortId)) {
        setRosterCohortId(firstCohort.id);
        setRosterTeachersCsv(firstCohort.teacherUserIds.join(', '));
        setRosterStudentsCsv(firstCohort.studentUserIds.join(', '));
      }

      if (consentsRes.ok) {
        const consentsPayload = (await consentsRes.json().catch(() => ({}))) as {
          readonly consents?: PersonalShareConsentClient[];
        };
        setConsents(consentsPayload.consents ?? []);
      }

      if (noticesRes.ok) {
        const noticesPayload = (await noticesRes.json().catch(() => ({}))) as {
          readonly distributions?: InstitutionalDistributionClient[];
        };
        setDistributions(noticesPayload.distributions ?? []);
      }
    } catch {
      setActionError('Network error while refreshing institutional workspace.');
    } finally {
      setLoadingWorkspace(false);
    }
  }

  async function refreshAllInstitutions(nextSelectedId?: string) {
    setLoadingWorkspace(true);
    setActionError(null);

    try {
      const res = await fetch('/api/workspace/institutions/workspaces', {
        method: 'GET',
        cache: 'no-store',
      });
      const payload = (await res.json().catch(() => ({}))) as ApiErrorPayload & {
        readonly institutions?: UserInstitutionSummaryClient[];
      };

      if (!res.ok) {
        setActionError(
          payload.error?.message ?? 'Unable to load institution memberships.',
        );
        return;
      }

      const list = payload.institutions ?? [];
      setInstitutions(list);
      const targetId =
        nextSelectedId && list.some((i) => i.institution.id === nextSelectedId)
          ? nextSelectedId
          : list.some((i) => i.institution.id === selectedInstitutionId)
            ? selectedInstitutionId
            : list[0]?.institution.id ?? '';
      setSelectedInstitutionId(targetId);

      if (targetId) {
        await loadWorkspaceDetails(targetId);
      } else {
        setMemberships([]);
        setCohorts([]);
        setDistributions([]);
      }
    } catch {
      setActionError('Network error while reloading institutions.');
    } finally {
      setLoadingWorkspace(false);
    }
  }

  async function runCreateInstitution() {
    setCreatingInst(true);
    setActionError(null);
    setLastRetryAction(() => runCreateInstitution);

    try {
      const res = await fetch('/api/workspace/institutions/workspaces', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          [CSRF_HEADER_NAME]: CSRF_HEADER_VALUE,
        },
        body: JSON.stringify({
          action: 'create_institution',
          name: instName.trim(),
          slug: instSlug.trim().toLowerCase(),
          description: instDescription.trim(),
        }),
      });

      const payload = (await res.json().catch(() => ({}))) as ApiErrorPayload & {
        readonly institution?: InstitutionClient;
        readonly membership?: InstitutionMembershipClient;
      };

      if (!res.ok || !payload.institution || !payload.membership) {
        setActionError(
          payload.error?.message ?? 'Unable to create institution workspace.',
        );
        return;
      }

      const createdSummary: UserInstitutionSummaryClient = {
        institution: payload.institution,
        membership: payload.membership,
      };
      setInstitutions((prev) => [createdSummary, ...prev]);
      setSelectedInstitutionId(payload.institution.id);
      setInstName('');
      setInstSlug('');
      setInstDescription('');
      setLastRetryAction(null);
      pushToast({
        title: 'Institution workspace created',
        description: `${payload.institution.name} is active with your admin role.`,
        variant: 'success',
      });
      await loadWorkspaceDetails(payload.institution.id);
    } catch {
      setActionError('Network error while creating institution workspace.');
    } finally {
      setCreatingInst(false);
    }
  }

  async function handleCreateInstitution(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    await runCreateInstitution();
  }

  function toggleTargetRole(role: InstitutionRoleClient) {
    setTargetRoles((prev) =>
      prev.includes(role)
        ? prev.filter((item) => item !== role)
        : [...prev, role],
    );
  }

  async function handleManageMembership(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!selectedInstitutionId) return;
    setSavingMembership(true);
    setActionError(null);

    try {
      const res = await fetch('/api/workspace/institutions/workspaces', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          [CSRF_HEADER_NAME]: CSRF_HEADER_VALUE,
        },
        body: JSON.stringify({
          action: 'manage_membership',
          institutionId: selectedInstitutionId,
          targetUserId: targetUserId.trim(),
          roles: targetRoles,
          status: targetStatus,
        }),
      });

      const payload = (await res.json().catch(() => ({}))) as ApiErrorPayload & {
        readonly membership?: InstitutionMembershipClient;
      };

      if (!res.ok || !payload.membership) {
        setActionError(
          payload.error?.message ?? 'Unable to update institution membership.',
        );
        return;
      }

      setTargetUserId('');
      pushToast({
        title: 'Membership updated',
        description: `Updated roles for ${payload.membership.userId}.`,
        variant: 'success',
      });
      await loadWorkspaceDetails(selectedInstitutionId);
    } catch {
      setActionError('Network error while updating membership.');
    } finally {
      setSavingMembership(false);
    }
  }

  async function handleCreateCohort(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!selectedInstitutionId) return;
    setCreatingCohort(true);
    setActionError(null);

    try {
      const res = await fetch('/api/workspace/institutions/workspaces', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          [CSRF_HEADER_NAME]: CSRF_HEADER_VALUE,
        },
        body: JSON.stringify({
          action: 'create_cohort',
          institutionId: selectedInstitutionId,
          kind: cohortKind,
          name: cohortName.trim(),
          code: cohortCode.trim(),
          academicTerm: cohortTerm.trim(),
          description: cohortDescription.trim(),
          teacherUserIds: parseCsvIds(cohortTeachersCsv),
          studentUserIds: parseCsvIds(cohortStudentsCsv),
        }),
      });

      const payload = (await res.json().catch(() => ({}))) as ApiErrorPayload & {
        readonly cohort?: InstitutionCohortClient;
      };

      if (!res.ok || !payload.cohort) {
        setActionError(
          payload.error?.message ?? 'Unable to create institutional cohort.',
        );
        return;
      }

      setCohortName('');
      setCohortCode('');
      setCohortTerm('');
      setCohortDescription('');
      setCohortTeachersCsv('');
      setCohortStudentsCsv('');
      setRosterCohortId(payload.cohort.id);
      setRosterTeachersCsv(payload.cohort.teacherUserIds.join(', '));
      setRosterStudentsCsv(payload.cohort.studentUserIds.join(', '));
      pushToast({
        title: 'Cohort created',
        description: `${payload.cohort.name} (${payload.cohort.code}) is ready.`,
        variant: 'success',
      });
      await loadWorkspaceDetails(selectedInstitutionId);
    } catch {
      setActionError('Network error while creating cohort.');
    } finally {
      setCreatingCohort(false);
    }
  }

  async function handleUpdateCohortRoster(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!selectedInstitutionId || !rosterCohortId) return;
    setUpdatingRoster(true);
    setActionError(null);

    try {
      const res = await fetch('/api/workspace/institutions/workspaces', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          [CSRF_HEADER_NAME]: CSRF_HEADER_VALUE,
        },
        body: JSON.stringify({
          action: 'update_cohort_roster',
          institutionId: selectedInstitutionId,
          cohortId: rosterCohortId,
          teacherUserIds: parseCsvIds(rosterTeachersCsv),
          studentUserIds: parseCsvIds(rosterStudentsCsv),
          status: rosterStatus,
        }),
      });

      const payload = (await res.json().catch(() => ({}))) as ApiErrorPayload & {
        readonly cohort?: InstitutionCohortClient;
      };

      if (!res.ok || !payload.cohort) {
        setActionError(
          payload.error?.message ?? 'Unable to update cohort roster.',
        );
        return;
      }

      pushToast({
        title: 'Cohort roster saved',
        description: `${payload.cohort.name} now lists ${payload.cohort.studentUserIds.length} students.`,
        variant: 'success',
      });
      await loadWorkspaceDetails(selectedInstitutionId);
    } catch {
      setActionError('Network error while updating cohort roster.');
    } finally {
      setUpdatingRoster(false);
    }
  }

  async function handlePublishSelectiveNotice(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!selectedInstitutionId) return;
    setPublishingNotice(true);
    setActionError(null);

    try {
      const res = await fetch('/api/workspace/institutions/assignments', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          [CSRF_HEADER_NAME]: CSRF_HEADER_VALUE,
        },
        body: JSON.stringify({
          action: 'publish_distribution',
          institutionId: selectedInstitutionId,
          title: noticeTitle.trim(),
          body: noticeBody.trim(),
          resourceKind: noticeKind,
          target: {
            scope: noticeScope,
            cohortIds: parseCsvIds(noticeCohortIdsCsv),
            learnerUserIds: parseCsvIds(noticeLearnersCsv),
          },
        }),
      });

      const payload = (await res.json().catch(() => ({}))) as ApiErrorPayload & {
        readonly distribution?: InstitutionalDistributionClient;
      };

      if (!res.ok || !payload.distribution) {
        setActionError(
          payload.error?.message ?? 'Unable to publish selective notice.',
        );
        return;
      }

      setNoticeTitle('');
      setNoticeBody('');
      setNoticeCohortIdsCsv('');
      setNoticeLearnersCsv('');
      pushToast({
        title: 'Selective notice published',
        description: 'Delivered only to explicitly targeted recipients.',
        variant: 'success',
      });
      await loadWorkspaceDetails(selectedInstitutionId);
    } catch {
      setActionError('Network error while publishing selective notice.');
    } finally {
      setPublishingNotice(false);
    }
  }

  async function handleConsentToggle(
    scope: PersonalShareConsentScopeClient,
    currentlyActive: boolean,
  ) {
    if (!selectedInstitutionId) return;
    setUpdatingConsentScope(scope);
    setActionError(null);

    try {
      const res = await fetch('/api/workspace/institutions/consents', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          [CSRF_HEADER_NAME]: CSRF_HEADER_VALUE,
        },
        body: JSON.stringify({
          action: currentlyActive ? 'revoke' : 'grant',
          institutionId: selectedInstitutionId,
          scope,
        }),
      });

      const payload = (await res.json().catch(() => ({}))) as ApiErrorPayload & {
        readonly consent?: PersonalShareConsentClient;
      };

      if (!res.ok || !payload.consent) {
        setActionError(
          payload.error?.message ?? 'Unable to update sharing consent.',
        );
        return;
      }

      const updatedConsent = payload.consent;
      setConsents((prev) => {
        const filtered = prev.filter(
          (item) =>
            !(
              item.institutionId === updatedConsent.institutionId &&
              item.scope === updatedConsent.scope
            ),
        );
        return [updatedConsent, ...filtered];
      });
      pushToast({
        title:
          updatedConsent.status === 'active'
            ? 'Summary sharing enabled'
            : 'Summary sharing revoked',
        description:
          updatedConsent.status === 'active'
            ? 'Only authorised summaries for this institution are shared.'
            : 'Access revoked immediately; personal workspace records stay private.',
        variant: 'success',
      });
    } catch {
      setActionError('Network error while updating sharing consent.');
    } finally {
      setUpdatingConsentScope(null);
    }
  }

  async function handleLeaveInstitution() {
    if (!selectedInstitutionId || !confirmLeaveChecked) return;
    setLeavingInstitution(true);
    setActionError(null);

    try {
      const res = await fetch('/api/workspace/institutions/workspaces', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          [CSRF_HEADER_NAME]: CSRF_HEADER_VALUE,
        },
        body: JSON.stringify({
          action: 'leave_institution',
          institutionId: selectedInstitutionId,
        }),
      });

      const payload = (await res.json().catch(() => ({}))) as ApiErrorPayload & {
        readonly membership?: InstitutionMembershipClient;
      };

      if (!res.ok || !payload.membership) {
        setActionError(
          payload.error?.message ?? 'Unable to leave institution workspace.',
        );
        return;
      }

      setConfirmLeaveChecked(false);
      pushToast({
        title: 'Left institution workspace',
        description:
          'Institutional membership ended. Your personal Study Buddy account and study records remain intact.',
        variant: 'success',
      });
      await refreshAllInstitutions();
    } catch {
      setActionError('Network error while leaving institution workspace.');
    } finally {
      setLeavingInstitution(false);
    }
  }

  const institutionOptions: SelectOption[] = institutions.map((item) => ({
    value: item.institution.id,
    label: `${item.institution.name} (${item.membership.roles.map(formatInstitutionRoleLabel).join(', ')})`,
  }));

  const cohortOptions: SelectOption[] = cohorts.map((cohort) => ({
    value: cohort.id,
    label: `${cohort.name} (${cohort.code} · ${cohort.academicTerm})`,
  }));

  return (
    <div className="mx-auto flex w-full max-w-6xl flex-col gap-6 px-4 py-6 sm:px-6 lg:px-8">
      <section className="rounded-[var(--radius-lg)] border border-[var(--color-border)] bg-[var(--color-surface)] p-5 shadow-[var(--shadow-sm)] sm:p-6">
        <div className="flex flex-col gap-4 lg:flex-row lg:items-start lg:justify-between">
          <div className="min-w-0 flex-1 space-y-2">
            <div className="flex flex-wrap items-center gap-2">
              <span className="inline-flex items-center gap-1.5 rounded-[var(--radius-sm)] border border-[var(--color-border)] bg-[var(--color-brand-primary-subtle)] px-2.5 py-1 text-xs font-semibold text-[var(--color-brand-primary-ink)]">
                <ShieldCheck className="h-3.5 w-3.5" aria-hidden="true" />
                Universal Account — Personal &amp; Institutional Data Separated
              </span>
              <span className="inline-flex items-center gap-1.5 rounded-[var(--radius-sm)] border border-[var(--color-border)] bg-[var(--color-surface-raised)] px-2.5 py-1 text-xs font-semibold text-[var(--color-text-muted)]">
                <Lock className="h-3.5 w-3.5" aria-hidden="true" />
                membership !== admin
              </span>
            </div>

            <h1 className="text-2xl font-bold tracking-tight text-[var(--color-text)] sm:text-3xl">
              Institutions, Roles &amp; Cohorts
            </h1>
            <p className="max-w-3xl text-sm text-[var(--color-text-muted)]">
              Create or participate in multi-tenant institutional workspaces from your universal
              account (<span className="font-mono text-xs">{userId}</span>). Institutional rosters,
              selective distributions, and consent toggles stay strictly separated from your personal
              study workspace.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <Button
              type="button"
              variant="secondary"
              size="sm"
              isLoading={loadingWorkspace}
              onClick={() => void refreshAllInstitutions(selectedInstitutionId)}
            >
              <RefreshCw className="h-4 w-4" aria-hidden="true" />
              Refresh
            </Button>
            <Link
              href={
                selectedInstitutionId
                  ? `/app/assignments?institutionId=${encodeURIComponent(selectedInstitutionId)}`
                  : '/app/assignments'
              }
              className="inline-flex min-h-11 items-center gap-2 rounded-[var(--radius-md)] border border-[var(--color-border)] bg-[var(--color-brand-primary)] px-4 py-2 text-sm font-semibold text-[var(--color-brand-primary-contrast)] transition-opacity hover:opacity-95 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--color-focus)]"
            >
              <ClipboardList className="h-4 w-4" aria-hidden="true" />
              Assignments &amp; Notices
              <ArrowRight className="h-4 w-4" aria-hidden="true" />
            </Link>
          </div>
        </div>

        {institutions.length > 0 ? (
          <div className="mt-5 grid gap-4 border-t border-[var(--color-divider)] pt-4 sm:grid-cols-2 lg:items-end">
            <Select
              label="Active Institution Workspace"
              value={selectedInstitutionId}
              options={institutionOptions}
              onChange={(event) => {
                const nextId = event.target.value;
                setSelectedInstitutionId(nextId);
                setConfirmLeaveChecked(false);
                void loadWorkspaceDetails(nextId);
              }}
            />
            {selectedSummary ? (
              <div className="rounded-[var(--radius-md)] border border-[var(--color-border)] bg-[var(--color-surface-raised)] p-3 text-xs">
                <p className="font-semibold text-[var(--color-text)]">
                  Your Roles in {selectedSummary.institution.name}:{' '}
                  {selectedSummary.membership.roles
                    .map(formatInstitutionRoleLabel)
                    .join(', ')}
                </p>
                <p className="mt-1 font-mono text-[var(--color-text-muted)]">
                  Tenant ID: {selectedSummary.institution.id} · Slug:{' '}
                  {selectedSummary.institution.slug}
                </p>
              </div>
            ) : null}
          </div>
        ) : null}
      </section>

      {!persistenceConfigured ? (
        <StateSurface
          variant="error"
          badgeLabel="Persistence unconfigured"
          title="Institution persistence is not configured"
          description="Set up Firestore credentials or server repository configuration to persist institutional workspaces, cohorts, assignments, and consent records."
          actionLabel="Retry connection"
          onAction={() => void refreshAllInstitutions(selectedInstitutionId)}
        />
      ) : null}

      {actionError ? (
        <div
          role="alert"
          className="flex flex-col gap-3 rounded-[var(--radius-md)] border border-[var(--color-danger)] bg-[var(--color-danger-subtle)] p-4 text-sm text-[var(--color-danger-ink)] sm:flex-row sm:items-center sm:justify-between"
        >
          <div className="flex items-start gap-2.5">
            <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
            <div>
              <p className="font-medium">{actionError}</p>
              <p className="mt-0.5 text-xs opacity-90">
                Your unsaved inputs and active selections have been preserved.
              </p>
            </div>
          </div>
          <div className="flex shrink-0 items-center gap-2">
            <Button
              type="button"
              variant="secondary"
              size="sm"
              onClick={() => {
                if (lastRetryAction) {
                  void lastRetryAction();
                } else {
                  void refreshAllInstitutions(selectedInstitutionId);
                }
              }}
            >
              Retry
            </Button>
            <Button
              type="button"
              variant="ghost"
              size="sm"
              onClick={() => setActionError(null)}
            >
              Dismiss
            </Button>
          </div>
        </div>
      ) : null}

      <Tabs
        ariaLabel="Institution workspace sections"
        value={activeTab}
        onValueChange={setActiveTab}
        items={[
          {
            id: 'directory',
            label: `Workspaces & Create (${institutions.length})`,
            content: (
              <div className="grid gap-6 lg:grid-cols-2">
                <section className="rounded-[var(--radius-lg)] border border-[var(--color-border)] bg-[var(--color-surface)] p-5 shadow-[var(--shadow-sm)]">
                  <div className="mb-4 flex items-center gap-2">
                    <Building2
                      className="h-5 w-5 text-[var(--color-brand-primary-ink)]"
                      aria-hidden="true"
                    />
                    <h2 className="text-lg font-semibold text-[var(--color-text)]">
                      Your Active Institutions
                    </h2>
                  </div>

                  {institutions.length === 0 ? (
                    <div className="space-y-3">
                      <StateSurface
                        variant="empty"
                        title="No institutional memberships yet"
                        description="You are currently studying purely with your independent learner account. Create an institution workspace or ask an institution admin to add your account ID."
                        actionLabel="Refresh memberships"
                        onAction={() => void refreshAllInstitutions()}
                      />
                      <div className="flex flex-wrap items-center gap-2 text-xs">
                        <Link
                          href="/app/assignments"
                          className="inline-flex min-h-9 items-center gap-1.5 rounded-[var(--radius-md)] border border-[var(--color-border)] bg-[var(--color-surface-raised)] px-3 py-1.5 font-medium text-[var(--color-text)] hover:bg-[var(--color-brand-primary-subtle)]"
                        >
                          <ClipboardList className="h-3.5 w-3.5" aria-hidden="true" />
                          Go to Assignments &amp; Notices
                        </Link>
                        <Link
                          href="/app"
                          className="inline-flex min-h-9 items-center gap-1.5 rounded-[var(--radius-md)] border border-[var(--color-border)] bg-[var(--color-surface-raised)] px-3 py-1.5 font-medium text-[var(--color-text)] hover:bg-[var(--color-brand-primary-subtle)]"
                        >
                          <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
                          Back to Personal Learner Workspace (/app)
                        </Link>
                      </div>
                    </div>
                  ) : (
                    <ul className="space-y-3">
                      {institutions.map((item) => {
                        const isSelected =
                          item.institution.id === selectedInstitutionId;
                        return (
                          <li
                            key={item.institution.id}
                            className="rounded-[var(--radius-md)] border border-[var(--color-border)] bg-[var(--color-surface-raised)] p-4"
                          >
                            <div className="flex flex-wrap items-start justify-between gap-3">
                              <div className="min-w-0 flex-1">
                                <p className="text-sm font-semibold text-[var(--color-text)]">
                                  {item.institution.name}
                                </p>
                                <p className="mt-0.5 font-mono text-xs text-[var(--color-text-muted)]">
                                  /{item.institution.slug} · {item.institution.id}
                                </p>
                                {item.institution.description ? (
                                  <p className="mt-2 text-xs text-[var(--color-text-muted)]">
                                    {item.institution.description}
                                  </p>
                                ) : null}
                                <p className="mt-2 text-xs font-medium text-[var(--color-brand-primary-ink)]">
                                  Roles:{' '}
                                  {item.membership.roles
                                    .map(formatInstitutionRoleLabel)
                                    .join(', ')}
                                </p>
                              </div>
                              <Button
                                type="button"
                                size="sm"
                                variant={isSelected ? 'primary' : 'secondary'}
                                onClick={() => {
                                  setSelectedInstitutionId(item.institution.id);
                                  void loadWorkspaceDetails(item.institution.id);
                                }}
                              >
                                {isSelected ? 'Selected' : 'Inspect'}
                              </Button>
                            </div>
                          </li>
                        );
                      })}
                    </ul>
                  )}
                </section>

                <section className="rounded-[var(--radius-lg)] border border-[var(--color-border)] bg-[var(--color-surface)] p-5 shadow-[var(--shadow-sm)]">
                  <h2 className="text-lg font-semibold text-[var(--color-text)]">
                    Create Institution Workspace
                  </h2>
                  <p className="mt-1 text-xs text-[var(--color-text-muted)]">
                    Creating a workspace grants you the founding{' '}
                    <span className="font-mono">institution_admin</span> role for
                    that tenant only.
                  </p>

                  <form
                    onSubmit={(event) => void handleCreateInstitution(event)}
                    className="mt-4 space-y-4"
                  >
                    <Input
                      label="Institution Name"
                      required
                      placeholder="e.g. Horizon Academy"
                      value={instName}
                      onChange={(event) => setInstName(event.target.value)}
                    />
                    <Input
                      label="URL Slug"
                      required
                      placeholder="e.g. horizon-academy"
                      hint="3-64 lowercase alphanumeric characters (hyphens/underscores allowed internally)."
                      value={instSlug}
                      onChange={(event) => setInstSlug(event.target.value)}
                    />
                    <Textarea
                      label="Workspace Description"
                      placeholder="Describe cohorts, academic focus, or institutional guidelines."
                      rows={3}
                      value={instDescription}
                      onChange={(event) => setInstDescription(event.target.value)}
                    />
                    <Button type="submit" isLoading={creatingInst}>
                      Create Institution Workspace
                    </Button>
                  </form>
                </section>
              </div>
            ),
          },
          {
            id: 'memberships',
            label: `Memberships & Roles (${memberships.length})`,
            content: !activeInstitution ? (
              <StateSurface
                variant="empty"
                title="Select or create an institution first"
                description="Choose an institution workspace to view or administer tenant memberships and roles."
              />
            ) : (
              <div className="grid gap-6 lg:grid-cols-2">
                <section className="rounded-[var(--radius-lg)] border border-[var(--color-border)] bg-[var(--color-surface)] p-5 shadow-[var(--shadow-sm)]">
                  <div className="mb-3 flex items-center gap-2">
                    <Users
                      className="h-5 w-5 text-[var(--color-brand-primary-ink)]"
                      aria-hidden="true"
                    />
                    <h2 className="text-lg font-semibold text-[var(--color-text)]">
                      Tenant Memberships ({activeInstitution.name})
                    </h2>
                  </div>
                  <p className="mb-4 text-xs text-[var(--color-text-muted)]">
                    Rule enforced server-side: <span className="font-mono">membership !== admin</span>.
                    Only active institution admins can grant, modify, or suspend member roles.
                  </p>

                  {memberships.length === 0 ? (
                    <StateSurface
                      variant="empty"
                      title="No membership records loaded"
                      description="Refresh or check your institutional role scope."
                    />
                  ) : (
                    <ul className="space-y-2.5">
                      {memberships.map((mem) => (
                        <li
                          key={mem.id}
                          className="rounded-[var(--radius-md)] border border-[var(--color-border)] bg-[var(--color-surface-raised)] p-3 text-xs"
                        >
                          <div className="flex flex-wrap items-center justify-between gap-2">
                            <span className="font-mono font-semibold text-[var(--color-text)]">
                              {mem.userId}
                            </span>
                            <span className="rounded-[var(--radius-sm)] border border-[var(--color-border)] bg-[var(--color-surface)] px-2 py-0.5 font-semibold uppercase text-[var(--color-text-muted)]">
                              {mem.status}
                            </span>
                          </div>
                          <p className="mt-1.5 text-[var(--color-text-muted)]">
                            Roles: {mem.roles.map(formatInstitutionRoleLabel).join(', ')}
                          </p>
                        </li>
                      ))}
                    </ul>
                  )}
                </section>

                <section className="rounded-[var(--radius-lg)] border border-[var(--color-border)] bg-[var(--color-surface)] p-5 shadow-[var(--shadow-sm)]">
                  <h2 className="text-lg font-semibold text-[var(--color-text)]">
                    Administer Member Roles
                  </h2>
                  {!isAdmin ? (
                    <div className="mt-3 space-y-3">
                      <StateSurface
                        variant="denied"
                        badgeLabel="membership !== admin"
                        title="Institution admin role required"
                        description="Your membership in this tenant does not hold the institution_admin role. Joining as a student, teacher, evaluator, or guardian does not grant admin powers."
                      />
                      <div className="flex flex-wrap items-center gap-2 text-xs">
                        <Link
                          href={
                            selectedInstitutionId
                              ? `/app/assignments?institutionId=${encodeURIComponent(selectedInstitutionId)}`
                              : '/app/assignments'
                          }
                          className="inline-flex min-h-9 items-center gap-1.5 rounded-[var(--radius-md)] border border-[var(--color-border)] bg-[var(--color-surface-raised)] px-3 py-1.5 font-medium text-[var(--color-text)] hover:bg-[var(--color-brand-primary-subtle)]"
                        >
                          <ClipboardList className="h-3.5 w-3.5" aria-hidden="true" />
                          Open Targeted Assignments (/app/assignments)
                        </Link>
                        <Link
                          href="/app"
                          className="inline-flex min-h-9 items-center gap-1.5 rounded-[var(--radius-md)] border border-[var(--color-border)] bg-[var(--color-surface-raised)] px-3 py-1.5 font-medium text-[var(--color-text)] hover:bg-[var(--color-brand-primary-subtle)]"
                        >
                          <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
                          Personal Workspace (/app)
                        </Link>
                      </div>
                    </div>
                  ) : (
                    <form
                      onSubmit={(event) => void handleManageMembership(event)}
                      className="mt-4 space-y-4"
                    >
                      <Input
                        label="Target Universal Account ID"
                        required
                        placeholder="e.g. teacher-user-1"
                        value={targetUserId}
                        onChange={(event) => setTargetUserId(event.target.value)}
                      />

                      <fieldset className="space-y-2">
                        <legend className="text-sm font-medium text-[var(--color-text)]">
                          Assigned Institution Roles
                        </legend>
                        <div className="grid gap-2 sm:grid-cols-2">
                          {ALL_INSTITUTION_ROLES.map((role) => (
                            <Checkbox
                              key={role}
                              label={formatInstitutionRoleLabel(role)}
                              checked={targetRoles.includes(role)}
                              onChange={() => toggleTargetRole(role)}
                            />
                          ))}
                        </div>
                      </fieldset>

                      <Select
                        label="Membership Status"
                        value={targetStatus}
                        options={MEMBERSHIP_STATUS_OPTIONS}
                        onChange={(event) =>
                          setTargetStatus(
                            event.target.value as InstitutionMembershipStatusClient,
                          )
                        }
                      />

                      <Button
                        type="submit"
                        isLoading={savingMembership}
                        disabled={targetRoles.length === 0}
                      >
                        Save Membership
                      </Button>
                    </form>
                  )}
                </section>
              </div>
            ),
          },
          {
            id: 'cohorts',
            label: `Cohorts & Selective Notices (${cohorts.length})`,
            content: !activeInstitution ? (
              <StateSurface
                variant="empty"
                title="Select or create an institution first"
                description="Choose an institution workspace to inspect or manage classes, courses, batches, and selective distributions."
              />
            ) : (
              <div className="space-y-6">
                <section className="rounded-[var(--radius-lg)] border border-[var(--color-border)] bg-[var(--color-surface)] p-5 shadow-[var(--shadow-sm)]">
                  <h2 className="text-lg font-semibold text-[var(--color-text)]">
                    Cohorts &amp; Study Structures ({cohorts.length})
                  </h2>
                  <div className="mt-2 flex flex-wrap items-center gap-2">
                    <span className="inline-flex items-center gap-1.5 rounded-[var(--radius-sm)] border border-[var(--color-border)] bg-[var(--color-surface-raised)] px-2.5 py-1 text-xs font-semibold text-[var(--color-text-muted)]">
                      <ShieldCheck className="h-3.5 w-3.5" aria-hidden="true" />
                      Selective Non-Broadcast Distribution — Personal Study Plans Never Overwritten
                    </span>
                  </div>
                  {cohorts.length === 0 ? (
                    <div className="mt-3 space-y-3">
                      <StateSurface
                        variant="empty"
                        title="No cohorts visible for your account"
                        description="Teachers and admins can create classes, courses, batches, or groups to target distributions selectively."
                        actionLabel="Refresh cohorts"
                        onAction={() => void loadWorkspaceDetails(selectedInstitutionId)}
                      />
                      <div className="flex flex-wrap items-center gap-2 text-xs">
                        <Link
                          href={
                            selectedInstitutionId
                              ? `/app/assignments?institutionId=${encodeURIComponent(selectedInstitutionId)}`
                              : '/app/assignments'
                          }
                          className="inline-flex min-h-9 items-center gap-1.5 rounded-[var(--radius-md)] border border-[var(--color-border)] bg-[var(--color-surface-raised)] px-3 py-1.5 font-medium text-[var(--color-text)] hover:bg-[var(--color-brand-primary-subtle)]"
                        >
                          <ClipboardList className="h-3.5 w-3.5" aria-hidden="true" />
                          View Assignments &amp; Notices (/app/assignments)
                        </Link>
                        <Link
                          href="/app"
                          className="inline-flex min-h-9 items-center gap-1.5 rounded-[var(--radius-md)] border border-[var(--color-border)] bg-[var(--color-surface-raised)] px-3 py-1.5 font-medium text-[var(--color-text)] hover:bg-[var(--color-brand-primary-subtle)]"
                        >
                          <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
                          Personal Workspace (/app)
                        </Link>
                      </div>
                    </div>
                  ) : (
                    <div className="mt-4 grid gap-3 sm:grid-cols-2">
                      {cohorts.map((cohort) => (
                        <article
                          key={cohort.id}
                          className="rounded-[var(--radius-md)] border border-[var(--color-border)] bg-[var(--color-surface-raised)] p-4 text-xs"
                        >
                          <div className="flex items-start justify-between gap-2">
                            <div>
                              <h3 className="text-sm font-semibold text-[var(--color-text)]">
                                {cohort.name}
                              </h3>
                              <p className="mt-0.5 font-mono text-[var(--color-text-muted)]">
                                {cohort.code} · {cohort.kind} · {cohort.academicTerm}
                              </p>
                            </div>
                            <span className="rounded-[var(--radius-sm)] border border-[var(--color-border)] bg-[var(--color-surface)] px-2 py-0.5 font-semibold uppercase text-[var(--color-text-muted)]">
                              {cohort.status}
                            </span>
                          </div>
                          {cohort.description ? (
                            <p className="mt-2 text-[var(--color-text-muted)]">
                              {cohort.description}
                            </p>
                          ) : null}
                          <p className="mt-2 font-mono text-[var(--color-text-muted)]">
                            Cohort ID: {cohort.id}
                          </p>
                          <p className="mt-1 text-[var(--color-text-muted)]">
                            Teachers ({cohort.teacherUserIds.length}):{' '}
                            {cohort.teacherUserIds.join(', ') || 'None'} · Students (
                            {cohort.studentUserIds.length}):{' '}
                            {cohort.studentUserIds.join(', ') || 'None'}
                          </p>
                        </article>
                      ))}
                    </div>
                  )}
                </section>

                {isStaff ? (
                  <div className="grid gap-6 lg:grid-cols-2">
                    <section className="rounded-[var(--radius-lg)] border border-[var(--color-border)] bg-[var(--color-surface)] p-5 shadow-[var(--shadow-sm)]">
                      <h3 className="text-base font-semibold text-[var(--color-text)]">
                        Create Cohort
                      </h3>
                      <form
                        onSubmit={(event) => void handleCreateCohort(event)}
                        className="mt-4 space-y-3"
                      >
                        <Select
                          label="Structure Kind"
                          value={cohortKind}
                          options={COHORT_KIND_OPTIONS}
                          onChange={(event) =>
                            setCohortKind(event.target.value as CohortStructureKindClient)
                          }
                        />
                        <Input
                          label="Cohort Name"
                          required
                          placeholder="e.g. Physics Grade 12 - Section A"
                          value={cohortName}
                          onChange={(event) => setCohortName(event.target.value)}
                        />
                        <div className="grid gap-3 sm:grid-cols-2">
                          <Input
                            label="Cohort Code"
                            required
                            placeholder="e.g. PHY-12A"
                            value={cohortCode}
                            onChange={(event) => setCohortCode(event.target.value)}
                          />
                          <Input
                            label="Academic Term"
                            required
                            placeholder="e.g. 2026-2027"
                            value={cohortTerm}
                            onChange={(event) => setCohortTerm(event.target.value)}
                          />
                        </div>
                        <Textarea
                          label="Description"
                          rows={2}
                          value={cohortDescription}
                          onChange={(event) =>
                            setCohortDescription(event.target.value)
                          }
                        />
                        <Input
                          label="Teacher User IDs (comma-separated)"
                          placeholder="e.g. teacher-1"
                          value={cohortTeachersCsv}
                          onChange={(event) =>
                            setCohortTeachersCsv(event.target.value)
                          }
                        />
                        <Input
                          label="Student User IDs (comma-separated)"
                          placeholder="e.g. student-1, student-2"
                          value={cohortStudentsCsv}
                          onChange={(event) =>
                            setCohortStudentsCsv(event.target.value)
                          }
                        />
                        <Button type="submit" isLoading={creatingCohort}>
                          Create Cohort
                        </Button>
                      </form>
                    </section>

                    <div className="space-y-6">
                      <section className="rounded-[var(--radius-lg)] border border-[var(--color-border)] bg-[var(--color-surface)] p-5 shadow-[var(--shadow-sm)]">
                        <h3 className="text-base font-semibold text-[var(--color-text)]">
                          Update Cohort Roster
                        </h3>
                        {cohorts.length === 0 ? (
                          <p className="mt-2 text-xs text-[var(--color-text-muted)]">
                            Create a cohort first to manage its teacher and student
                            rosters.
                          </p>
                        ) : (
                          <form
                            onSubmit={(event) => void handleUpdateCohortRoster(event)}
                            className="mt-4 space-y-3"
                          >
                            <Select
                              label="Target Cohort"
                              value={rosterCohortId}
                              options={cohortOptions}
                              onChange={(event) => {
                                const id = event.target.value;
                                setRosterCohortId(id);
                                const found = cohorts.find((c) => c.id === id);
                                if (found) {
                                  setRosterTeachersCsv(
                                    found.teacherUserIds.join(', '),
                                  );
                                  setRosterStudentsCsv(
                                    found.studentUserIds.join(', '),
                                  );
                                  setRosterStatus(found.status);
                                }
                              }}
                            />
                            <Input
                              label="Teacher User IDs (comma-separated)"
                              value={rosterTeachersCsv}
                              onChange={(event) =>
                                setRosterTeachersCsv(event.target.value)
                              }
                            />
                            <Input
                              label="Student User IDs (comma-separated)"
                              value={rosterStudentsCsv}
                              onChange={(event) =>
                                setRosterStudentsCsv(event.target.value)
                              }
                            />
                            <Select
                              label="Cohort Status"
                              value={rosterStatus}
                              options={[
                                { value: 'active', label: 'Active' },
                                { value: 'archived', label: 'Archived' },
                              ]}
                              onChange={(event) =>
                                setRosterStatus(
                                  event.target.value as 'active' | 'archived',
                                )
                              }
                            />
                            <Button type="submit" isLoading={updatingRoster}>
                              Save Cohort Roster
                            </Button>
                          </form>
                        )}
                      </section>

                      <section className="rounded-[var(--radius-lg)] border border-[var(--color-border)] bg-[var(--color-surface)] p-5 shadow-[var(--shadow-sm)]">
                        <h3 className="text-base font-semibold text-[var(--color-text)]">
                          Publish Selective Notice / Resource
                        </h3>
                        <p className="mt-1 text-xs text-[var(--color-text-muted)]">
                          Broadcasts without explicit cohort or learner IDs are blocked.
                        </p>
                        <form
                          onSubmit={(event) =>
                            void handlePublishSelectiveNotice(event)
                          }
                          className="mt-4 space-y-3"
                        >
                          <Input
                            label="Notice Title"
                            required
                            placeholder="e.g. Lab Safety Briefing"
                            value={noticeTitle}
                            onChange={(event) => setNoticeTitle(event.target.value)}
                          />
                          <Textarea
                            label="Notice Details"
                            rows={2}
                            value={noticeBody}
                            onChange={(event) => setNoticeBody(event.target.value)}
                          />
                          <div className="grid gap-3 sm:grid-cols-2">
                            <Select
                              label="Resource Kind"
                              value={noticeKind}
                              options={DISTRIBUTION_KIND_OPTIONS}
                              onChange={(event) =>
                                setNoticeKind(
                                  event.target.value as
                                    | 'notice'
                                    | 'syllabus_ref'
                                    | 'resource_ref'
                                    | 'schedule_notice',
                                )
                              }
                            />
                            <Select
                              label="Targeting Scope"
                              value={noticeScope}
                              options={[
                                { value: 'cohort', label: 'Selected Cohorts' },
                                {
                                  value: 'selected_learners',
                                  label: 'Selected Learners',
                                },
                              ]}
                              onChange={(event) =>
                                setNoticeScope(
                                  event.target.value as
                                    | 'cohort'
                                    | 'selected_learners',
                                )
                              }
                            />
                          </div>
                          {noticeScope === 'cohort' ? (
                            <Input
                              label="Target Cohort IDs (comma-separated)"
                              required
                              placeholder="e.g. cohort_abc123"
                              value={noticeCohortIdsCsv}
                              onChange={(event) =>
                                setNoticeCohortIdsCsv(event.target.value)
                              }
                            />
                          ) : (
                            <Input
                              label="Target Learner User IDs (comma-separated)"
                              required
                              placeholder="e.g. student-1"
                              value={noticeLearnersCsv}
                              onChange={(event) =>
                                setNoticeLearnersCsv(event.target.value)
                              }
                            />
                          )}
                          <Button type="submit" isLoading={publishingNotice}>
                            Publish Selective Notice
                          </Button>
                        </form>
                      </section>
                    </div>
                  </div>
                ) : null}

                {distributions.length > 0 ? (
                  <section className="rounded-[var(--radius-lg)] border border-[var(--color-border)] bg-[var(--color-surface)] p-5 shadow-[var(--shadow-sm)]">
                    <h3 className="text-base font-semibold text-[var(--color-text)]">
                      Selective Notices Targeted to You ({distributions.length})
                    </h3>
                    <ul className="mt-3 space-y-2.5">
                      {distributions.map((dist) => (
                        <li
                          key={dist.id}
                          className="rounded-[var(--radius-md)] border border-[var(--color-border)] bg-[var(--color-surface-raised)] p-3 text-xs"
                        >
                          <div className="flex flex-wrap items-center justify-between gap-2">
                            <span className="text-sm font-semibold text-[var(--color-text)]">
                              {dist.title}
                            </span>
                            <span className="rounded-[var(--radius-sm)] border border-[var(--color-border)] bg-[var(--color-surface)] px-2 py-0.5 font-mono text-[var(--color-text-muted)]">
                              {dist.resourceKind}
                            </span>
                          </div>
                          {dist.body ? (
                            <p className="mt-1.5 text-[var(--color-text-muted)]">
                              {dist.body}
                            </p>
                          ) : null}
                        </li>
                      ))}
                    </ul>
                  </section>
                ) : null}
              </div>
            ),
          },
          {
            id: 'consents',
            label: `Privacy Consents & Leave (${consents.filter((c) => c.status === 'active').length})`,
            content: !activeInstitution ? (
              <StateSurface
                variant="empty"
                title="Select or create an institution first"
                description="Choose an institution workspace to manage revocable personal-share consents or leave that tenant."
              />
            ) : (
              <div className="grid gap-6 lg:grid-cols-2">
                <section className="rounded-[var(--radius-lg)] border border-[var(--color-border)] bg-[var(--color-surface)] p-5 shadow-[var(--shadow-sm)]">
                  <div className="mb-2 flex items-center gap-2">
                    <ShieldCheck
                      className="h-5 w-5 text-[var(--color-brand-primary-ink)]"
                      aria-hidden="true"
                    />
                    <h2 className="text-lg font-semibold text-[var(--color-text)]">
                      Revocable Personal-Share Consents
                    </h2>
                  </div>
                  <p className="text-xs text-[var(--color-text-muted)]">
                    Personal Study Buddy notes, bookmarks, private study plans, and
                    self-practice attempts stay isolated by default. Grant or revoke
                    summary visibility for{' '}
                    <span className="font-semibold text-[var(--color-text)]">
                      {activeInstitution.name}
                    </span>{' '}
                    at any time.
                  </p>

                  <ul className="mt-4 space-y-3">
                    {PERSONAL_SHARE_CONSENT_SCOPE_DEFINITIONS.map((def) => {
                      const record = consents.find(
                        (item) =>
                          item.institutionId === activeInstitution.id &&
                          item.scope === def.scope,
                      );
                      const isActive = record?.status === 'active';
                      return (
                        <li
                          key={def.scope}
                          className="rounded-[var(--radius-md)] border border-[var(--color-border)] bg-[var(--color-surface-raised)] p-4"
                        >
                          <div className="flex flex-wrap items-start justify-between gap-3">
                            <div className="min-w-0 flex-1 space-y-1">
                              <div className="flex items-center gap-2">
                                <span className="text-sm font-semibold text-[var(--color-text)]">
                                  {def.label}
                                </span>
                                {isActive ? (
                                  <span className="inline-flex items-center gap-1 rounded-[var(--radius-sm)] border border-[var(--color-success)] bg-[var(--color-success-subtle)] px-2 py-0.5 text-xs font-semibold text-[var(--color-success-ink)]">
                                    <CheckCircle2
                                      className="h-3 w-3"
                                      aria-hidden="true"
                                    />
                                    Shared (active)
                                  </span>
                                ) : (
                                  <span className="inline-flex items-center gap-1 rounded-[var(--radius-sm)] border border-[var(--color-border)] bg-[var(--color-surface)] px-2 py-0.5 text-xs font-semibold text-[var(--color-text-muted)]">
                                    <Lock className="h-3 w-3" aria-hidden="true" />
                                    {record?.status === 'revoked'
                                      ? 'Private (revoked)'
                                      : 'Private (not shared)'}
                                  </span>
                                )}
                              </div>
                              <p className="text-xs text-[var(--color-text-muted)]">
                                {def.description}
                              </p>
                            </div>
                            <Button
                              type="button"
                              size="sm"
                              variant={isActive ? 'secondary' : 'primary'}
                              isLoading={updatingConsentScope === def.scope}
                              onClick={() =>
                                void handleConsentToggle(def.scope, isActive)
                              }
                            >
                              {isActive ? 'Revoke Consent' : 'Grant Consent'}
                            </Button>
                          </div>
                        </li>
                      );
                    })}
                  </ul>
                </section>

                <section className="rounded-[var(--radius-lg)] border border-[var(--color-border)] bg-[var(--color-surface)] p-5 shadow-[var(--shadow-sm)]">
                  <div className="mb-2 flex items-center gap-2">
                    <ShieldAlert
                      className="h-5 w-5 text-[var(--color-warning-ink)]"
                      aria-hidden="true"
                    />
                    <h2 className="text-lg font-semibold text-[var(--color-text)]">
                      Non-Destructive Institution Exit
                    </h2>
                  </div>
                  <p className="text-xs text-[var(--color-text-muted)]">
                    Leaving <span className="font-semibold">{activeInstitution.name}</span>{' '}
                    revokes your tenant membership visibility only. Your universal
                    Study Buddy account, personal study plans, goals, notes,
                    bookmarks, and personal exam attempts remain completely intact.
                  </p>
                  <p className="mt-2 text-xs text-[var(--color-text-muted)]">
                    Note: If you are the last active <span className="font-mono">institution_admin</span>,
                    transfer admin responsibilities to another active member before leaving.
                  </p>

                  <div className="mt-4 space-y-4 rounded-[var(--radius-md)] border border-[var(--color-border)] bg-[var(--color-surface-raised)] p-4">
                    <Checkbox
                      label="I understand leaving revokes tenant access while keeping my personal Study Buddy account and personal records untouched."
                      checked={confirmLeaveChecked}
                      onChange={(event) =>
                        setConfirmLeaveChecked(event.target.checked)
                      }
                    />
                    <Button
                      type="button"
                      variant="danger"
                      disabled={!confirmLeaveChecked}
                      isLoading={leavingInstitution}
                      onClick={() => void handleLeaveInstitution()}
                    >
                      <LogOut className="h-4 w-4" aria-hidden="true" />
                      Leave Institution
                    </Button>
                  </div>
                </section>
              </div>
            ),
          },
        ]}
      />
    </div>
  );
}
