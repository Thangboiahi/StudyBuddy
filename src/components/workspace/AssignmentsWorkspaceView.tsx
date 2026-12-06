'use client';

import { useState, type FormEvent } from 'react';
import Link from 'next/link';
import {
  AlertCircle,
  ArrowRight,
  Bell,
  Building2,
  CheckCircle2,
  ClipboardCheck,
  Clock,
  FileText,
  Lock,
  Plus,
  RefreshCw,
  Send,
  ShieldCheck,
} from 'lucide-react';
import { StateSurface } from '@/components/feedback/StateSurface';
import { WorkspaceIcon } from '@/components/layout/WorkspaceIcons';
import {
  Button,
  Checkbox,
  Collapsible,
  Input,
  MetricStatTile,
  Select,
  Tabs,
  Textarea,
  useToast,
  type SelectOption,
} from '@/components/ui';
import {
  ActionDrawerForm,
  WorkspacePageHeader,
} from '@/components/workspace/WorkspaceChrome';
import {
  formatCompletionMethodLabel,
  formatInstitutionRoleLabel,
  formatReferenceKindLabel,
  type AcademicAssignmentClient,
  type AssignmentCompletionMethodClient,
  type AssignmentReferenceKindClient,
  type AssignmentSubmissionClient,
  type InstitutionCohortClient,
  type InstitutionalDistributionClient,
  type TeacherAuthorisedReportViewClient,
  type UserInstitutionSummaryClient,
} from './institutionClientTypes';

const CSRF_HEADER_NAME = 'x-studybuddy-csrf';
const CSRF_HEADER_VALUE = '1';

export interface AssignmentsWorkspaceViewProps {
  readonly userId: string;
  readonly initialInstitutions?: readonly UserInstitutionSummaryClient[];
  readonly initialSelectedInstitutionId?: string | null;
  readonly initialAssignments?: readonly AcademicAssignmentClient[];
  readonly initialDistributions?: readonly InstitutionalDistributionClient[];
  readonly initialMySubmissions?: readonly AssignmentSubmissionClient[];
  readonly initialCohorts?: readonly InstitutionCohortClient[];
  readonly initialManagedAssignments?: readonly AcademicAssignmentClient[];
  readonly initialManagedSubmissions?: readonly AssignmentSubmissionClient[];
  readonly initialReport?: TeacherAuthorisedReportViewClient | null;
  readonly initialStatusFilter?: 'all' | 'pending' | 'submitted' | 'evaluated';
  readonly initialSearchQuery?: string;
  readonly initialActiveTab?: 'learner' | 'manage';
  readonly persistenceConfigured?: boolean;
  readonly initialError?: string | null;
}

interface ApiErrorPayload {
  readonly error?: {
    readonly code?: string;
    readonly message?: string;
  };
}

const REFERENCE_KIND_OPTIONS: readonly SelectOption[] = [
  { value: 'custom_task', label: 'Custom Task' },
  { value: 'test', label: 'Published Test' },
  { value: 'practice', label: 'Practice Set' },
  { value: 'study_plan', label: 'Study Plan Reference' },
  { value: 'topic', label: 'Syllabus Topic' },
  { value: 'document', label: 'Document / PDF' },
  { value: 'live_class', label: 'Live Class Session' },
  { value: 'external_resource', label: 'External Resource' },
];

const ALL_COMPLETION_METHODS: readonly AssignmentCompletionMethodClient[] = [
  'written_response',
  'test_attempt',
  'pdf_upload_ref',
  'project_link',
  'attendance',
  'practice_set',
  'other',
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

function formatUtcTimestamp(iso: string | null | undefined): string {
  if (!iso) return 'Not set';
  const ts = Date.parse(iso);
  if (Number.isNaN(ts)) return iso;
  return `${new Date(ts).toISOString().slice(0, 16).replace('T', ' ')} UTC`;
}

export function AssignmentsWorkspaceView({
  userId,
  initialInstitutions = [],
  initialSelectedInstitutionId = null,
  initialAssignments = [],
  initialDistributions = [],
  initialMySubmissions = [],
  initialCohorts = [],
  initialManagedAssignments = [],
  initialManagedSubmissions = [],
  initialReport = null,
  initialStatusFilter = 'all',
  initialSearchQuery = '',
  initialActiveTab = 'learner',
  persistenceConfigured = true,
  initialError = null,
}: AssignmentsWorkspaceViewProps) {
  const { pushToast } = useToast();

  const [activeTab, setActiveTab] = useState<string>(initialActiveTab);
  const [institutions] =
    useState<readonly UserInstitutionSummaryClient[]>(initialInstitutions);
  const [selectedInstitutionId, setSelectedInstitutionId] = useState<string>(
    initialSelectedInstitutionId ?? initialInstitutions[0]?.institution.id ?? '',
  );

  // Learner feed state
  const [assignments, setAssignments] =
    useState<readonly AcademicAssignmentClient[]>(initialAssignments);
  const [distributions, setDistributions] =
    useState<readonly InstitutionalDistributionClient[]>(initialDistributions);
  const [mySubmissions, setMySubmissions] =
    useState<readonly AssignmentSubmissionClient[]>(initialMySubmissions);

  // Staff authoring / evaluation state
  const [cohorts, setCohorts] =
    useState<readonly InstitutionCohortClient[]>(initialCohorts);
  const [managedAssignments, setManagedAssignments] = useState<
    readonly AcademicAssignmentClient[]
  >(initialManagedAssignments);
  const [managedSubmissions, setManagedSubmissions] = useState<
    readonly AssignmentSubmissionClient[]
  >(initialManagedSubmissions);

  const [loading, setLoading] = useState(false);
  const [actionError, setActionError] = useState<string | null>(initialError);
  const [statusFilter, setStatusFilter] = useState<
    'all' | 'pending' | 'submitted' | 'evaluated'
  >(initialStatusFilter);
  const [searchQuery, setSearchQuery] = useState<string>(initialSearchQuery);

  // Progressive disclosure drawers
  const [submitDrawerOpen, setSubmitDrawerOpen] = useState(false);
  const [createDrawerOpen, setCreateDrawerOpen] = useState(false);
  const [distributeDrawerOpen, setDistributeDrawerOpen] = useState(false);
  const [evaluateDrawerOpen, setEvaluateDrawerOpen] = useState(false);

  // Learner submission draft (preserved on error)
  const [submitAssignmentId, setSubmitAssignmentId] = useState(
    initialAssignments[0]?.id ?? '',
  );
  const [completionMethod, setCompletionMethod] =
    useState<AssignmentCompletionMethodClient>(
      initialAssignments[0]?.permittedCompletionMethods[0] ?? 'written_response',
    );
  const [writtenResponse, setWrittenResponse] = useState('');
  const [linkedAttemptId, setLinkedAttemptId] = useState('');
  const [artifactRef, setArtifactRef] = useState('');
  const [submissionNote, setSubmissionNote] = useState('');
  const [submittingResponse, setSubmittingResponse] = useState(false);

  // Teacher authoring draft
  const [asgnTitle, setAsgnTitle] = useState('');
  const [asgnInstructions, setAsgnInstructions] = useState('');
  const [asgnRefKind, setAsgnRefKind] =
    useState<AssignmentReferenceKindClient>('custom_task');
  const [asgnRefResourceId, setAsgnRefResourceId] = useState('');
  const [asgnExternalUrl, setAsgnExternalUrl] = useState('');
  const [asgnMethods, setAsgnMethods] = useState<AssignmentCompletionMethodClient[]>([
    'written_response',
  ]);
  const [asgnDueAt, setAsgnDueAt] = useState('');
  const [asgnLateAllowed, setAsgnLateAllowed] = useState(false);
  const [asgnMaxPoints, setAsgnMaxPoints] = useState('100');
  const [asgnEvaluatorsCsv, setAsgnEvaluatorsCsv] = useState('');
  const [creatingAssignment, setCreatingAssignment] = useState(false);

  // Selective distribution draft
  const [distAssignmentId, setDistAssignmentId] = useState(
    initialManagedAssignments[0]?.id ?? '',
  );
  const [distScope, setDistScope] = useState<'cohort' | 'selected_learners'>('cohort');
  const [distCohortIdsCsv, setDistCohortIdsCsv] = useState('');
  const [distLearnersCsv, setDistLearnersCsv] = useState('');
  const [distributingAssignment, setDistributingAssignment] = useState(false);

  // Evaluation draft
  const [evalSubmissionId, setEvalSubmissionId] = useState(
    initialManagedSubmissions[0]?.id ?? '',
  );
  const [evalPoints, setEvalPoints] = useState('');
  const [evalFeedback, setEvalFeedback] = useState('');
  const [evalStatus, setEvalStatus] = useState<'evaluated' | 'returned'>('evaluated');
  const [evaluatingSubmission, setEvaluatingSubmission] = useState(false);

  // Teacher Authorised Report
  const [reportAssignmentId, setReportAssignmentId] = useState(
    initialManagedAssignments[0]?.id ?? '',
  );
  const [report, setReport] = useState<TeacherAuthorisedReportViewClient | null>(
    initialReport,
  );
  const [loadingReport, setLoadingReport] = useState(false);

  const selectedSummary =
    institutions.find((item) => item.institution.id === selectedInstitutionId) ??
    null;
  const callerRoles = selectedSummary?.membership.roles ?? [];
  const canAuthorOrDistribute =
    callerRoles.includes('institution_admin') || callerRoles.includes('teacher');
  const canEvaluateOrReport =
    canAuthorOrDistribute || callerRoles.includes('evaluator');

  async function refreshFeeds(institutionId = selectedInstitutionId) {
    setLoading(true);
    setActionError(null);

    try {
      const learnerQuery = institutionId
        ? `?institutionId=${encodeURIComponent(institutionId)}`
        : '';
      const learnerRes = await fetch(
        `/api/workspace/institutions/assignments${learnerQuery}`,
        { method: 'GET', cache: 'no-store' },
      );

      const learnerPayload = (await learnerRes.json().catch(() => ({}))) as ApiErrorPayload & {
        readonly assignments?: AcademicAssignmentClient[];
        readonly distributions?: InstitutionalDistributionClient[];
        readonly mySubmissions?: AssignmentSubmissionClient[];
      };

      if (!learnerRes.ok) {
        setActionError(
          learnerPayload.error?.message ?? 'Unable to load assignments.',
        );
        return;
      }

      const nextAssignments = learnerPayload.assignments ?? [];
      setAssignments(nextAssignments);
      setDistributions(learnerPayload.distributions ?? []);
      setMySubmissions(learnerPayload.mySubmissions ?? []);

      const firstAssignment = nextAssignments[0];
      if (
        firstAssignment &&
        !nextAssignments.some((a) => a.id === submitAssignmentId)
      ) {
        setSubmitAssignmentId(firstAssignment.id);
        const firstMethod = firstAssignment.permittedCompletionMethods[0];
        if (firstMethod) {
          setCompletionMethod(firstMethod);
        }
      }

      if (institutionId && canEvaluateOrReport) {
        const [manageRes, wsRes] = await Promise.all([
          fetch(
            `/api/workspace/institutions/assignments?mode=manage&institutionId=${encodeURIComponent(institutionId)}`,
            { method: 'GET', cache: 'no-store' },
          ),
          fetch(
            `/api/workspace/institutions/workspaces?institutionId=${encodeURIComponent(institutionId)}`,
            { method: 'GET', cache: 'no-store' },
          ),
        ]);

        if (manageRes.ok) {
          const managePayload = (await manageRes.json().catch(() => ({}))) as {
            readonly assignments?: AcademicAssignmentClient[];
            readonly submissions?: AssignmentSubmissionClient[];
          };
          const mAsgn = managePayload.assignments ?? [];
          const mSub = managePayload.submissions ?? [];
          setManagedAssignments(mAsgn);
          setManagedSubmissions(mSub);
          const firstManagedAsgn = mAsgn[0];
          if (
            firstManagedAsgn &&
            !mAsgn.some((a) => a.id === distAssignmentId)
          ) {
            setDistAssignmentId(firstManagedAsgn.id);
            setReportAssignmentId(firstManagedAsgn.id);
          }
          const firstManagedSub = mSub[0];
          if (
            firstManagedSub &&
            !mSub.some((s) => s.id === evalSubmissionId)
          ) {
            setEvalSubmissionId(firstManagedSub.id);
          }
        }

        if (wsRes.ok) {
          const wsPayload = (await wsRes.json().catch(() => ({}))) as {
            readonly cohorts?: InstitutionCohortClient[];
          };
          setCohorts(wsPayload.cohorts ?? []);
        }
      }
    } catch {
      setActionError('Network error while refreshing assignments workspace.');
    } finally {
      setLoading(false);
    }
  }

  async function handleSubmitResponse(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const targetAsgn = assignments.find((a) => a.id === submitAssignmentId);
    if (!targetAsgn) return;

    setSubmittingResponse(true);
    setActionError(null);

    try {
      const res = await fetch('/api/workspace/institutions/assignments', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          [CSRF_HEADER_NAME]: CSRF_HEADER_VALUE,
        },
        body: JSON.stringify({
          action: 'submit_response',
          institutionId: targetAsgn.institutionId,
          assignmentId: targetAsgn.id,
          completionMethod,
          linkedAttemptId: linkedAttemptId.trim() || null,
          writtenResponse: writtenResponse.trim() || null,
          artifactRef: artifactRef.trim() || null,
          note: submissionNote.trim() || undefined,
        }),
      });

      const payload = (await res.json().catch(() => ({}))) as ApiErrorPayload & {
        readonly submission?: AssignmentSubmissionClient;
      };

      if (!res.ok || !payload.submission) {
        setActionError(
          payload.error?.message ?? 'Unable to submit assignment response.',
        );
        return;
      }

      setSubmissionNote('');
      setSubmitDrawerOpen(false);
      pushToast({
        title: 'Assignment submitted',
        description: `Recorded via ${formatCompletionMethodLabel(payload.submission.completionMethod)}.`,
        variant: 'success',
      });
      await refreshFeeds(selectedInstitutionId);
    } catch {
      setActionError('Network error while submitting assignment response.');
    } finally {
      setSubmittingResponse(false);
    }
  }

  function toggleMethod(method: AssignmentCompletionMethodClient) {
    setAsgnMethods((prev) =>
      prev.includes(method)
        ? prev.filter((item) => item !== method)
        : [...prev, method],
    );
  }

  async function handleCreateAssignment(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!selectedInstitutionId) return;
    setCreatingAssignment(true);
    setActionError(null);

    try {
      const parsedPoints = asgnMaxPoints.trim() === '' ? null : Number(asgnMaxPoints);
      const normalizedDueAt = asgnDueAt.trim()
        ? new Date(asgnDueAt).toISOString()
        : null;

      const res = await fetch('/api/workspace/institutions/assignments', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          [CSRF_HEADER_NAME]: CSRF_HEADER_VALUE,
        },
        body: JSON.stringify({
          action: 'create_assignment',
          institutionId: selectedInstitutionId,
          title: asgnTitle.trim(),
          instructions: asgnInstructions.trim(),
          referenceKind: asgnRefKind,
          referenceResourceId: asgnRefResourceId.trim() || null,
          externalResourceUrl: asgnExternalUrl.trim() || null,
          permittedCompletionMethods: asgnMethods,
          dueAt: normalizedDueAt,
          lateSubmissionAllowed: asgnLateAllowed,
          maxPoints: parsedPoints,
          evaluatorUserIds: parseCsvIds(asgnEvaluatorsCsv),
        }),
      });

      const payload = (await res.json().catch(() => ({}))) as ApiErrorPayload & {
        readonly assignment?: AcademicAssignmentClient;
      };

      if (!res.ok || !payload.assignment) {
        setActionError(
          payload.error?.message ?? 'Unable to create academic assignment.',
        );
        return;
      }

      setAsgnTitle('');
      setAsgnInstructions('');
      setAsgnRefResourceId('');
      setAsgnExternalUrl('');
      setAsgnDueAt('');
      setAsgnEvaluatorsCsv('');
      setDistAssignmentId(payload.assignment.id);
      setReportAssignmentId(payload.assignment.id);
      setCreateDrawerOpen(false);
      pushToast({
        title: 'Assignment draft created',
        description: `${payload.assignment.title} is ready for selective distribution.`,
        variant: 'success',
      });
      await refreshFeeds(selectedInstitutionId);
    } catch {
      setActionError('Network error while creating assignment.');
    } finally {
      setCreatingAssignment(false);
    }
  }

  async function handleDistributeAssignment(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!selectedInstitutionId || !distAssignmentId) return;
    setDistributingAssignment(true);
    setActionError(null);

    try {
      const res = await fetch('/api/workspace/institutions/assignments', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          [CSRF_HEADER_NAME]: CSRF_HEADER_VALUE,
        },
        body: JSON.stringify({
          action: 'distribute_assignment',
          institutionId: selectedInstitutionId,
          assignmentId: distAssignmentId,
          distributionTarget: {
            scope: distScope,
            cohortIds: parseCsvIds(distCohortIdsCsv),
            learnerUserIds: parseCsvIds(distLearnersCsv),
          },
        }),
      });

      const payload = (await res.json().catch(() => ({}))) as ApiErrorPayload & {
        readonly assignment?: AcademicAssignmentClient;
      };

      if (!res.ok || !payload.assignment) {
        setActionError(
          payload.error?.message ?? 'Unable to selectively distribute assignment.',
        );
        return;
      }

      setDistCohortIdsCsv('');
      setDistLearnersCsv('');
      setDistributeDrawerOpen(false);
      pushToast({
        title: 'Assignment selectively distributed',
        description:
          'Visible only to targeted learners without altering personal study schedules.',
        variant: 'success',
      });
      await refreshFeeds(selectedInstitutionId);
    } catch {
      setActionError('Network error while distributing assignment.');
    } finally {
      setDistributingAssignment(false);
    }
  }

  async function handleEvaluateSubmission(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const targetSub = managedSubmissions.find((s) => s.id === evalSubmissionId);
    if (!targetSub) return;

    setEvaluatingSubmission(true);
    setActionError(null);

    try {
      const pointsValue = evalPoints.trim() === '' ? null : Number(evalPoints);
      const targetAsgn = managedAssignments.find(
        (a) => a.id === targetSub.assignmentId,
      );
      if (pointsValue !== null) {
        const maxAllowed = targetAsgn?.maxPoints;
        if (
          !Number.isFinite(pointsValue) ||
          pointsValue < 0 ||
          (typeof maxAllowed === 'number' && pointsValue > maxAllowed)
        ) {
          setActionError(
            typeof maxAllowed === 'number'
              ? `Awarded points must be between 0 and ${maxAllowed}.`
              : 'Awarded points must be zero or positive.',
          );
          setEvaluatingSubmission(false);
          return;
        }
      }

      const res = await fetch('/api/workspace/institutions/assignments', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          [CSRF_HEADER_NAME]: CSRF_HEADER_VALUE,
        },
        body: JSON.stringify({
          action: 'evaluate_submission',
          institutionId: targetSub.institutionId,
          assignmentId: targetSub.assignmentId,
          submissionId: targetSub.id,
          awardedPoints: pointsValue,
          evaluatorFeedback: evalFeedback.trim() || null,
          status: evalStatus,
        }),
      });

      const payload = (await res.json().catch(() => ({}))) as ApiErrorPayload & {
        readonly submission?: AssignmentSubmissionClient;
      };

      if (!res.ok || !payload.submission) {
        setActionError(
          payload.error?.message ?? 'Unable to evaluate submission.',
        );
        return;
      }

      setEvalPoints('');
      setEvalFeedback('');
      setEvaluateDrawerOpen(false);
      pushToast({
        title: 'Submission evaluated',
        description: `Marked as ${payload.submission.status}.`,
        variant: 'success',
      });
      await refreshFeeds(selectedInstitutionId);
    } catch {
      setActionError('Network error while evaluating submission.');
    } finally {
      setEvaluatingSubmission(false);
    }
  }

  async function handleLoadReport() {
    if (!selectedInstitutionId || !reportAssignmentId) return;
    setLoadingReport(true);
    setActionError(null);

    try {
      const res = await fetch(
        `/api/workspace/institutions/assignments?mode=report&institutionId=${encodeURIComponent(selectedInstitutionId)}&assignmentId=${encodeURIComponent(reportAssignmentId)}`,
        { method: 'GET', cache: 'no-store' },
      );

      const payload = (await res.json().catch(() => ({}))) as ApiErrorPayload & {
        readonly report?: TeacherAuthorisedReportViewClient;
      };

      if (!res.ok || !payload.report) {
        setActionError(
          payload.error?.message ?? 'Unable to load authorised teacher report.',
        );
        return;
      }

      setReport(payload.report);
    } catch {
      setActionError('Network error while loading authorised teacher report.');
    } finally {
      setLoadingReport(false);
    }
  }

  const institutionOptions: SelectOption[] = [
    { value: '', label: 'All My Active Institutions' },
    ...institutions.map((item) => ({
      value: item.institution.id,
      label: `${item.institution.name} (${item.membership.roles.map(formatInstitutionRoleLabel).join(', ')})`,
    })),
  ];

  const selectedSubmitAssignment =
    assignments.find((a) => a.id === submitAssignmentId) ?? null;

  const normalizedQuery = searchQuery.trim().toLowerCase();
  const hasActiveFilter = statusFilter !== 'all' || normalizedQuery.length > 0;
  const filteredAssignments = assignments.filter((asgn) => {
    const sub = mySubmissions.find((s) => s.assignmentId === asgn.id);
    if (statusFilter === 'pending' && sub) return false;
    if (statusFilter === 'submitted' && sub?.status !== 'submitted') return false;
    if (statusFilter === 'evaluated' && sub?.status !== 'evaluated') return false;
    if (normalizedQuery) {
      const hay = `${asgn.title} ${asgn.instructions} ${asgn.referenceKind}`.toLowerCase();
      if (!hay.includes(normalizedQuery)) return false;
    }
    return true;
  });

  function handleResetFilters() {
    setStatusFilter('all');
    setSearchQuery('');
  }

  const mySubmittedCount = mySubmissions.filter(
    (s) => s.status === 'submitted',
  ).length;
  const myEvaluatedCount = mySubmissions.filter(
    (s) => s.status === 'evaluated',
  ).length;
  const pendingReviewCount = canEvaluateOrReport
    ? managedSubmissions.filter((s) => s.status === 'submitted').length
    : assignments.filter(
        (a) => !mySubmissions.some((s) => s.assignmentId === a.id),
      ).length;

  return (
    <div className="mx-auto flex w-full max-w-6xl flex-col gap-6 px-4 py-6 sm:px-6 lg:px-8">
      <WorkspacePageHeader
        groupLabel="Institutions"
        title="Academic Assignments & Selective Notices"
        subtitle={`Review selectively targeted assignments and notices for your universal account (${userId}), submit flexible evidence, and evaluate authorised cohort work.`}
        badges={
          <>
            <span className="inline-flex items-center gap-1.5 rounded-[var(--radius-sm)] border border-[var(--color-border)] bg-[var(--color-brand-primary-subtle)] px-2.5 py-1 text-xs font-semibold text-[var(--color-brand-primary-ink)]">
              <ShieldCheck className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
              <span>Universal Account — Personal &amp; Institutional Data Separated</span>
            </span>
            <span className="inline-flex items-center gap-1.5 rounded-[var(--radius-sm)] border border-[var(--color-border)] bg-[var(--color-surface-raised)] px-2.5 py-1 text-xs font-semibold text-[var(--color-text-muted)]">
              <Lock className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
              <span>membership !== admin</span>
            </span>
            <span className="inline-flex items-center gap-1.5 rounded-[var(--radius-sm)] border border-[var(--color-success)] bg-[var(--color-success-subtle)] px-2.5 py-1 text-xs font-semibold text-[var(--color-success-ink)]">
              <ShieldCheck className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
              <span>Personal Schedule Protected</span>
            </span>
          </>
        }
        actions={
          <>
            {canAuthorOrDistribute ? (
              <Button
                type="button"
                variant="primary"
                size="sm"
                onClick={() => setCreateDrawerOpen(true)}
              >
                <Plus className="h-4 w-4 shrink-0" aria-hidden="true" />
                <span>New Assignment</span>
              </Button>
            ) : null}
            {canAuthorOrDistribute && managedAssignments.length > 0 ? (
              <Button
                type="button"
                variant="secondary"
                size="sm"
                onClick={() => setDistributeDrawerOpen(true)}
              >
                <Send className="h-4 w-4 shrink-0" aria-hidden="true" />
                <span>Distribute</span>
              </Button>
            ) : null}
            <Button
              type="button"
              variant="ghost"
              size="sm"
              isLoading={loading}
              onClick={() => void refreshFeeds(selectedInstitutionId)}
            >
              <RefreshCw className="h-4 w-4 shrink-0" aria-hidden="true" />
              <span>Refresh</span>
            </Button>
            <Link
              href="/app/institutions"
              className="inline-flex min-h-11 items-center gap-1.5 rounded-[var(--radius-md)] border border-[var(--color-border)] bg-[var(--color-surface)] px-3.5 py-2 text-xs font-semibold text-[var(--color-text)] transition-colors hover:bg-[var(--color-brand-primary-subtle)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--color-focus)]"
            >
              <Building2 className="h-4 w-4 shrink-0" aria-hidden="true" />
              <span>Institutions</span>
              <ArrowRight className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
            </Link>
          </>
        }
      />

      {/* KPI Strip */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <MetricStatTile
          label="Active Assignments"
          value={assignments.length}
          caption="Targeted to your cohorts or account"
          icon={<WorkspaceIcon id="clipboard" size={16} />}
          tone="primary"
        />
        <MetricStatTile
          label="Submitted"
          value={mySubmittedCount}
          caption="Awaiting evaluator scoring"
          icon={<WorkspaceIcon id="upload" size={16} />}
          tone="secondary"
        />
        <MetricStatTile
          label="Evaluated"
          value={myEvaluatedCount}
          caption="Scored with feedback"
          icon={<WorkspaceIcon id="award" size={16} />}
          tone="success"
        />
        <MetricStatTile
          label="Pending Review"
          value={pendingReviewCount}
          caption={
            canEvaluateOrReport
              ? 'Submissions awaiting staff evaluation'
              : 'Targeted assignments not yet submitted'
          }
          icon={<WorkspaceIcon id="timer" size={16} />}
          tone="warning"
        />
      </div>

      {/* Institution Switcher & Personal Schedule Protection Cue */}
      {institutions.length > 0 ? (
        <section className="grid gap-4 rounded-[var(--radius-lg)] border border-[var(--color-border)] bg-[var(--color-surface)] p-4 shadow-[var(--shadow-sm)] sm:grid-cols-2 sm:items-end sm:p-5">
          <Select
            label="Filter by Institution"
            value={selectedInstitutionId}
            options={institutionOptions}
            onChange={(event) => {
              const nextId = event.target.value;
              setSelectedInstitutionId(nextId);
              setReport(null);
              void refreshFeeds(nextId);
            }}
          />
          <div className="rounded-[var(--radius-md)] border border-[var(--color-border)] bg-[var(--color-surface-raised)] p-3 text-xs text-[var(--color-text-muted)]">
            {selectedSummary ? (
              <p>
                Active roles in{' '}
                <span className="font-semibold text-[var(--color-text)]">
                  {selectedSummary.institution.name}
                </span>
                :{' '}
                {selectedSummary.membership.roles
                  .map(formatInstitutionRoleLabel)
                  .join(', ')}
              </p>
            ) : (
              <p>All active institutional memberships displayed.</p>
            )}
            <p className="mt-1">
              Selective Non-Broadcast Distribution — Personal Study Plans (
              <span className="font-mono">PersonalPlanInstance.items</span>) &amp;
              Notes stay untouched.
            </p>
          </div>
        </section>
      ) : null}

      {!persistenceConfigured ? (
        <StateSurface
          variant="error"
          badgeLabel="Persistence unconfigured"
          title="Assignment persistence is not configured"
          description="Set up Firestore credentials or server repository configuration to load or submit institutional assignments."
          actionLabel="Retry connection"
          onAction={() => void refreshFeeds(selectedInstitutionId)}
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
                Your unsaved responses, evaluation drafts, and active filters remain intact.
              </p>
            </div>
          </div>
          <div className="flex shrink-0 items-center gap-2">
            <Button
              type="button"
              variant="secondary"
              size="sm"
              onClick={() => void refreshFeeds(selectedInstitutionId)}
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
        ariaLabel="Assignments workspace sections"
        value={activeTab}
        onValueChange={setActiveTab}
        items={[
          {
            id: 'learner',
            label: `My Assignments & Selective Notices (${assignments.length})`,
            content: (
              <div className="space-y-6">
                <section className="rounded-[var(--radius-lg)] border border-[var(--color-border)] bg-[var(--color-surface)] p-5 shadow-[var(--shadow-sm)]">
                  <div className="mb-3 flex items-center gap-2">
                    <Bell
                      className="h-5 w-5 text-[var(--color-brand-secondary-ink)]"
                      aria-hidden="true"
                    />
                    <h2 className="text-lg font-semibold text-[var(--color-text)]">
                      Selective Institutional Notices ({distributions.length})
                    </h2>
                  </div>

                  {distributions.length === 0 ? (
                    <div className="space-y-3">
                      <StateSurface
                        compact
                        variant="empty"
                        title="No selective notices targeted to you"
                        description="Only notices published explicitly to your cohort or universal account appear here."
                        actionLabel="Refresh notices"
                        onAction={() => void refreshFeeds(selectedInstitutionId)}
                      />
                      <div className="flex flex-wrap items-center gap-2 text-xs">
                        <Link
                          href="/app/institutions"
                          className="inline-flex min-h-9 items-center gap-1.5 rounded-[var(--radius-md)] border border-[var(--color-border)] bg-[var(--color-surface-raised)] px-3 py-1.5 font-medium text-[var(--color-text)] hover:bg-[var(--color-brand-primary-subtle)]"
                        >
                          <Building2 className="h-3.5 w-3.5" aria-hidden="true" />
                          <span>Review Cohort Memberships (/app/institutions)</span>
                        </Link>
                      </div>
                    </div>
                  ) : (
                    <ul className="grid gap-3 md:grid-cols-2">
                      {distributions.map((dist) => (
                        <li
                          key={dist.id}
                          className="rounded-[var(--radius-md)] border border-[var(--color-border)] bg-[var(--color-surface-raised)] p-4 text-xs"
                        >
                          <div className="flex items-start justify-between gap-2">
                            <span className="text-sm font-semibold text-[var(--color-text)]">
                              {dist.title}
                            </span>
                            <span className="rounded-[var(--radius-sm)] border border-[var(--color-border)] bg-[var(--color-surface)] px-2 py-0.5 font-mono text-[var(--color-text-muted)]">
                              {dist.resourceKind}
                            </span>
                          </div>
                          {dist.body ? (
                            <p className="mt-2 text-[var(--color-text-muted)]">
                              {dist.body}
                            </p>
                          ) : null}
                        </li>
                      ))}
                    </ul>
                  )}
                </section>

                <section className="rounded-[var(--radius-lg)] border border-[var(--color-border)] bg-[var(--color-surface)] p-5 shadow-[var(--shadow-sm)]">
                  <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
                    <div className="flex items-center gap-2">
                      <FileText
                        className="h-5 w-5 text-[var(--color-brand-primary-ink)]"
                        aria-hidden="true"
                      />
                      <h2 className="text-lg font-semibold text-[var(--color-text)]">
                        Targeted Assignments ({filteredAssignments.length}/{assignments.length})
                      </h2>
                    </div>
                    {hasActiveFilter ? (
                      <Button
                        type="button"
                        variant="ghost"
                        size="sm"
                        onClick={handleResetFilters}
                      >
                        Reset filters
                      </Button>
                    ) : null}
                  </div>

                  {/* Single-row filter bar */}
                  <div className="mb-5 grid gap-3 sm:grid-cols-2 lg:grid-cols-12 lg:items-end">
                    <div className="lg:col-span-6">
                      <Input
                        label="Search Assignments"
                        placeholder="Filter by title or instructions..."
                        value={searchQuery}
                        onChange={(event) => setSearchQuery(event.target.value)}
                      />
                    </div>
                    <div className="lg:col-span-4">
                      <Select
                        label="Submission Status Filter"
                        value={statusFilter}
                        options={[
                          { value: 'all', label: 'All Targeted Assignments' },
                          { value: 'pending', label: 'Not Yet Submitted' },
                          { value: 'submitted', label: 'Submitted (Awaiting Evaluation)' },
                          { value: 'evaluated', label: 'Evaluated' },
                        ]}
                        onChange={(event) =>
                          setStatusFilter(
                            event.target.value as
                              | 'all'
                              | 'pending'
                              | 'submitted'
                              | 'evaluated',
                          )
                        }
                      />
                    </div>
                    <div className="lg:col-span-2 flex items-end">
                      <Button
                        type="button"
                        variant="secondary"
                        className="w-full"
                        onClick={handleResetFilters}
                      >
                        Reset filters
                      </Button>
                    </div>
                  </div>

                  {assignments.length === 0 ? (
                    <div className="space-y-3">
                      <StateSurface
                        variant="empty"
                        title="No assignments selectively distributed to you"
                        description="Check your institution filter or review your cohort memberships in Institutions & Consents."
                        actionLabel="Reset filters"
                        onAction={handleResetFilters}
                      />
                      <div className="flex flex-wrap items-center gap-2 text-xs">
                        <Link
                          href="/app/institutions"
                          className="inline-flex min-h-9 items-center gap-1.5 rounded-[var(--radius-md)] border border-[var(--color-border)] bg-[var(--color-surface-raised)] px-3 py-1.5 font-medium text-[var(--color-text)] hover:bg-[var(--color-brand-primary-subtle)]"
                        >
                          <Building2 className="h-3.5 w-3.5" aria-hidden="true" />
                          <span>Manage Institutions &amp; Consents (/app/institutions)</span>
                        </Link>
                      </div>
                    </div>
                  ) : filteredAssignments.length === 0 ? (
                    <div className="space-y-3">
                      <StateSurface
                        variant="empty"
                        title="No assignments match your current filters"
                        description="Clear the search or submission status filter to view all assignments selectively distributed to you."
                        actionLabel="Reset filters"
                        onAction={handleResetFilters}
                      />
                      <div className="flex flex-wrap items-center gap-2 text-xs">
                        <Link
                          href="/app/institutions"
                          className="inline-flex min-h-9 items-center gap-1.5 rounded-[var(--radius-md)] border border-[var(--color-border)] bg-[var(--color-surface-raised)] px-3 py-1.5 font-medium text-[var(--color-text)] hover:bg-[var(--color-brand-primary-subtle)]"
                        >
                          <Building2 className="h-3.5 w-3.5" aria-hidden="true" />
                          <span>Institutions &amp; Consents (/app/institutions)</span>
                        </Link>
                      </div>
                    </div>
                  ) : (
                    <ul className="grid gap-4 md:grid-cols-2">
                      {filteredAssignments.map((asgn) => {
                        const submission = mySubmissions.find(
                          (sub) => sub.assignmentId === asgn.id,
                        );
                        return (
                          <li
                            key={asgn.id}
                            className="flex flex-col justify-between rounded-[var(--radius-md)] border border-[var(--color-border)] bg-[var(--color-surface-raised)] p-4 text-xs"
                          >
                            <div>
                              <div className="flex flex-wrap items-start justify-between gap-2">
                                <div className="min-w-0 flex-1">
                                  <h3 className="text-sm font-semibold text-[var(--color-text)]">
                                    {asgn.title}
                                  </h3>
                                  <p className="mt-0.5 text-[var(--color-text-muted)]">
                                    {formatReferenceKindLabel(asgn.referenceKind)} ·{' '}
                                    {asgn.maxPoints !== null
                                      ? `${asgn.maxPoints} pts`
                                      : 'Ungraded / Pass'}
                                  </p>
                                </div>
                                <Button
                                  type="button"
                                  size="sm"
                                  variant={submission ? 'secondary' : 'primary'}
                                  onClick={() => {
                                    setSubmitAssignmentId(asgn.id);
                                    const nextMethod = asgn.permittedCompletionMethods[0];
                                    if (nextMethod) {
                                      setCompletionMethod(nextMethod);
                                    }
                                    setSubmitDrawerOpen(true);
                                  }}
                                >
                                  <Send className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                                  <span>{submission ? 'Update Work' : 'Submit Work'}</span>
                                </Button>
                              </div>

                              {asgn.instructions ? (
                                <p className="mt-2.5 leading-5 text-[var(--color-text-muted)]">
                                  {asgn.instructions}
                                </p>
                              ) : null}

                              <div className="mt-3 flex flex-wrap items-center gap-2">
                                <span className="inline-flex items-center gap-1 rounded-[var(--radius-sm)] border border-[var(--color-border)] bg-[var(--color-surface)] px-2 py-0.5 text-[var(--color-text-muted)]">
                                  <Clock className="h-3 w-3 shrink-0" aria-hidden="true" />
                                  <span>
                                    {asgn.dueAt
                                      ? `Due ${formatUtcTimestamp(asgn.dueAt)}`
                                      : 'No hard deadline'}
                                  </span>
                                </span>
                                <span className="inline-flex items-center gap-1 rounded-[var(--radius-sm)] border border-[var(--color-border)] bg-[var(--color-surface)] px-2 py-0.5 text-[var(--color-text-muted)]">
                                  <Lock className="h-3 w-3 shrink-0" aria-hidden="true" />
                                  <span>
                                    {asgn.lateSubmissionAllowed
                                      ? 'Late submission allowed'
                                      : 'Strict due-date cutoff'}
                                  </span>
                                </span>
                                {submission ? (
                                  <span className="inline-flex items-center gap-1 rounded-[var(--radius-sm)] border border-[var(--color-success)] bg-[var(--color-success-subtle)] px-2 py-0.5 font-semibold text-[var(--color-success-ink)]">
                                    <CheckCircle2
                                      className="h-3 w-3 shrink-0"
                                      aria-hidden="true"
                                    />
                                    <span>
                                      {submission.status}
                                      {submission.awardedPoints !== null
                                        ? ` · ${submission.awardedPoints}/${asgn.maxPoints ?? '—'} pts`
                                        : ''}
                                    </span>
                                  </span>
                                ) : null}
                              </div>

                              {submission?.evaluatorFeedback ? (
                                <p className="mt-2.5 rounded-[var(--radius-sm)] border border-[var(--color-border)] bg-[var(--color-surface)] p-2.5 text-[var(--color-text)]">
                                  Feedback: {submission.evaluatorFeedback}
                                </p>
                              ) : null}
                            </div>

                            <div className="mt-3 space-y-2 border-t border-[var(--color-divider)] pt-2.5">
                              <p className="inline-flex items-center gap-1.5 text-[11px] font-medium text-[var(--color-text-muted)]">
                                <ShieldCheck className="h-3.5 w-3.5 shrink-0 text-[var(--color-brand-secondary-ink)]" aria-hidden="true" />
                                <span>
                                  Personal Schedule Protected (distributions never mutate{' '}
                                  <code className="font-mono">PersonalPlanInstance.items</code>)
                                </span>
                              </p>

                              {submission && submission.history.length > 0 ? (
                                <Collapsible
                                  title={`Submission Audit Trail (${submission.history.length})`}
                                >
                                  <ul className="space-y-1 text-xs text-[var(--color-text-muted)]">
                                    {submission.history.map((entry, idx) => (
                                      <li key={`${entry.timestamp}_${idx}`}>
                                        <span className="font-mono font-semibold uppercase">
                                          {entry.action}
                                        </span>{' '}
                                        by {entry.actorUserId} ·{' '}
                                        {formatUtcTimestamp(entry.timestamp)}
                                        {entry.note ? ` — "${entry.note}"` : ''}
                                      </li>
                                    ))}
                                  </ul>
                                </Collapsible>
                              ) : null}
                            </div>
                          </li>
                        );
                      })}
                    </ul>
                  )}
                </section>
              </div>
            ),
          },
          {
            id: 'manage',
            label: `Author, Distribute & Evaluate (${managedAssignments.length})`,
            content: !selectedInstitutionId ? (
              <StateSurface
                variant="empty"
                title="Select an institution first"
                description="Choose a specific institution in the filter above to author, selectively distribute, evaluate submissions, or view authorised teacher reports."
              />
            ) : !canEvaluateOrReport ? (
              <StateSurface
                variant="denied"
                title="Teacher, evaluator, or admin role required"
                description="Your membership in this institution does not hold teacher, evaluator, or institution_admin privileges."
              />
            ) : (
              <div className="space-y-6">
                {canAuthorOrDistribute ? (
                  <section className="rounded-[var(--radius-lg)] border border-[var(--color-border)] bg-[var(--color-surface)] p-5 shadow-[var(--shadow-sm)]">
                    <div className="flex flex-wrap items-center justify-between gap-3">
                      <div>
                        <h2 className="text-lg font-semibold text-[var(--color-text)]">
                          Managed Institutional Assignments ({managedAssignments.length})
                        </h2>
                        <p className="mt-1 text-xs text-[var(--color-text-muted)]">
                          Target specific cohorts ({cohorts.length} available) or explicit learner IDs. Broad untargeted broadcasts are rejected.
                        </p>
                      </div>
                      <div className="flex flex-wrap gap-2">
                        <Button
                          type="button"
                          size="sm"
                          variant="primary"
                          onClick={() => setCreateDrawerOpen(true)}
                        >
                          <Plus className="h-4 w-4 shrink-0" aria-hidden="true" />
                          <span>New Assignment</span>
                        </Button>
                        {managedAssignments.length > 0 ? (
                          <Button
                            type="button"
                            size="sm"
                            variant="secondary"
                            onClick={() => setDistributeDrawerOpen(true)}
                          >
                            <Send className="h-4 w-4 shrink-0" aria-hidden="true" />
                            <span>Distribute Selectively</span>
                          </Button>
                        ) : null}
                      </div>
                    </div>

                    {managedAssignments.length === 0 ? (
                      <div className="mt-4">
                        <StateSurface
                          compact
                          variant="empty"
                          title="No authored assignments yet"
                          description="Create a draft assignment first to distribute it selectively."
                          actionLabel="New Assignment"
                          onAction={() => setCreateDrawerOpen(true)}
                        />
                      </div>
                    ) : (
                      <ul className="mt-4 grid gap-3 sm:grid-cols-2">
                        {managedAssignments.map((a) => (
                          <li
                            key={a.id}
                            className="flex flex-wrap items-center justify-between gap-2 rounded-[var(--radius-md)] border border-[var(--color-border)] bg-[var(--color-surface-raised)] p-3.5 text-xs"
                          >
                            <div className="min-w-0 flex-1">
                              <p className="text-sm font-semibold text-[var(--color-text)]">
                                {a.title}
                              </p>
                              <p className="mt-0.5 font-mono text-[var(--color-text-muted)]">
                                {a.status} · {a.maxPoints !== null ? `${a.maxPoints} pts` : 'Ungraded'} ·{' '}
                                {a.dueAt ? formatUtcTimestamp(a.dueAt) : 'No due date'}
                              </p>
                            </div>
                            <Button
                              type="button"
                              size="sm"
                              variant="secondary"
                              onClick={() => {
                                setDistAssignmentId(a.id);
                                setDistributeDrawerOpen(true);
                              }}
                            >
                              Distribute
                            </Button>
                          </li>
                        ))}
                      </ul>
                    )}
                  </section>
                ) : null}

                <div className="grid gap-6 lg:grid-cols-2">
                  <section className="rounded-[var(--radius-lg)] border border-[var(--color-border)] bg-[var(--color-surface)] p-5 shadow-[var(--shadow-sm)]">
                    <div className="mb-3 flex items-center justify-between gap-2">
                      <div className="flex items-center gap-2">
                        <ClipboardCheck
                          className="h-5 w-5 text-[var(--color-brand-primary-ink)]"
                          aria-hidden="true"
                        />
                        <h2 className="text-lg font-semibold text-[var(--color-text)]">
                          Evaluate Submissions ({managedSubmissions.length})
                        </h2>
                      </div>
                      {managedSubmissions.length > 0 ? (
                        <Button
                          type="button"
                          size="sm"
                          variant="primary"
                          onClick={() => setEvaluateDrawerOpen(true)}
                        >
                          Evaluate Submission
                        </Button>
                      ) : null}
                    </div>

                    {managedSubmissions.length === 0 ? (
                      <StateSurface
                        compact
                        variant="empty"
                        title="No student submissions to evaluate"
                        description="Learner submissions for distributed assignments appear here for scoring and feedback."
                      />
                    ) : (
                      <ul className="space-y-2.5">
                        {managedSubmissions.map((sub) => (
                          <li
                            key={sub.id}
                            className="flex flex-wrap items-center justify-between gap-2 rounded-[var(--radius-md)] border border-[var(--color-border)] bg-[var(--color-surface-raised)] p-3 text-xs"
                          >
                            <div className="min-w-0 flex-1">
                              <p className="font-mono font-semibold text-[var(--color-text)]">
                                {sub.learnerUserId}
                              </p>
                              <p className="text-[var(--color-text-muted)]">
                                {sub.assignmentId} · {sub.status}
                                {sub.awardedPoints !== null
                                  ? ` · ${sub.awardedPoints} pts`
                                  : ''}
                              </p>
                            </div>
                            <Button
                              type="button"
                              size="sm"
                              variant="secondary"
                              onClick={() => {
                                setEvalSubmissionId(sub.id);
                                setEvalPoints(
                                  sub.awardedPoints !== null
                                    ? String(sub.awardedPoints)
                                    : '',
                                );
                                setEvalFeedback(sub.evaluatorFeedback ?? '');
                                setEvalStatus(
                                  sub.status === 'returned'
                                    ? 'returned'
                                    : 'evaluated',
                                );
                                setEvaluateDrawerOpen(true);
                              }}
                            >
                              Evaluate
                            </Button>
                          </li>
                        ))}
                      </ul>
                    )}
                  </section>

                  <section className="rounded-[var(--radius-lg)] border border-[var(--color-border)] bg-[var(--color-surface)] p-5 shadow-[var(--shadow-sm)]">
                    <h2 className="text-lg font-semibold text-[var(--color-text)]">
                      Teacher Authorised Report
                    </h2>
                    <p className="mt-1 text-xs text-[var(--color-text-muted)]">
                      Respects explicit learner personal-share consents and excludes
                      unconsented personal study data.
                    </p>

                    <div className="mt-4 flex flex-col gap-3 sm:flex-row sm:items-end">
                      <div className="min-w-0 flex-1">
                        <Select
                          label="Assignment"
                          value={reportAssignmentId}
                          options={managedAssignments.map((a) => ({
                            value: a.id,
                            label: a.title,
                          }))}
                          onChange={(event) =>
                            setReportAssignmentId(event.target.value)
                          }
                        />
                      </div>
                      <Button
                        type="button"
                        isLoading={loadingReport}
                        disabled={!reportAssignmentId}
                        onClick={() => void handleLoadReport()}
                      >
                        Load Report
                      </Button>
                    </div>

                    {report ? (
                      <div className="mt-4 space-y-3 rounded-[var(--radius-md)] border border-[var(--color-border)] bg-[var(--color-surface-raised)] p-4 text-xs">
                        <p className="font-semibold text-[var(--color-text)]">
                          {report.assignmentTitle} · Targeted:{' '}
                          {report.targetedLearnerCount} · Submitted:{' '}
                          {report.submittedCount} · Evaluated:{' '}
                          {report.evaluatedCount}
                        </p>
                        <p className="flex items-start gap-2 rounded-[var(--radius-sm)] border border-[var(--color-border)] bg-[var(--color-surface)] p-2.5 text-[var(--color-brand-primary-ink)]">
                          <ShieldCheck
                            className="mt-0.5 h-3.5 w-3.5 shrink-0"
                            aria-hidden="true"
                          />
                          <span>{report.personalDataBoundaryNote}</span>
                        </p>

                        {/* Mobile < sm cards */}
                        <ul className="space-y-2 sm:hidden">
                          {report.submissions.map((row) => (
                            <li
                              key={row.submissionId}
                              className="rounded-[var(--radius-sm)] border border-[var(--color-border)] bg-[var(--color-surface)] p-2.5"
                            >
                              <div className="flex flex-wrap items-center justify-between gap-2">
                                <span className="font-mono font-semibold text-[var(--color-text)]">
                                  {row.learnerUserId}
                                </span>
                                <span className="font-semibold uppercase text-[var(--color-text-muted)]">
                                  {row.status}
                                  {row.awardedPoints !== null
                                    ? ` · ${row.awardedPoints} pts`
                                    : ''}
                                </span>
                              </div>
                              <p className="mt-1 text-[var(--color-text-muted)]">
                                Consented personal scopes:{' '}
                                {row.consentedScopes.length > 0
                                  ? `${row.consentedScopes.join(', ')} (active)`
                                  : 'None (revoked or private personal space kept isolated)'}
                              </p>
                            </li>
                          ))}
                        </ul>

                        {/* Desktop sm+ table */}
                        <div className="hidden overflow-x-auto rounded-[var(--radius-sm)] border border-[var(--color-border)] sm:block">
                          <table className="min-w-full divide-y divide-[var(--color-divider)] text-left text-xs">
                            <thead className="bg-[var(--color-surface)] text-[var(--color-text-muted)]">
                              <tr>
                                <th scope="col" className="px-3 py-2 font-semibold">
                                  Learner
                                </th>
                                <th scope="col" className="px-3 py-2 font-semibold">
                                  Status
                                </th>
                                <th scope="col" className="px-3 py-2 font-semibold">
                                  Points
                                </th>
                                <th scope="col" className="px-3 py-2 font-semibold">
                                  Consented Scopes
                                </th>
                              </tr>
                            </thead>
                            <tbody className="divide-y divide-[var(--color-divider)] bg-[var(--color-surface)]">
                              {report.submissions.map((row) => (
                                <tr key={row.submissionId}>
                                  <td className="px-3 py-2 font-mono font-semibold text-[var(--color-text)]">
                                    {row.learnerUserId}
                                  </td>
                                  <td className="px-3 py-2 uppercase text-[var(--color-text-muted)]">
                                    {row.status}
                                  </td>
                                  <td className="px-3 py-2 tabular-nums text-[var(--color-text)]">
                                    {row.awardedPoints !== null ? row.awardedPoints : '—'}
                                  </td>
                                  <td className="px-3 py-2 text-[var(--color-text-muted)]">
                                    {row.consentedScopes.length > 0
                                      ? `${row.consentedScopes.join(', ')} (active)`
                                      : 'None (revoked or private personal space kept isolated)'}
                                  </td>
                                </tr>
                              ))}
                            </tbody>
                          </table>
                        </div>
                      </div>
                    ) : null}
                  </section>
                </div>
              </div>
            ),
          },
        ]}
      />

      {/* Drawer: Submit Work */}
      <ActionDrawerForm
        open={submitDrawerOpen}
        onClose={() => setSubmitDrawerOpen(false)}
        title="Submit Work"
        description={
          selectedSubmitAssignment
            ? `Submitting evidence for ${selectedSubmitAssignment.title}.`
            : 'Select a targeted assignment first.'
        }
        submitLabel="Submit Response"
        isSubmitting={submittingResponse}
        submitDisabled={!selectedSubmitAssignment}
        onSubmit={(event) => void handleSubmitResponse(event)}
      >
        {selectedSubmitAssignment ? (
          <>
            <Select
              label="Completion Method"
              value={completionMethod}
              options={selectedSubmitAssignment.permittedCompletionMethods.map(
                (m) => ({
                  value: m,
                  label: formatCompletionMethodLabel(m),
                }),
              )}
              onChange={(event) =>
                setCompletionMethod(
                  event.target.value as AssignmentCompletionMethodClient,
                )
              }
            />

            {completionMethod === 'written_response' ||
            completionMethod === 'other' ? (
              <Textarea
                label="Written Response / Notes"
                rows={4}
                placeholder="Write your solution or reflection here..."
                value={writtenResponse}
                onChange={(event) => setWrittenResponse(event.target.value)}
              />
            ) : null}

            {completionMethod === 'test_attempt' ||
            completionMethod === 'practice_set' ? (
              <Input
                label="Linked Attempt / Practice Set ID"
                placeholder="e.g. attempt_123"
                value={linkedAttemptId}
                onChange={(event) => setLinkedAttemptId(event.target.value)}
              />
            ) : null}

            {completionMethod === 'pdf_upload_ref' ||
            completionMethod === 'project_link' ||
            completionMethod === 'attendance' ? (
              <Input
                label="Artifact URL or Storage Reference"
                placeholder="e.g. https://... or doc_ref_..."
                value={artifactRef}
                onChange={(event) => setArtifactRef(event.target.value)}
              />
            ) : null}

            <Input
              label="Submission Audit Note (optional)"
              placeholder="Brief context for your evaluator"
              value={submissionNote}
              onChange={(event) => setSubmissionNote(event.target.value)}
            />
          </>
        ) : (
          <StateSurface
            compact
            variant="empty"
            title="Select a targeted assignment"
            description="Pick an assignment from your feed to submit evidence."
          />
        )}
      </ActionDrawerForm>

      {/* Drawer: New Assignment */}
      <ActionDrawerForm
        open={createDrawerOpen}
        onClose={() => setCreateDrawerOpen(false)}
        title="New Assignment"
        description="Author an institutional assignment draft before selective distribution."
        submitLabel="Save Assignment Draft"
        isSubmitting={creatingAssignment}
        submitDisabled={asgnMethods.length === 0 || !selectedInstitutionId}
        onSubmit={(event) => void handleCreateAssignment(event)}
      >
        <Input
          label="Assignment Title"
          required
          placeholder="e.g. Kinematics Checkpoint"
          value={asgnTitle}
          onChange={(event) => setAsgnTitle(event.target.value)}
        />
        <Textarea
          label="Instructions"
          rows={2}
          value={asgnInstructions}
          onChange={(event) => setAsgnInstructions(event.target.value)}
        />
        <div className="grid gap-3 sm:grid-cols-2">
          <Select
            label="Reference Kind"
            value={asgnRefKind}
            options={REFERENCE_KIND_OPTIONS}
            onChange={(event) =>
              setAsgnRefKind(
                event.target.value as AssignmentReferenceKindClient,
              )
            }
          />
          <Input
            label="Reference Resource ID (optional)"
            placeholder="e.g. test_pub_1"
            value={asgnRefResourceId}
            onChange={(event) => setAsgnRefResourceId(event.target.value)}
          />
        </div>
        <Input
          label="External Resource URL (optional)"
          placeholder="https://..."
          value={asgnExternalUrl}
          onChange={(event) => setAsgnExternalUrl(event.target.value)}
        />

        <fieldset className="space-y-2">
          <legend className="text-sm font-medium text-[var(--color-text)]">
            Permitted Completion Methods
          </legend>
          <div className="grid gap-2 sm:grid-cols-2">
            {ALL_COMPLETION_METHODS.map((method) => (
              <Checkbox
                key={method}
                label={formatCompletionMethodLabel(method)}
                checked={asgnMethods.includes(method)}
                onChange={() => toggleMethod(method)}
              />
            ))}
          </div>
        </fieldset>

        <div className="grid gap-3 sm:grid-cols-2">
          <Input
            label="Due Timestamp (ISO or local)"
            type="datetime-local"
            value={asgnDueAt}
            onChange={(event) => setAsgnDueAt(event.target.value)}
          />
          <Input
            label="Max Points"
            type="number"
            min="0"
            value={asgnMaxPoints}
            onChange={(event) => setAsgnMaxPoints(event.target.value)}
          />
        </div>

        <Checkbox
          label="Allow late submissions after dueAt"
          checked={asgnLateAllowed}
          onChange={(event) => setAsgnLateAllowed(event.target.checked)}
        />

        <Input
          label="Assigned Evaluator IDs (comma-separated, optional)"
          placeholder="e.g. eval-1"
          value={asgnEvaluatorsCsv}
          onChange={(event) => setAsgnEvaluatorsCsv(event.target.value)}
        />
      </ActionDrawerForm>

      {/* Drawer: Selective Distribution */}
      <ActionDrawerForm
        open={distributeDrawerOpen}
        onClose={() => setDistributeDrawerOpen(false)}
        title="Distribute Selectively"
        description="Target explicit cohorts or learners without altering personal study schedules."
        submitLabel="Distribute Selectively"
        isSubmitting={distributingAssignment}
        submitDisabled={!distAssignmentId || !selectedInstitutionId}
        onSubmit={(event) => void handleDistributeAssignment(event)}
      >
        <Select
          label="Assignment"
          value={distAssignmentId}
          options={managedAssignments.map((a) => ({
            value: a.id,
            label: `${a.title} (${a.status})`,
          }))}
          onChange={(event) => setDistAssignmentId(event.target.value)}
        />

        <Select
          label="Targeting Scope"
          value={distScope}
          options={[
            { value: 'cohort', label: 'Selected Cohorts' },
            {
              value: 'selected_learners',
              label: 'Selected Learners',
            },
          ]}
          onChange={(event) =>
            setDistScope(event.target.value as 'cohort' | 'selected_learners')
          }
        />

        {distScope === 'cohort' ? (
          <Input
            label="Cohort IDs (comma-separated)"
            required
            placeholder={
              cohorts[0] ? `e.g. ${cohorts[0].id}` : 'e.g. cohort_123'
            }
            value={distCohortIdsCsv}
            onChange={(event) => setDistCohortIdsCsv(event.target.value)}
          />
        ) : (
          <Input
            label="Learner User IDs (comma-separated)"
            required
            placeholder="e.g. student-1"
            value={distLearnersCsv}
            onChange={(event) => setDistLearnersCsv(event.target.value)}
          />
        )}
      </ActionDrawerForm>

      {/* Drawer: Evaluate Submission */}
      <ActionDrawerForm
        open={evaluateDrawerOpen}
        onClose={() => setEvaluateDrawerOpen(false)}
        title="Evaluate Submission"
        description="Record points within 0 to assignment maxPoints and provide qualitative evaluator feedback."
        submitLabel="Save Evaluation"
        isSubmitting={evaluatingSubmission}
        submitDisabled={!evalSubmissionId}
        onSubmit={(event) => void handleEvaluateSubmission(event)}
      >
        <Select
          label="Submission"
          value={evalSubmissionId}
          options={managedSubmissions.map((sub) => ({
            value: sub.id,
            label: `${sub.learnerUserId} · ${sub.assignmentId} (${sub.status})`,
          }))}
          onChange={(event) => setEvalSubmissionId(event.target.value)}
        />
        <div className="grid gap-3 sm:grid-cols-2">
          <Input
            label="Awarded Points"
            type="number"
            min="0"
            placeholder="e.g. 90"
            value={evalPoints}
            onChange={(event) => setEvalPoints(event.target.value)}
          />
          <Select
            label="Evaluation Status"
            value={evalStatus}
            options={[
              { value: 'evaluated', label: 'Evaluated' },
              {
                value: 'returned',
                label: 'Returned for Revision',
              },
            ]}
            onChange={(event) =>
              setEvalStatus(event.target.value as 'evaluated' | 'returned')
            }
          />
        </div>
        <Textarea
          label="Evaluator Feedback"
          rows={3}
          value={evalFeedback}
          onChange={(event) => setEvalFeedback(event.target.value)}
        />
      </ActionDrawerForm>
    </div>
  );
}
