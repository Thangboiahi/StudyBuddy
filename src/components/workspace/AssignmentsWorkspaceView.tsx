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
  RefreshCw,
  Send,
  ShieldCheck,
} from 'lucide-react';
import { StateSurface } from '@/components/feedback/StateSurface';
import {
  Button,
  Checkbox,
  Collapsible,
  Input,
  Select,
  Tabs,
  Textarea,
  useToast,
  type SelectOption,
} from '@/components/ui';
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
              <span className="inline-flex items-center gap-1.5 rounded-[var(--radius-sm)] border border-[var(--color-border)] bg-[var(--color-surface-raised)] px-2.5 py-1 text-xs font-semibold text-[var(--color-text-muted)]">
                <ShieldCheck className="h-3.5 w-3.5" aria-hidden="true" />
                Selective Non-Broadcast Distribution — Personal Study Plans &amp; Notes Untouched
              </span>
            </div>
            <h1 className="text-2xl font-bold tracking-tight text-[var(--color-text)] sm:text-3xl">
              Academic Assignments &amp; Selective Notices
            </h1>
            <p className="max-w-3xl text-sm text-[var(--color-text-muted)]">
              View assignments and notices selectively targeted to your cohorts or
              account (<span className="font-mono text-xs">{userId}</span>), submit
              flexible evidence, and manage institutional authoring and authorised
              reports when you hold teacher or evaluator permissions.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <Button
              type="button"
              variant="secondary"
              size="sm"
              isLoading={loading}
              onClick={() => void refreshFeeds(selectedInstitutionId)}
            >
              <RefreshCw className="h-4 w-4" aria-hidden="true" />
              Refresh
            </Button>
            <Link
              href="/app/institutions"
              className="inline-flex min-h-11 items-center gap-2 rounded-[var(--radius-md)] border border-[var(--color-border)] bg-[var(--color-surface-raised)] px-4 py-2 text-sm font-medium text-[var(--color-text)] transition-colors hover:bg-[var(--color-brand-primary-subtle)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--color-focus)]"
            >
              <Building2 className="h-4 w-4" aria-hidden="true" />
              Institutions &amp; Consents
              <ArrowRight className="h-4 w-4" aria-hidden="true" />
            </Link>
          </div>
        </div>

        {institutions.length > 0 ? (
          <div className="mt-5 grid gap-4 border-t border-[var(--color-divider)] pt-4 sm:grid-cols-2 lg:items-end">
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
            {selectedSummary ? (
              <p className="rounded-[var(--radius-md)] border border-[var(--color-border)] bg-[var(--color-surface-raised)] p-3 text-xs text-[var(--color-text-muted)]">
                Active roles in{' '}
                <span className="font-semibold text-[var(--color-text)]">
                  {selectedSummary.institution.name}
                </span>
                : {selectedSummary.membership.roles.map(formatInstitutionRoleLabel).join(', ')}
              </p>
            ) : null}
          </div>
        ) : null}
      </section>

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
                          Review Cohort Memberships (/app/institutions)
                        </Link>
                      </div>
                    </div>
                  ) : (
                    <ul className="grid gap-3 sm:grid-cols-2">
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

                <div className="grid gap-6 lg:grid-cols-2">
                  <section className="rounded-[var(--radius-lg)] border border-[var(--color-border)] bg-[var(--color-surface)] p-5 shadow-[var(--shadow-sm)]">
                    <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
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

                    <div className="mb-4 grid gap-3 sm:grid-cols-2">
                      <Input
                        label="Search Assignments"
                        placeholder="Filter by title or instructions..."
                        value={searchQuery}
                        onChange={(event) => setSearchQuery(event.target.value)}
                      />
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
                            Manage Institutions &amp; Consents (/app/institutions)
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
                            Institutions &amp; Consents (/app/institutions)
                          </Link>
                        </div>
                      </div>
                    ) : (
                      <ul className="space-y-3">
                        {filteredAssignments.map((asgn) => {
                          const submission = mySubmissions.find(
                            (sub) => sub.assignmentId === asgn.id,
                          );
                          const isSelected = submitAssignmentId === asgn.id;
                          return (
                            <li
                              key={asgn.id}
                              className="rounded-[var(--radius-md)] border border-[var(--color-border)] bg-[var(--color-surface-raised)] p-4 text-xs"
                            >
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
                                  variant={isSelected ? 'primary' : 'secondary'}
                                  onClick={() => {
                                    setSubmitAssignmentId(asgn.id);
                                    const nextMethod = asgn.permittedCompletionMethods[0];
                                    if (nextMethod) {
                                      setCompletionMethod(nextMethod);
                                    }
                                  }}
                                >
                                  {isSelected ? 'Selected' : 'Submit / View'}
                                </Button>
                              </div>

                              {asgn.instructions ? (
                                <p className="mt-2 text-[var(--color-text-muted)]">
                                  {asgn.instructions}
                                </p>
                              ) : null}

                              <div className="mt-2.5 flex flex-wrap items-center gap-2">
                                <span className="inline-flex items-center gap-1 rounded-[var(--radius-sm)] border border-[var(--color-border)] bg-[var(--color-surface)] px-2 py-0.5 text-[var(--color-text-muted)]">
                                  <Clock className="h-3 w-3" aria-hidden="true" />
                                  {asgn.dueAt ? `Due ${asgn.dueAt}` : 'No hard deadline'}
                                </span>
                                <span className="rounded-[var(--radius-sm)] border border-[var(--color-border)] bg-[var(--color-surface)] px-2 py-0.5 text-[var(--color-text-muted)]">
                                  {asgn.lateSubmissionAllowed
                                    ? 'Late submission allowed'
                                    : 'Strict due-date cutoff'}
                                </span>
                                {submission ? (
                                  <span className="inline-flex items-center gap-1 rounded-[var(--radius-sm)] border border-[var(--color-success)] bg-[var(--color-success-subtle)] px-2 py-0.5 font-semibold text-[var(--color-success-ink)]">
                                    <CheckCircle2
                                      className="h-3 w-3"
                                      aria-hidden="true"
                                    />
                                    {submission.status}
                                    {submission.awardedPoints !== null
                                      ? ` · ${submission.awardedPoints}/${asgn.maxPoints ?? '—'} pts`
                                      : ''}
                                  </span>
                                ) : null}
                              </div>

                              {submission?.evaluatorFeedback ? (
                                <p className="mt-2 rounded-[var(--radius-sm)] border border-[var(--color-border)] bg-[var(--color-surface)] p-2 text-[var(--color-text)]">
                                  Feedback: {submission.evaluatorFeedback}
                                </p>
                              ) : null}

                              {submission && submission.history.length > 0 ? (
                                <div className="mt-2">
                                  <Collapsible
                                    title={`Submission Audit Trail (${submission.history.length})`}
                                  >
                                    <ul className="space-y-1 text-xs text-[var(--color-text-muted)]">
                                      {submission.history.map((entry, idx) => (
                                        <li key={`${entry.timestamp}_${idx}`}>
                                          <span className="font-mono font-semibold uppercase">
                                            {entry.action}
                                          </span>{' '}
                                          by {entry.actorUserId} · {entry.timestamp}
                                          {entry.note ? ` — "${entry.note}"` : ''}
                                        </li>
                                      ))}
                                    </ul>
                                  </Collapsible>
                                </div>
                              ) : null}
                            </li>
                          );
                        })}
                      </ul>
                    )}
                  </section>

                  <section className="rounded-[var(--radius-lg)] border border-[var(--color-border)] bg-[var(--color-surface)] p-5 shadow-[var(--shadow-sm)]">
                    <div className="mb-3 flex items-center gap-2">
                      <Send
                        className="h-5 w-5 text-[var(--color-brand-primary-ink)]"
                        aria-hidden="true"
                      />
                      <h2 className="text-lg font-semibold text-[var(--color-text)]">
                        Submit Assignment Response
                      </h2>
                    </div>

                    {!selectedSubmitAssignment ? (
                      <StateSurface
                        variant="empty"
                        title="Select a targeted assignment"
                        description="Pick an assignment from the targeted list to submit using one of its permitted completion methods."
                      />
                    ) : (
                      <form
                        onSubmit={(event) => void handleSubmitResponse(event)}
                        className="space-y-4"
                      >
                        <p className="text-xs font-medium text-[var(--color-text-muted)]">
                          Submitting for:{' '}
                          <span className="font-semibold text-[var(--color-text)]">
                            {selectedSubmitAssignment.title}
                          </span>
                        </p>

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
                            onChange={(event) =>
                              setWrittenResponse(event.target.value)
                            }
                          />
                        ) : null}

                        {completionMethod === 'test_attempt' ||
                        completionMethod === 'practice_set' ? (
                          <Input
                            label="Linked Attempt / Practice Set ID"
                            placeholder="e.g. attempt_123"
                            value={linkedAttemptId}
                            onChange={(event) =>
                              setLinkedAttemptId(event.target.value)
                            }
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
                          onChange={(event) =>
                            setSubmissionNote(event.target.value)
                          }
                        />

                        <Button type="submit" isLoading={submittingResponse}>
                          Submit Response
                        </Button>
                      </form>
                    )}
                  </section>
                </div>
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
                  <div className="grid gap-6 lg:grid-cols-2">
                    <section className="rounded-[var(--radius-lg)] border border-[var(--color-border)] bg-[var(--color-surface)] p-5 shadow-[var(--shadow-sm)]">
                      <h2 className="text-lg font-semibold text-[var(--color-text)]">
                        Author Academic Assignment
                      </h2>
                      <form
                        onSubmit={(event) => void handleCreateAssignment(event)}
                        className="mt-4 space-y-3"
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
                          onChange={(event) =>
                            setAsgnInstructions(event.target.value)
                          }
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
                            onChange={(event) =>
                              setAsgnRefResourceId(event.target.value)
                            }
                          />
                        </div>
                        <Input
                          label="External Resource URL (optional)"
                          placeholder="https://..."
                          value={asgnExternalUrl}
                          onChange={(event) =>
                            setAsgnExternalUrl(event.target.value)
                          }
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
                            onChange={(event) =>
                              setAsgnMaxPoints(event.target.value)
                            }
                          />
                        </div>

                        <Checkbox
                          label="Allow late submissions after dueAt"
                          checked={asgnLateAllowed}
                          onChange={(event) =>
                            setAsgnLateAllowed(event.target.checked)
                          }
                        />

                        <Input
                          label="Assigned Evaluator IDs (comma-separated, optional)"
                          placeholder="e.g. eval-1"
                          value={asgnEvaluatorsCsv}
                          onChange={(event) =>
                            setAsgnEvaluatorsCsv(event.target.value)
                          }
                        />

                        <Button
                          type="submit"
                          isLoading={creatingAssignment}
                          disabled={asgnMethods.length === 0}
                        >
                          Save Assignment Draft
                        </Button>
                      </form>
                    </section>

                    <section className="rounded-[var(--radius-lg)] border border-[var(--color-border)] bg-[var(--color-surface)] p-5 shadow-[var(--shadow-sm)]">
                      <h2 className="text-lg font-semibold text-[var(--color-text)]">
                        Selective Distribution
                      </h2>
                      <p className="mt-1 text-xs text-[var(--color-text-muted)]">
                        Target specific cohorts ({cohorts.length} available) or
                        explicit learner IDs. Broad untargeted broadcasts are rejected.
                      </p>

                      {managedAssignments.length === 0 ? (
                        <div className="mt-3">
                          <StateSurface
                            variant="empty"
                            title="No authored assignments yet"
                            description="Create a draft assignment first to distribute it selectively."
                          />
                        </div>
                      ) : (
                        <form
                          onSubmit={(event) =>
                            void handleDistributeAssignment(event)
                          }
                          className="mt-4 space-y-3"
                        >
                          <Select
                            label="Assignment"
                            value={distAssignmentId}
                            options={managedAssignments.map((a) => ({
                              value: a.id,
                              label: `${a.title} (${a.status})`,
                            }))}
                            onChange={(event) =>
                              setDistAssignmentId(event.target.value)
                            }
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
                              setDistScope(
                                event.target.value as
                                  | 'cohort'
                                  | 'selected_learners',
                              )
                            }
                          />

                          {distScope === 'cohort' ? (
                            <Input
                              label="Cohort IDs (comma-separated)"
                              required
                              placeholder={
                                cohorts[0]
                                  ? `e.g. ${cohorts[0].id}`
                                  : 'e.g. cohort_123'
                              }
                              value={distCohortIdsCsv}
                              onChange={(event) =>
                                setDistCohortIdsCsv(event.target.value)
                              }
                            />
                          ) : (
                            <Input
                              label="Learner User IDs (comma-separated)"
                              required
                              placeholder="e.g. student-1"
                              value={distLearnersCsv}
                              onChange={(event) =>
                                setDistLearnersCsv(event.target.value)
                              }
                            />
                          )}

                          <Button type="submit" isLoading={distributingAssignment}>
                            Distribute Selectively
                          </Button>
                        </form>
                      )}
                    </section>
                  </div>
                ) : null}

                <div className="grid gap-6 lg:grid-cols-2">
                  <section className="rounded-[var(--radius-lg)] border border-[var(--color-border)] bg-[var(--color-surface)] p-5 shadow-[var(--shadow-sm)]">
                    <div className="mb-3 flex items-center gap-2">
                      <ClipboardCheck
                        className="h-5 w-5 text-[var(--color-brand-primary-ink)]"
                        aria-hidden="true"
                      />
                      <h2 className="text-lg font-semibold text-[var(--color-text)]">
                        Evaluate Submissions ({managedSubmissions.length})
                      </h2>
                    </div>

                    {managedSubmissions.length === 0 ? (
                      <StateSurface
                        variant="empty"
                        title="No student submissions to evaluate"
                        description="Learner submissions for distributed assignments appear here for scoring and feedback."
                      />
                    ) : (
                      <form
                        onSubmit={(event) => void handleEvaluateSubmission(event)}
                        className="space-y-3"
                      >
                        <Select
                          label="Submission"
                          value={evalSubmissionId}
                          options={managedSubmissions.map((sub) => ({
                            value: sub.id,
                            label: `${sub.learnerUserId} · ${sub.assignmentId} (${sub.status})`,
                          }))}
                          onChange={(event) =>
                            setEvalSubmissionId(event.target.value)
                          }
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
                              setEvalStatus(
                                event.target.value as 'evaluated' | 'returned',
                              )
                            }
                          />
                        </div>
                        <Textarea
                          label="Evaluator Feedback"
                          rows={2}
                          value={evalFeedback}
                          onChange={(event) => setEvalFeedback(event.target.value)}
                        />
                        <Button type="submit" isLoading={evaluatingSubmission}>
                          Save Evaluation
                        </Button>
                      </form>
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
                        <ul className="space-y-2">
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
                      </div>
                    ) : null}
                  </section>
                </div>
              </div>
            ),
          },
        ]}
      />
    </div>
  );
}
