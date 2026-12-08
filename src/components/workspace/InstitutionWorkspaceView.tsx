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
  Plus,
  RefreshCw,
  ShieldAlert,
  ShieldCheck,
  UserPlus,
  Users,
} from 'lucide-react';
import { StateSurface } from '@/components/feedback/StateSurface';
import { WorkspaceIcon } from '@/components/layout/WorkspaceIcons';
import {
  Button,
  Checkbox,
  Input,
  MetricStatTile,
  Modal,
  Select,
  Tabs,
  Textarea,
  useToast,
  type SelectOption,
} from '@/components/ui';
import {
  ActionDrawerForm,
  CardActionMenu,
  CompactFilterBar,
  WorkspacePageHeader,
} from '@/components/workspace/WorkspaceChrome';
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

  const normalizedInitialTab =
    initialActiveTab === 'cohorts' ? 'directory' : initialActiveTab;
  const [activeTab, setActiveTab] = useState<string>(normalizedInitialTab);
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

  // Progressive disclosure drawers & confirmation modal
  const [createInstDrawerOpen, setCreateInstDrawerOpen] = useState(false);
  const [addMemberDrawerOpen, setAddMemberDrawerOpen] = useState(false);
  const [createCohortDrawerOpen, setCreateCohortDrawerOpen] = useState(false);
  const [updateRosterDrawerOpen, setUpdateRosterDrawerOpen] = useState(false);
  const [publishNoticeDrawerOpen, setPublishNoticeDrawerOpen] = useState(false);
  const [leaveModalOpen, setLeaveModalOpen] = useState(false);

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
  const [cohortSearchQuery, setCohortSearchQuery] = useState('');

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
      setCreateInstDrawerOpen(false);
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
      setAddMemberDrawerOpen(false);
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
      setCreateCohortDrawerOpen(false);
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

      setUpdateRosterDrawerOpen(false);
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
      setPublishNoticeDrawerOpen(false);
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
      setLeaveModalOpen(false);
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

  const activeConsentsCount = consents.filter(
    (c) => c.status === 'active',
  ).length;
  const activeRoleLabels = callerRoles.map(formatInstitutionRoleLabel);
  const normalizedCohortSearch = cohortSearchQuery.trim().toLowerCase();
  const filteredCohorts = cohorts.filter((cohort) => {
    if (!normalizedCohortSearch) return true;
    const hay = `${cohort.name} ${cohort.code} ${cohort.kind} ${cohort.academicTerm}`.toLowerCase();
    return hay.includes(normalizedCohortSearch);
  });

  const assignmentsHref = selectedInstitutionId
    ? `/app/assignments?institutionId=${encodeURIComponent(selectedInstitutionId)}`
    : '/app/assignments';

  return (
    <div className="mx-auto flex w-full max-w-6xl flex-col gap-6 px-4 py-6 sm:px-6 lg:px-8">
      <WorkspacePageHeader
        groupLabel="Institutions"
        title="Institutions, Roles & Cohorts"
        subtitle="Manage your school and coaching memberships, class cohorts, announcements, and sharing preferences."
        infoPopover={{
          label: 'Your personal data stays yours',
          title: 'Your personal study data stays yours',
          body: 'Your personal study data stays yours — leaving an institution never deletes your history, goals, study plans, or notes. Admin controls stay limited to assigned institution admins.',
        }}
        secondaryActions={[
          ...(activeInstitution && isAdmin
            ? [
                {
                  id: 'add-member',
                  label: 'Add Member',
                  onSelect: () => setAddMemberDrawerOpen(true),
                },
              ]
            : []),
          ...(activeInstitution && isStaff
            ? [
                {
                  id: 'create-cohort',
                  label: 'Create Cohort',
                  onSelect: () => setCreateCohortDrawerOpen(true),
                },
                {
                  id: 'publish-notice',
                  label: 'Publish Notice',
                  onSelect: () => setPublishNoticeDrawerOpen(true),
                },
              ]
            : []),
          {
            id: 'assignments',
            label: 'Assignments',
            href: assignmentsHref,
          },
          {
            id: 'refresh',
            label: loadingWorkspace ? 'Refreshing...' : 'Refresh',
            onSelect: () => void refreshAllInstitutions(selectedInstitutionId),
          },
        ]}
        actions={
          <Button
            type="button"
            variant="primary"
            size="sm"
            onClick={() => setCreateInstDrawerOpen(true)}
          >
            <Plus className="h-4 w-4 shrink-0" aria-hidden="true" />
            <span>New Institution</span>
          </Button>
        }
      />

      {/* KPI Strip */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <MetricStatTile
          label="Institutions"
          value={institutions.length}
          caption="Active memberships on your account"
          icon={<WorkspaceIcon id="building" size={16} />}
          tone="primary"
        />
        <MetricStatTile
          label="Active Roles"
          value={activeRoleLabels.length}
          caption={
            activeRoleLabels.length > 0
              ? activeRoleLabels.join(', ')
              : 'No institution selected'
          }
          icon={<WorkspaceIcon id="shield" size={16} />}
          tone="secondary"
        />
        <MetricStatTile
          label="Cohorts"
          value={cohorts.length}
          caption={
            activeInstitution
              ? `Visible in ${activeInstitution.name}`
              : 'Select an institution'
          }
          icon={<WorkspaceIcon id="layers" size={16} />}
          tone="accent"
        />
        <MetricStatTile
          label="Notices"
          value={distributions.length}
          caption="Announcements shared with your class"
          icon={<WorkspaceIcon id="clipboard" size={16} />}
          tone="success"
        />
      </div>

      {/* Institution Switcher */}
      {institutions.length > 0 ? (
        <section
          aria-label="Active institution selector"
          className="rounded-[var(--radius-lg)] border border-[var(--color-border)] bg-[var(--color-surface)] p-4 shadow-[var(--shadow-sm)] sm:p-5"
        >
          <div className="flex flex-col gap-3 lg:flex-row lg:items-end lg:justify-between">
            <div className="flex flex-wrap items-center gap-2">
              {institutions.map((item) => {
                const active = item.institution.id === selectedInstitutionId;
                return (
                  <button
                    key={item.institution.id}
                    type="button"
                    aria-pressed={active}
                    onClick={() => {
                      setSelectedInstitutionId(item.institution.id);
                      setConfirmLeaveChecked(false);
                      void loadWorkspaceDetails(item.institution.id);
                    }}
                    className={
                      active
                        ? 'inline-flex min-h-10 items-center gap-2 rounded-[var(--radius-md)] border border-[var(--color-brand-primary)] bg-[var(--color-brand-primary)] px-3.5 py-1.5 text-xs font-semibold text-[var(--color-brand-primary-fg)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--color-focus)]'
                        : 'inline-flex min-h-10 items-center gap-2 rounded-[var(--radius-md)] border border-[var(--color-border)] bg-[var(--color-surface-raised)] px-3.5 py-1.5 text-xs font-medium text-[var(--color-text)] hover:bg-[var(--color-brand-primary-subtle)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--color-focus)]'
                    }
                  >
                    <Building2 className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                    <span>{item.institution.name}</span>
                  </button>
                );
              })}
            </div>
            <div className="w-full sm:w-72">
              <Select
                label="Active Institution"
                value={selectedInstitutionId}
                options={institutionOptions}
                onChange={(event) => {
                  const nextId = event.target.value;
                  setSelectedInstitutionId(nextId);
                  setConfirmLeaveChecked(false);
                  void loadWorkspaceDetails(nextId);
                }}
              />
            </div>
          </div>
        </section>
      ) : null}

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
            label: `Overview & Cohorts (${institutions.length})`,
            content: (
              <div className="space-y-6">
                <section className="rounded-[var(--radius-lg)] border border-[var(--color-border)] bg-[var(--color-surface)] p-5 shadow-[var(--shadow-sm)]">
                  <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
                    <div className="flex items-center gap-2">
                      <Building2
                        className="h-5 w-5 text-[var(--color-brand-primary-ink)]"
                        aria-hidden="true"
                      />
                      <h2 className="text-lg font-semibold text-[var(--color-text)]">
                        Your Active Institutions
                      </h2>
                    </div>
                    <Button
                      type="button"
                      size="sm"
                      variant="secondary"
                      onClick={() => setCreateInstDrawerOpen(true)}
                    >
                      <Plus className="h-4 w-4 shrink-0" aria-hidden="true" />
                      <span>New Institution</span>
                    </Button>
                  </div>

                  {institutions.length === 0 ? (
                    <div className="space-y-3">
                      <StateSurface
                        variant="empty"
                        title="No institutional memberships yet"
                        description="You are currently studying purely with your independent learner account. Create an institution workspace or ask an institution admin to add your account ID."
                        actionLabel="New Institution"
                        onAction={() => setCreateInstDrawerOpen(true)}
                        secondaryActionLabel="Back to Learner Overview"
                        secondaryActionHref="/app"
                      />
                      <div className="flex flex-wrap items-center gap-2 text-xs">
                        <Link
                          href="/app/assignments"
                          className="inline-flex min-h-9 items-center gap-1.5 rounded-[var(--radius-md)] border border-[var(--color-border)] bg-[var(--color-surface-raised)] px-3 py-1.5 font-medium text-[var(--color-text)] hover:bg-[var(--color-brand-primary-subtle)]"
                        >
                          <ClipboardList className="h-3.5 w-3.5" aria-hidden="true" />
                          <span>Go to Assignments &amp; Notices</span>
                        </Link>
                        <Link
                          href="/app"
                          className="inline-flex min-h-9 items-center gap-1.5 rounded-[var(--radius-md)] border border-[var(--color-border)] bg-[var(--color-surface-raised)] px-3 py-1.5 font-medium text-[var(--color-text)] hover:bg-[var(--color-brand-primary-subtle)]"
                        >
                          <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
                          <span>Back to Personal Learner Workspace (/app)</span>
                        </Link>
                      </div>
                    </div>
                  ) : (
                    <ul className="grid gap-3 md:grid-cols-2">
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
                              <div className="flex shrink-0 items-center gap-1.5">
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
                                <CardActionMenu
                                  ariaLabel={`Actions for ${item.institution.name}`}
                                  items={[
                                    {
                                      id: 'view-assignments',
                                      label: 'View Assignments',
                                      href: `/app/assignments?institutionId=${encodeURIComponent(item.institution.id)}`,
                                    },
                                    {
                                      id: 'members-roles',
                                      label: 'Members & Roles',
                                      onSelect: () => {
                                        setSelectedInstitutionId(item.institution.id);
                                        setActiveTab('memberships');
                                        void loadWorkspaceDetails(item.institution.id);
                                      },
                                    },
                                  ]}
                                />
                              </div>
                            </div>
                          </li>
                        );
                      })}
                    </ul>
                  )}
                </section>

                <section className="rounded-[var(--radius-lg)] border border-[var(--color-border)] bg-[var(--color-surface)] p-5 shadow-[var(--shadow-sm)]">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div>
                      <h2 className="text-lg font-semibold text-[var(--color-text)]">
                        Cohorts &amp; Study Structures ({cohorts.length})
                      </h2>
                      <p className="mt-1 text-xs text-[var(--color-text-muted)]">
                        Classes and study groups shared with you never change your personal study plan.
                      </p>
                    </div>
                    {activeInstitution && isStaff ? (
                      <Button
                        type="button"
                        size="sm"
                        variant="secondary"
                        onClick={() => setCreateCohortDrawerOpen(true)}
                      >
                        <Plus className="h-4 w-4 shrink-0" aria-hidden="true" />
                        <span>Create Cohort</span>
                      </Button>
                    ) : null}
                  </div>

                  {activeInstitution && cohorts.length > 0 ? (
                    <div className="mt-4">
                      <CompactFilterBar
                        searchAriaLabel="Search cohorts"
                        searchPlaceholder="Filter by cohort name, code, or term..."
                        searchValue={cohortSearchQuery}
                        onSearchChange={setCohortSearchQuery}
                        onReset={() => setCohortSearchQuery('')}
                      />
                    </div>
                  ) : null}

                  {!activeInstitution ? (
                    <div className="mt-4">
                      <StateSurface
                        compact
                        variant="empty"
                        title="Select or create an institution first"
                        description="Choose an institution to view or manage classes, courses, batches, and announcements."
                      />
                    </div>
                  ) : cohorts.length === 0 ? (
                    <div className="mt-4 space-y-3">
                      <StateSurface
                        variant="empty"
                        title="No cohorts visible for your account"
                        description="Teachers and admins can create classes, courses, batches, or groups to share work selectively."
                        actionLabel={isStaff ? 'Create Cohort' : 'Refresh cohorts'}
                        onAction={() =>
                          isStaff
                            ? setCreateCohortDrawerOpen(true)
                            : void loadWorkspaceDetails(selectedInstitutionId)
                        }
                      />
                      <div className="flex flex-wrap items-center gap-2 text-xs">
                        <Link
                          href={assignmentsHref}
                          className="inline-flex min-h-9 items-center gap-1.5 rounded-[var(--radius-md)] border border-[var(--color-border)] bg-[var(--color-surface-raised)] px-3 py-1.5 font-medium text-[var(--color-text)] hover:bg-[var(--color-brand-primary-subtle)]"
                        >
                          <ClipboardList className="h-3.5 w-3.5" aria-hidden="true" />
                          <span>View Assignments &amp; Notices</span>
                        </Link>
                        <Link
                          href="/app"
                          className="inline-flex min-h-9 items-center gap-1.5 rounded-[var(--radius-md)] border border-[var(--color-border)] bg-[var(--color-surface-raised)] px-3 py-1.5 font-medium text-[var(--color-text)] hover:bg-[var(--color-brand-primary-subtle)]"
                        >
                          <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
                          <span>Personal Study Home</span>
                        </Link>
                      </div>
                    </div>
                  ) : filteredCohorts.length === 0 ? (
                    <div className="mt-4">
                      <StateSurface
                        compact
                        variant="empty"
                        title="No cohorts match your search"
                        description="Clear the search query to see all cohorts in this institution."
                        actionLabel="Reset search"
                        onAction={() => setCohortSearchQuery('')}
                      />
                    </div>
                  ) : (
                    <div className="mt-4 grid gap-3 sm:grid-cols-2">
                      {filteredCohorts.map((cohort) => (
                        <article
                          key={cohort.id}
                          className="flex flex-col justify-between rounded-[var(--radius-md)] border border-[var(--color-border)] bg-[var(--color-surface-raised)] p-4 text-xs"
                        >
                          <div>
                            <div className="flex items-start justify-between gap-2">
                              <div>
                                <h3 className="text-sm font-semibold text-[var(--color-text)]">
                                  {cohort.name}
                                </h3>
                                <p className="mt-0.5 text-[var(--color-text-muted)]">
                                  {cohort.code} · {cohort.kind} · {cohort.academicTerm}
                                </p>
                              </div>
                              <div className="flex items-center gap-1.5">
                                <span className="rounded-[var(--radius-sm)] border border-[var(--color-border)] bg-[var(--color-surface)] px-2 py-0.5 font-semibold uppercase text-[var(--color-text-muted)]">
                                  {cohort.status}
                                </span>
                                {isStaff ? (
                                  <CardActionMenu
                                    ariaLabel={`Actions for ${cohort.name}`}
                                    items={[
                                      {
                                        id: 'update-roster',
                                        label: 'Update Cohort Roster',
                                        onSelect: () => {
                                          setRosterCohortId(cohort.id);
                                          setRosterTeachersCsv(cohort.teacherUserIds.join(', '));
                                          setRosterStudentsCsv(cohort.studentUserIds.join(', '));
                                          setRosterStatus(cohort.status);
                                          setUpdateRosterDrawerOpen(true);
                                        },
                                      },
                                    ]}
                                  />
                                ) : null}
                              </div>
                            </div>
                            {cohort.description ? (
                              <p className="mt-2 text-[var(--color-text-muted)]">
                                {cohort.description}
                              </p>
                            ) : null}
                            <p className="mt-2 text-[var(--color-text-muted)]">
                              Teachers ({cohort.teacherUserIds.length}):{' '}
                              {cohort.teacherUserIds.join(', ') || 'None'} · Students (
                              {cohort.studentUserIds.length}):{' '}
                              {cohort.studentUserIds.join(', ') || 'None'}
                            </p>
                          </div>
                          {isStaff ? (
                            <div className="mt-3 flex justify-end border-t border-[var(--color-divider)] pt-2.5">
                              <Button
                                type="button"
                                size="sm"
                                variant="secondary"
                                onClick={() => {
                                  setRosterCohortId(cohort.id);
                                  setRosterTeachersCsv(cohort.teacherUserIds.join(', '));
                                  setRosterStudentsCsv(cohort.studentUserIds.join(', '));
                                  setRosterStatus(cohort.status);
                                  setUpdateRosterDrawerOpen(true);
                                }}
                              >
                                Update Cohort Roster
                              </Button>
                            </div>
                          ) : null}
                        </article>
                      ))}
                    </div>
                  )}
                </section>
              </div>
            ),
          },
          {
            id: 'memberships',
            label: `Members & Roles (${memberships.length})`,
            content: !activeInstitution ? (
              <StateSurface
                variant="empty"
                title="Select or create an institution first"
                description="Choose an institution to view or manage member roles."
              />
            ) : (
              <div className="space-y-6">
                {!isAdmin ? (
                  <section className="rounded-[var(--radius-lg)] border border-[var(--color-border)] bg-[var(--color-surface)] p-5 shadow-[var(--shadow-sm)] space-y-3">
                    <StateSurface
                      variant="denied"
                      badgeLabel="Admin role required"
                      title="Institution admin role required"
                      description="Your current membership does not include Institution Admin permissions. Joining as a student, teacher, evaluator, or guardian does not grant admin access."
                    />
                    <div className="flex flex-wrap items-center gap-2 text-xs">
                      <Link
                        href={assignmentsHref}
                        className="inline-flex min-h-9 items-center gap-1.5 rounded-[var(--radius-md)] border border-[var(--color-border)] bg-[var(--color-surface-raised)] px-3 py-1.5 font-medium text-[var(--color-text)] hover:bg-[var(--color-brand-primary-subtle)]"
                      >
                        <ClipboardList className="h-3.5 w-3.5" aria-hidden="true" />
                        <span>Open Assignments</span>
                      </Link>
                      <Link
                        href="/app"
                        className="inline-flex min-h-9 items-center gap-1.5 rounded-[var(--radius-md)] border border-[var(--color-border)] bg-[var(--color-surface-raised)] px-3 py-1.5 font-medium text-[var(--color-text)] hover:bg-[var(--color-brand-primary-subtle)]"
                      >
                        <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
                        <span>Personal Study Home</span>
                      </Link>
                    </div>
                  </section>
                ) : null}

                <section className="rounded-[var(--radius-lg)] border border-[var(--color-border)] bg-[var(--color-surface)] p-5 shadow-[var(--shadow-sm)]">
                  <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
                    <div className="flex items-center gap-2">
                      <Users
                        className="h-5 w-5 text-[var(--color-brand-primary-ink)]"
                        aria-hidden="true"
                      />
                      <h2 className="text-lg font-semibold text-[var(--color-text)]">
                        Member Directory ({activeInstitution.name})
                      </h2>
                    </div>
                    {isAdmin ? (
                      <Button
                        type="button"
                        size="sm"
                        variant="primary"
                        onClick={() => setAddMemberDrawerOpen(true)}
                      >
                        <UserPlus className="h-4 w-4 shrink-0" aria-hidden="true" />
                        <span>Add Member</span>
                      </Button>
                    ) : null}
                  </div>
                  <p className="mb-4 text-xs text-[var(--color-text-muted)]">
                    Only active Institution Admins can add members, change roles, or suspend access.
                  </p>

                  {memberships.length === 0 ? (
                    <StateSurface
                      variant="empty"
                      title="No membership records loaded"
                      description="Refresh or check your institutional role scope."
                    />
                  ) : (
                    <>
                      {/* Mobile < sm card list */}
                      <ul className="space-y-2.5 sm:hidden">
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

                      {/* Desktop sm+ table */}
                      <div className="hidden overflow-x-auto rounded-[var(--radius-md)] border border-[var(--color-border)] sm:block">
                        <table className="min-w-full divide-y divide-[var(--color-divider)] text-left text-xs">
                          <thead className="bg-[var(--color-surface-raised)] text-[var(--color-text-muted)]">
                            <tr>
                              <th scope="col" className="px-4 py-2.5 font-semibold">
                                Universal User ID
                              </th>
                              <th scope="col" className="px-4 py-2.5 font-semibold">
                                Institutional Roles
                              </th>
                              <th scope="col" className="px-4 py-2.5 font-semibold">
                                Status
                              </th>
                              {isAdmin ? (
                                <th scope="col" className="px-4 py-2.5 text-right font-semibold">
                                  Action
                                </th>
                              ) : null}
                            </tr>
                          </thead>
                          <tbody className="divide-y divide-[var(--color-divider)] bg-[var(--color-surface)]">
                            {memberships.map((mem) => (
                              <tr key={mem.id}>
                                <td className="px-4 py-3 font-mono font-semibold text-[var(--color-text)]">
                                  {mem.userId}
                                </td>
                                <td className="px-4 py-3 text-[var(--color-text-muted)]">
                                  {mem.roles.map(formatInstitutionRoleLabel).join(', ')}
                                </td>
                                <td className="px-4 py-3">
                                  <span className="inline-flex items-center rounded-[var(--radius-sm)] border border-[var(--color-border)] bg-[var(--color-surface-raised)] px-2 py-0.5 font-semibold uppercase text-[var(--color-text-muted)]">
                                    {mem.status}
                                  </span>
                                </td>
                                {isAdmin ? (
                                  <td className="px-4 py-3 text-right">
                                    <Button
                                      type="button"
                                      size="sm"
                                      variant="ghost"
                                      onClick={() => {
                                        setTargetUserId(mem.userId);
                                        setTargetRoles([...mem.roles]);
                                        setTargetStatus(mem.status);
                                        setAddMemberDrawerOpen(true);
                                      }}
                                    >
                                      Edit Roles
                                    </Button>
                                  </td>
                                ) : null}
                              </tr>
                            ))}
                          </tbody>
                        </table>
                      </div>
                    </>
                  )}
                </section>
              </div>
            ),
          },
          {
            id: 'consents',
            label: `Selective Notices & Consents (${activeConsentsCount})`,
            content: !activeInstitution ? (
              <StateSurface
                variant="empty"
                title="Select or create an institution first"
                description="Choose an institution workspace to view selective notices, manage revocable personal-share consents, or leave that tenant."
              />
            ) : (
              <div className="space-y-6">
                <section className="rounded-[var(--radius-lg)] border border-[var(--color-border)] bg-[var(--color-surface)] p-5 shadow-[var(--shadow-sm)]">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div>
                      <h2 className="text-lg font-semibold text-[var(--color-text)]">
                        Selective Notices Targeted to You ({distributions.length})
                      </h2>
                      <p className="mt-0.5 text-xs text-[var(--color-text-muted)]">
                        Broadcasts without explicit cohort or learner IDs are blocked server-side.
                      </p>
                    </div>
                    {isStaff ? (
                      <Button
                        type="button"
                        size="sm"
                        variant="secondary"
                        onClick={() => setPublishNoticeDrawerOpen(true)}
                      >
                        <ClipboardList className="h-4 w-4 shrink-0" aria-hidden="true" />
                        <span>Publish Notice</span>
                      </Button>
                    ) : null}
                  </div>
                  {distributions.length === 0 ? (
                    <div className="mt-3">
                      <StateSurface
                        compact
                        variant="empty"
                        title="No selective notices targeted to you"
                        description="Notices published to your cohort or universal account appear here."
                      />
                    </div>
                  ) : (
                    <ul className="mt-3 grid gap-3 sm:grid-cols-2">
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
                  )}
                </section>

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
                                <div className="flex flex-wrap items-center gap-2">
                                  <span className="text-sm font-semibold text-[var(--color-text)]">
                                    {def.label}
                                  </span>
                                  {isActive ? (
                                    <span className="inline-flex items-center gap-1 rounded-[var(--radius-sm)] border border-[var(--color-success)] bg-[var(--color-success-subtle)] px-2 py-0.5 text-xs font-semibold text-[var(--color-success-ink)]">
                                      <CheckCircle2
                                        className="h-3 w-3"
                                        aria-hidden="true"
                                      />
                                      <span>Shared (active)</span>
                                    </span>
                                  ) : (
                                    <span className="inline-flex items-center gap-1 rounded-[var(--radius-sm)] border border-[var(--color-border)] bg-[var(--color-surface)] px-2 py-0.5 text-xs font-semibold text-[var(--color-text-muted)]">
                                      <Lock className="h-3 w-3" aria-hidden="true" />
                                      <span>
                                        {record?.status === 'revoked'
                                          ? 'Private (revoked)'
                                          : 'Private (not shared)'}
                                      </span>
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
                        Leave Institution Safely
                      </h2>
                    </div>
                    <p className="text-xs text-[var(--color-text-muted)]">
                      Leaving <span className="font-semibold">{activeInstitution.name}</span>{' '}
                      only ends your membership there. Your Study Buddy account,
                      personal study plans, goals, notes, bookmarks, and practice
                      history stay completely untouched.
                    </p>
                    <p className="mt-2 text-xs text-[var(--color-text-muted)]">
                      Note: If you are the last active Institution Admin, assign
                      admin access to another active member before leaving.
                    </p>

                    <div className="mt-4 rounded-[var(--radius-md)] border border-[var(--color-border)] bg-[var(--color-surface-raised)] p-4">
                      <Button
                        type="button"
                        variant="danger"
                        onClick={() => {
                          setConfirmLeaveChecked(false);
                          setLeaveModalOpen(true);
                        }}
                      >
                        <LogOut className="h-4 w-4" aria-hidden="true" />
                        <span>Leave Institution</span>
                      </Button>
                    </div>
                  </section>
                </div>
              </div>
            ),
          },
        ]}
      />

      {/* Drawer: New Institution */}
      <ActionDrawerForm
        open={createInstDrawerOpen}
        onClose={() => setCreateInstDrawerOpen(false)}
        title="New Institution"
        description="Creating a workspace grants you the founding institution_admin role for that tenant only."
        submitLabel="Create Institution Workspace"
        isSubmitting={creatingInst}
        onSubmit={(event) => void handleCreateInstitution(event)}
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
      </ActionDrawerForm>

      {/* Drawer: Add / Manage Member */}
      <ActionDrawerForm
        open={addMemberDrawerOpen}
        onClose={() => setAddMemberDrawerOpen(false)}
        title="Add Member"
        description={
          activeInstitution
            ? `Administer roles and membership status in ${activeInstitution.name}.`
            : 'Select an institution first.'
        }
        submitLabel="Save Membership"
        isSubmitting={savingMembership}
        submitDisabled={!activeInstitution || !isAdmin || targetRoles.length === 0}
        onSubmit={(event) => void handleManageMembership(event)}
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
      </ActionDrawerForm>

      {/* Drawer: Create Cohort */}
      <ActionDrawerForm
        open={createCohortDrawerOpen}
        onClose={() => setCreateCohortDrawerOpen(false)}
        title="Create Cohort"
        description="Group classes, courses, batches, or study groups for selective assignments and notices."
        submitLabel="Create Cohort"
        isSubmitting={creatingCohort}
        submitDisabled={!activeInstitution || !isStaff}
        onSubmit={(event) => void handleCreateCohort(event)}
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
          onChange={(event) => setCohortDescription(event.target.value)}
        />
        <Input
          label="Teacher User IDs (comma-separated)"
          placeholder="e.g. teacher-1"
          value={cohortTeachersCsv}
          onChange={(event) => setCohortTeachersCsv(event.target.value)}
        />
        <Input
          label="Student User IDs (comma-separated)"
          placeholder="e.g. student-1, student-2"
          value={cohortStudentsCsv}
          onChange={(event) => setCohortStudentsCsv(event.target.value)}
        />
      </ActionDrawerForm>

      {/* Drawer: Update Cohort Roster */}
      <ActionDrawerForm
        open={updateRosterDrawerOpen}
        onClose={() => setUpdateRosterDrawerOpen(false)}
        title="Update Cohort Roster"
        description="Assign teachers, students, or archive status for an existing cohort."
        submitLabel="Save Cohort Roster"
        isSubmitting={updatingRoster}
        submitDisabled={!activeInstitution || !isStaff || cohorts.length === 0}
        onSubmit={(event) => void handleUpdateCohortRoster(event)}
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
              setRosterTeachersCsv(found.teacherUserIds.join(', '));
              setRosterStudentsCsv(found.studentUserIds.join(', '));
              setRosterStatus(found.status);
            }
          }}
        />
        <Input
          label="Teacher User IDs (comma-separated)"
          value={rosterTeachersCsv}
          onChange={(event) => setRosterTeachersCsv(event.target.value)}
        />
        <Input
          label="Student User IDs (comma-separated)"
          value={rosterStudentsCsv}
          onChange={(event) => setRosterStudentsCsv(event.target.value)}
        />
        <Select
          label="Cohort Status"
          value={rosterStatus}
          options={[
            { value: 'active', label: 'Active' },
            { value: 'archived', label: 'Archived' },
          ]}
          onChange={(event) =>
            setRosterStatus(event.target.value as 'active' | 'archived')
          }
        />
      </ActionDrawerForm>

      {/* Drawer: Publish Selective Notice */}
      <ActionDrawerForm
        open={publishNoticeDrawerOpen}
        onClose={() => setPublishNoticeDrawerOpen(false)}
        title="Publish Notice"
        description="Deliver announcements or references exclusively to targeted cohorts or learners."
        submitLabel="Publish Selective Notice"
        isSubmitting={publishingNotice}
        submitDisabled={!activeInstitution || !isStaff}
        onSubmit={(event) => void handlePublishSelectiveNotice(event)}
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
                event.target.value as 'cohort' | 'selected_learners',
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
            onChange={(event) => setNoticeCohortIdsCsv(event.target.value)}
          />
        ) : (
          <Input
            label="Target Learner User IDs (comma-separated)"
            required
            placeholder="e.g. student-1"
            value={noticeLearnersCsv}
            onChange={(event) => setNoticeLearnersCsv(event.target.value)}
          />
        )}
      </ActionDrawerForm>

      {/* Confirmation Modal: Leave Institution */}
      <Modal
        open={leaveModalOpen}
        onClose={() => {
          if (!leavingInstitution) {
            setLeaveModalOpen(false);
          }
        }}
        title="Confirm Leave Institution"
        description="Leaving revokes your institutional membership visibility while preserving your universal Study Buddy account and all personal study plans, notes, and attempts."
        footer={
          <div className="flex flex-wrap justify-end gap-2">
            <Button
              type="button"
              variant="secondary"
              disabled={leavingInstitution}
              onClick={() => setLeaveModalOpen(false)}
            >
              Cancel
            </Button>
            <Button
              type="button"
              variant="danger"
              disabled={!confirmLeaveChecked}
              isLoading={leavingInstitution}
              onClick={() => void handleLeaveInstitution()}
            >
              <LogOut className="h-4 w-4" aria-hidden="true" />
              <span>Confirm Leave Institution</span>
            </Button>
          </div>
        }
      >
        <div className="space-y-4">
          {activeInstitution ? (
            <p className="text-sm text-[var(--color-text-muted)]">
              Target workspace:{' '}
              <strong className="text-[var(--color-text)]">
                {activeInstitution.name}
              </strong>
              .
            </p>
          ) : null}
          <Checkbox
            label="I understand leaving revokes tenant access while keeping my personal Study Buddy account and personal records untouched."
            checked={confirmLeaveChecked}
            onChange={(event) => setConfirmLeaveChecked(event.target.checked)}
          />
        </div>
      </Modal>
    </div>
  );
}
