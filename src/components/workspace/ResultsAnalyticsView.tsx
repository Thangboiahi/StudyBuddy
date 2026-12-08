'use client';

import Link from 'next/link';
import { useEffect, useMemo, useState, type FormEvent } from 'react';
import {
  AlertTriangle,
  BarChart3,
  CheckCircle2,
  ClipboardCheck,
  Clock,
  Lock,
  RefreshCw,
  ShieldCheck,
  Sparkles,
  Trophy,
  UserCheck,
} from 'lucide-react';
import { StateSurface } from '@/components/feedback/StateSurface';
import { WorkspaceIcon } from '@/components/layout/WorkspaceIcons';
import {
  Button,
  Checkbox,
  Collapsible,
  Input,
  MasteryBar,
  MetricStatTile,
  ProgressRing,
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
  formatAnswerSummary,
  formatDurationSeconds,
  formatEvaluationStatusLabel,
  formatRankingVisibilityLabel,
  formatReleasePolicyLabel,
  formatTieBreakerLabel,
  type ClientAttemptEvaluationRecord,
  type ClientCandidateResultView,
  type ClientRankingBoardView,
  type ClientRankingScope,
  type ClientResultsTestSummary,
  type ClientSubmittedAttemptSummary,
} from './evaluationClientTypes';

const CSRF_HEADER_NAME = 'x-studybuddy-csrf';
const CSRF_HEADER_VALUE = '1';

interface ApiErrorPayload {
  readonly error?: {
    readonly code?: string;
    readonly message?: string;
  };
}

function formatFinalSourceLabel(
  source:
    | 'deterministic'
    | 'ai_pending_approval'
    | 'human_override'
    | 'ungraded',
): string {
  switch (source) {
    case 'deterministic':
      return 'Deterministic';
    case 'ai_pending_approval':
      return 'AI Pending Approval';
    case 'human_override':
      return 'Human Override';
    case 'ungraded':
      return 'Ungraded';
  }
}

type FailedScorecardAction =
  | { readonly kind: 'refresh' }
  | { readonly kind: 'evaluate'; readonly attemptId: string };

type FailedExaminerAction =
  | 'load'
  | 'human'
  | 'ai'
  | 'recalculate'
  | 'release';

export interface ResultsAnalyticsViewProps {
  readonly userId: string;
  readonly activeTenantId: string | null;
  readonly initialSubmittedAttempts: readonly ClientSubmittedAttemptSummary[];
  readonly initialResultViews: readonly ClientCandidateResultView[];
  readonly initialOwnedTests: readonly ClientResultsTestSummary[];
  readonly initialRankableTests: readonly ClientResultsTestSummary[];
  readonly initialPersistenceAvailable?: boolean;
  readonly initialError?: string | null;
  readonly initialActiveTab?: 'scorecards' | 'examiner' | 'rankings';
  readonly initialExaminerEvaluations?: readonly ClientAttemptEvaluationRecord[];
  readonly initialRankingBoard?: ClientRankingBoardView | null;
  readonly initialScorecardFilter?: string;
  readonly initialExaminerFilter?: string;
  readonly initialExaminerError?: string | null;
  readonly initialRankingError?: string | null;
}

export function ResultsAnalyticsView({
  userId,
  activeTenantId,
  initialSubmittedAttempts,
  initialResultViews,
  initialOwnedTests,
  initialRankableTests,
  initialPersistenceAvailable = true,
  initialError = null,
  initialActiveTab = 'scorecards',
  initialExaminerEvaluations = [],
  initialRankingBoard = null,
  initialScorecardFilter = '',
  initialExaminerFilter = '',
  initialExaminerError = null,
  initialRankingError = null,
}: ResultsAnalyticsViewProps) {
  const { pushToast } = useToast();

  const [activeTab, setActiveTab] = useState<string>(initialActiveTab);
  const [isOffline, setIsOffline] = useState(false);
  const [persistenceAvailable] = useState(initialPersistenceAvailable);
  const [loadError, setLoadError] = useState<string | null>(initialError);

  // Scorecard state
  const [submittedAttempts, setSubmittedAttempts] = useState<
    readonly ClientSubmittedAttemptSummary[]
  >(initialSubmittedAttempts);
  const [resultViews, setResultViews] = useState<
    readonly ClientCandidateResultView[]
  >(initialResultViews);
  const [selectedAttemptId, setSelectedAttemptId] = useState<string>(
    initialResultViews[0]?.attemptId ??
      initialSubmittedAttempts[0]?.attemptId ??
      '',
  );
  const [scorecardFilter, setScorecardFilter] = useState<string>(
    initialScorecardFilter,
  );
  const [isEvaluatingAttemptId, setIsEvaluatingAttemptId] = useState<
    string | null
  >(null);
  const [isRefreshingScorecards, setIsRefreshingScorecards] = useState(false);
  const [scorecardActionError, setScorecardActionError] = useState<
    string | null
  >(null);
  const [lastFailedScorecardAction, setLastFailedScorecardAction] =
    useState<FailedScorecardAction | null>(null);

  // Examiner Review state
  const [selectedExaminerTestId, setSelectedExaminerTestId] = useState<string>(
    initialOwnedTests[0]?.testId ?? '',
  );
  const [examinerEvaluations, setExaminerEvaluations] = useState<
    readonly ClientAttemptEvaluationRecord[]
  >(initialExaminerEvaluations);
  const [examinerFilter, setExaminerFilter] = useState<string>(
    initialExaminerFilter,
  );
  const [selectedEvaluationId, setSelectedEvaluationId] = useState<string>(
    initialExaminerEvaluations[0]?.id ?? '',
  );
  const [selectedQuestionSnapshotId, setSelectedQuestionSnapshotId] =
    useState<string>(
      initialExaminerEvaluations[0]?.questionEvaluations[0]
        ?.questionSnapshotId ?? '',
    );
  const [isLoadingExaminerList, setIsLoadingExaminerList] = useState(false);
  const [examinerError, setExaminerError] = useState<string | null>(
    initialExaminerError,
  );
  const [lastFailedExaminerAction, setLastFailedExaminerAction] =
    useState<FailedExaminerAction | null>(null);

  // Human review form draft (preserved on error)
  const [humanMarksInput, setHumanMarksInput] = useState<string>('0');
  const [humanCommentInput, setHumanCommentInput] = useState<string>('');
  const [humanApprovedInput, setHumanApprovedInput] = useState<boolean>(true);
  const [isSubmittingHuman, setIsSubmittingHuman] = useState(false);

  // Optional AI rubric form draft (preserved on error)
  const [aiMarksInput, setAiMarksInput] = useState<string>('0');
  const [aiConfidenceInput, setAiConfidenceInput] = useState<string>('0.8');
  const [aiUncertaintyInput, setAiUncertaintyInput] = useState<string>('');
  const [aiRubricMatchesInput, setAiRubricMatchesInput] = useState<string>('');
  const [isSubmittingAi, setIsSubmittingAi] = useState(false);

  // Recalculate & Release state
  const [recalcReasonInput, setRecalcReasonInput] = useState<string>('');
  const [isRecalculating, setIsRecalculating] = useState(false);
  const [isReleasing, setIsReleasing] = useState(false);

  // Examiner action drawers
  const [isHumanDrawerOpen, setIsHumanDrawerOpen] = useState(false);
  const [isAiDrawerOpen, setIsAiDrawerOpen] = useState(false);
  const [isRecalcDrawerOpen, setIsRecalcDrawerOpen] = useState(false);

  // Official Rankings state
  const [selectedRankingTestId, setSelectedRankingTestId] = useState<string>(
    initialRankableTests[0]?.testId ?? '',
  );
  const [rankingScope, setRankingScope] =
    useState<ClientRankingScope>('overall');
  const [rankingSectionId, setRankingSectionId] = useState<string>('');
  const [rankingThresholdInput, setRankingThresholdInput] =
    useState<string>('1');
  const [rankingBoard, setRankingBoard] =
    useState<ClientRankingBoardView | null>(initialRankingBoard);
  const [isLoadingRankings, setIsLoadingRankings] = useState(false);
  const [rankingError, setRankingError] = useState<string | null>(
    initialRankingError,
  );

  useEffect(() => {
    if (typeof window === 'undefined') {
      return;
    }
    const syncOnline = () => setIsOffline(!window.navigator.onLine);
    syncOnline();
    window.addEventListener('online', syncOnline);
    window.addEventListener('offline', syncOnline);
    return () => {
      window.removeEventListener('online', syncOnline);
      window.removeEventListener('offline', syncOnline);
    };
  }, []);

  const resultViewByAttemptId = useMemo(() => {
    const map = new Map<string, ClientCandidateResultView>();
    for (const view of resultViews) {
      map.set(view.attemptId, view);
    }
    return map;
  }, [resultViews]);

  const filteredSubmittedAttempts = useMemo(() => {
    const query = scorecardFilter.trim().toLowerCase();
    if (!query) {
      return submittedAttempts;
    }
    return submittedAttempts.filter(
      (att) =>
        att.testId.toLowerCase().includes(query) ||
        att.attemptId.toLowerCase().includes(query) ||
        att.mode.toLowerCase().includes(query),
    );
  }, [submittedAttempts, scorecardFilter]);

  const activeResultView = useMemo(() => {
    if (!selectedAttemptId) {
      return resultViews[0] ?? null;
    }
    return resultViewByAttemptId.get(selectedAttemptId) ?? null;
  }, [resultViewByAttemptId, resultViews, selectedAttemptId]);

  const filteredExaminerEvaluations = useMemo(() => {
    const query = examinerFilter.trim().toLowerCase();
    if (!query) {
      return examinerEvaluations;
    }
    return examinerEvaluations.filter(
      (ev) =>
        ev.id.toLowerCase().includes(query) ||
        ev.ownerUserId.toLowerCase().includes(query) ||
        ev.attemptId.toLowerCase().includes(query) ||
        ev.evaluationStatus.toLowerCase().includes(query) ||
        ev.releaseStatus.toLowerCase().includes(query),
    );
  }, [examinerEvaluations, examinerFilter]);

  const selectedExaminerEvaluation = useMemo(
    () =>
      examinerEvaluations.find((ev) => ev.id === selectedEvaluationId) ??
      examinerEvaluations[0] ??
      null,
    [examinerEvaluations, selectedEvaluationId],
  );

  const selectedExaminerQuestion = useMemo(
    () =>
      selectedExaminerEvaluation?.questionEvaluations.find(
        (q) => q.questionSnapshotId === selectedQuestionSnapshotId,
      ) ?? null,
    [selectedExaminerEvaluation, selectedQuestionSnapshotId],
  );

  const selectedRankingTest = useMemo(
    () =>
      initialRankableTests.find((t) => t.testId === selectedRankingTestId) ??
      null,
    [initialRankableTests, selectedRankingTestId],
  );

  async function handleRefreshScorecards() {
    if (isRefreshingScorecards) return;
    if (isOffline) {
      pushToast({
        variant: 'warning',
        title: 'Offline mode',
        description: 'Reconnect to refresh scorecards and analytics.',
      });
      return;
    }

    setIsRefreshingScorecards(true);
    setScorecardActionError(null);
    setLastFailedScorecardAction(null);
    setLoadError(null);

    try {
      const response = await fetch('/api/workspace/results/evaluations', {
        method: 'GET',
        headers: { Accept: 'application/json' },
        cache: 'no-store',
      });
      const payload = (await response.json().catch(() => ({}))) as {
        resultViews?: ClientCandidateResultView[];
      } & ApiErrorPayload;

      if (!response.ok || !payload.resultViews) {
        throw new Error(
          payload.error?.message ?? 'Unable to refresh candidate scorecards.',
        );
      }

      setResultViews(payload.resultViews);
      const evaluatedIds = new Set(
        payload.resultViews.map((view) => view.attemptId),
      );
      setSubmittedAttempts((prev) =>
        prev.map((item) => ({
          ...item,
          hasEvaluation: evaluatedIds.has(item.attemptId),
        })),
      );
    } catch (error) {
      const message =
        error instanceof Error
          ? error.message
          : 'Unable to refresh candidate scorecards.';
      setScorecardActionError(message);
      setLastFailedScorecardAction({ kind: 'refresh' });
    } finally {
      setIsRefreshingScorecards(false);
    }
  }

  async function handleEvaluateAttempt(attemptId: string) {
    if (isEvaluatingAttemptId) return;
    setIsEvaluatingAttemptId(attemptId);
    setScorecardActionError(null);
    setLastFailedScorecardAction(null);

    try {
      const response = await fetch('/api/workspace/results/evaluations', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Accept: 'application/json',
          [CSRF_HEADER_NAME]: CSRF_HEADER_VALUE,
        },
        body: JSON.stringify({
          action: 'evaluate',
          attemptId,
        }),
      });
      const payload = (await response.json().catch(() => ({}))) as {
        resultView?: ClientCandidateResultView;
      } & ApiErrorPayload;

      if (!response.ok || !payload.resultView) {
        throw new Error(
          payload.error?.message ?? 'Unable to evaluate submitted attempt.',
        );
      }

      const nextView = payload.resultView;
      setResultViews((prev) => {
        const filtered = prev.filter(
          (item) => item.attemptId !== nextView.attemptId,
        );
        return [nextView, ...filtered];
      });
      setSubmittedAttempts((prev) =>
        prev.map((item) =>
          item.attemptId === attemptId ? { ...item, hasEvaluation: true } : item,
        ),
      );
      setSelectedAttemptId(attemptId);

      pushToast({
        variant: 'success',
        title: 'Evaluation completed',
        description:
          nextView.releaseStatus === 'released'
            ? 'Your scorecard and analytics are ready.'
            : 'Evaluation recorded. Restricted answers remain protected until release.',
      });
    } catch (error) {
      const message =
        error instanceof Error
          ? error.message
          : 'Unable to evaluate submitted attempt.';
      setScorecardActionError(message);
      setLastFailedScorecardAction({ kind: 'evaluate', attemptId });
    } finally {
      setIsEvaluatingAttemptId(null);
    }
  }

  async function handleRetryScorecardAction() {
    if (!lastFailedScorecardAction || lastFailedScorecardAction.kind === 'refresh') {
      await handleRefreshScorecards();
      return;
    }
    await handleEvaluateAttempt(lastFailedScorecardAction.attemptId);
  }

  async function handleLoadExaminerEvaluations(testId: string) {
    if (!testId || isLoadingExaminerList) return;
    setIsLoadingExaminerList(true);
    setExaminerError(null);
    setLastFailedExaminerAction(null);

    try {
      const response = await fetch(
        `/api/workspace/results/evaluations?testId=${encodeURIComponent(testId)}`,
        {
          method: 'GET',
          headers: { Accept: 'application/json' },
          cache: 'no-store',
        },
      );
      const payload = (await response.json().catch(() => ({}))) as {
        evaluations?: ClientAttemptEvaluationRecord[];
      } & ApiErrorPayload;

      if (!response.ok || !payload.evaluations) {
        throw new Error(
          payload.error?.message ??
            'Unable to load evaluations for examiner review.',
        );
      }

      setExaminerEvaluations(payload.evaluations);
      const firstEval = payload.evaluations[0];
      if (firstEval) {
        setSelectedEvaluationId((prev) =>
          payload.evaluations?.some((item) => item.id === prev)
            ? prev
            : firstEval.id,
        );
        setSelectedQuestionSnapshotId((prev) =>
          prev || (firstEval.questionEvaluations[0]?.questionSnapshotId ?? ''),
        );
      } else {
        setSelectedEvaluationId('');
        setSelectedQuestionSnapshotId('');
      }
    } catch (error) {
      setExaminerError(
        error instanceof Error
          ? error.message
          : 'Unable to load evaluations for examiner review.',
      );
      setLastFailedExaminerAction('load');
    } finally {
      setIsLoadingExaminerList(false);
    }
  }

  function upsertExaminerEvaluation(updated: ClientAttemptEvaluationRecord) {
    setExaminerEvaluations((prev) =>
      prev.map((item) => (item.id === updated.id ? updated : item)),
    );
  }

  async function submitHumanReviewRequest() {
    if (!selectedExaminerEvaluation || !selectedQuestionSnapshotId) {
      setExaminerError('Select an evaluation and question before saving.');
      return;
    }

    const parsedMarks = Number.parseFloat(humanMarksInput);
    if (!Number.isFinite(parsedMarks)) {
      setExaminerError('Enter a valid numeric mark for human review.');
      return;
    }
    if (humanCommentInput.trim().length === 0) {
      setExaminerError('Provide a concise examiner review comment.');
      return;
    }

    setIsSubmittingHuman(true);
    setExaminerError(null);
    setLastFailedExaminerAction(null);
    try {
      const response = await fetch('/api/workspace/results/evaluations', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Accept: 'application/json',
          [CSRF_HEADER_NAME]: CSRF_HEADER_VALUE,
        },
        body: JSON.stringify({
          action: 'record_human',
          evaluationId: selectedExaminerEvaluation.id,
          questionSnapshotId: selectedQuestionSnapshotId,
          awardedMarks: parsedMarks,
          comment: humanCommentInput.trim(),
          approved: humanApprovedInput,
        }),
      });
      const payload = (await response.json().catch(() => ({}))) as {
        evaluation?: ClientAttemptEvaluationRecord;
      } & ApiErrorPayload;

      if (!response.ok || !payload.evaluation) {
        throw new Error(
          payload.error?.message ?? 'Unable to record human review.',
        );
      }

      upsertExaminerEvaluation(payload.evaluation);
      setHumanCommentInput('');
      setIsHumanDrawerOpen(false);
      pushToast({
        variant: 'success',
        title: 'Human review saved',
        description:
          'Examiner marks recorded independently and protected from AI overwrites.',
      });
    } catch (error) {
      setExaminerError(
        error instanceof Error
          ? error.message
          : 'Unable to record human review.',
      );
      setLastFailedExaminerAction('human');
    } finally {
      setIsSubmittingHuman(false);
    }
  }

  async function handleSubmitHumanReview(event: FormEvent) {
    event.preventDefault();
    await submitHumanReviewRequest();
  }

  async function submitAiEvaluationRequest() {
    if (!selectedExaminerEvaluation || !selectedQuestionSnapshotId) {
      setExaminerError(
        'Select an evaluation and question before recording an AI rubric suggestion.',
      );
      return;
    }

    const parsedMarks = Number.parseFloat(aiMarksInput);
    const parsedConfidence = Number.parseFloat(aiConfidenceInput);
    if (!Number.isFinite(parsedMarks) || parsedMarks < 0) {
      setExaminerError('Enter valid non-negative AI suggested marks.');
      return;
    }
    if (
      !Number.isFinite(parsedConfidence) ||
      parsedConfidence < 0 ||
      parsedConfidence > 1
    ) {
      setExaminerError('AI confidence must be between 0 and 1.');
      return;
    }

    setIsSubmittingAi(true);
    setExaminerError(null);
    setLastFailedExaminerAction(null);
    try {
      const rubricMatches = aiRubricMatchesInput
        .split(',')
        .map((item) => item.trim())
        .filter((item) => item.length > 0);

      const response = await fetch('/api/workspace/results/evaluations', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Accept: 'application/json',
          [CSRF_HEADER_NAME]: CSRF_HEADER_VALUE,
        },
        body: JSON.stringify({
          action: 'record_ai',
          evaluationId: selectedExaminerEvaluation.id,
          questionSnapshotId: selectedQuestionSnapshotId,
          suggestedMarks: parsedMarks,
          confidenceScore: parsedConfidence,
          uncertaintyNote: aiUncertaintyInput.trim() || null,
          rubricMatches,
        }),
      });
      const payload = (await response.json().catch(() => ({}))) as {
        evaluation?: ClientAttemptEvaluationRecord;
      } & ApiErrorPayload;

      if (!response.ok || !payload.evaluation) {
        throw new Error(
          payload.error?.message ?? 'Unable to record AI rubric assessment.',
        );
      }

      upsertExaminerEvaluation(payload.evaluation);
      setIsAiDrawerOpen(false);
      pushToast({
        variant: 'info',
        title: 'AI rubric suggestion recorded',
        description:
          'Stored separately from human overrides. Existing teacher marks remain unchanged.',
      });
    } catch (error) {
      setExaminerError(
        error instanceof Error
          ? error.message
          : 'Unable to record AI rubric assessment.',
      );
      setLastFailedExaminerAction('ai');
    } finally {
      setIsSubmittingAi(false);
    }
  }

  async function handleSubmitAiEvaluation(event: FormEvent) {
    event.preventDefault();
    await submitAiEvaluationRequest();
  }

  async function submitRecalculateRequest() {
    if (!selectedExaminerEvaluation) return;
    if (recalcReasonInput.trim().length === 0) {
      setExaminerError('Provide an audit reason before recalculating.');
      return;
    }

    setIsRecalculating(true);
    setExaminerError(null);
    setLastFailedExaminerAction(null);
    try {
      const response = await fetch('/api/workspace/results/evaluations', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Accept: 'application/json',
          [CSRF_HEADER_NAME]: CSRF_HEADER_VALUE,
        },
        body: JSON.stringify({
          action: 'recalculate',
          evaluationId: selectedExaminerEvaluation.id,
          reason: recalcReasonInput.trim(),
        }),
      });
      const payload = (await response.json().catch(() => ({}))) as {
        evaluation?: ClientAttemptEvaluationRecord;
      } & ApiErrorPayload;

      if (!response.ok || !payload.evaluation) {
        throw new Error(
          payload.error?.message ?? 'Unable to recalculate evaluation.',
        );
      }

      upsertExaminerEvaluation(payload.evaluation);
      setRecalcReasonInput('');
      setIsRecalcDrawerOpen(false);
      pushToast({
        variant: 'success',
        title: 'Recalculation audited',
        description: `Revision #${payload.evaluation.recalculationHistory.length} recorded while preserving human overrides.`,
      });
    } catch (error) {
      setExaminerError(
        error instanceof Error
          ? error.message
          : 'Unable to recalculate evaluation.',
      );
      setLastFailedExaminerAction('recalculate');
    } finally {
      setIsRecalculating(false);
    }
  }

  async function handleRecalculate(event: FormEvent) {
    event.preventDefault();
    await submitRecalculateRequest();
  }

  async function handleReleaseResult() {
    if (!selectedExaminerEvaluation || isReleasing) return;
    setIsReleasing(true);
    setExaminerError(null);
    setLastFailedExaminerAction(null);

    try {
      const response = await fetch('/api/workspace/results/evaluations', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Accept: 'application/json',
          [CSRF_HEADER_NAME]: CSRF_HEADER_VALUE,
        },
        body: JSON.stringify({
          action: 'release',
          evaluationId: selectedExaminerEvaluation.id,
        }),
      });
      const payload = (await response.json().catch(() => ({}))) as {
        evaluation?: ClientAttemptEvaluationRecord;
      } & ApiErrorPayload;

      if (!response.ok || !payload.evaluation) {
        throw new Error(
          payload.error?.message ?? 'Unable to release evaluation result.',
        );
      }

      upsertExaminerEvaluation(payload.evaluation);
      setIsAiDrawerOpen(false);
      pushToast({
        variant: 'success',
        title: 'Result released',
        description:
          'Candidate can now inspect full scorecard, solutions, and analytics.',
      });
    } catch (error) {
      setExaminerError(
        error instanceof Error
          ? error.message
          : 'Unable to release evaluation result.',
      );
      setLastFailedExaminerAction('release');
    } finally {
      setIsReleasing(false);
    }
  }

  async function handleRetryExaminerAction() {
    switch (lastFailedExaminerAction) {
      case 'human':
        await submitHumanReviewRequest();
        return;
      case 'ai':
        await submitAiEvaluationRequest();
        return;
      case 'recalculate':
        await submitRecalculateRequest();
        return;
      case 'release':
        await handleReleaseResult();
        return;
      default:
        await handleLoadExaminerEvaluations(selectedExaminerTestId);
    }
  }

  async function handleLoadRankings() {
    if (!selectedRankingTestId || isLoadingRankings) return;
    if (rankingScope === 'sectional' && !rankingSectionId) {
      setRankingError('Select a section to compute sectional rankings.');
      return;
    }

    setIsLoadingRankings(true);
    setRankingError(null);

    try {
      const params = new URLSearchParams({
        testId: selectedRankingTestId,
        scope: rankingScope,
      });
      if (rankingScope === 'sectional' && rankingSectionId) {
        params.set('sectionId', rankingSectionId);
      }
      if (rankingScope === 'institution_batch' && activeTenantId) {
        params.set('tenantId', activeTenantId);
      }
      const parsedThreshold = Number.parseInt(rankingThresholdInput, 10);
      if (Number.isInteger(parsedThreshold) && parsedThreshold >= 1) {
        params.set('minimumParticipantThreshold', String(parsedThreshold));
      }

      const response = await fetch(
        `/api/workspace/results/rankings?${params.toString()}`,
        {
          method: 'GET',
          headers: { Accept: 'application/json' },
          cache: 'no-store',
        },
      );
      const payload = (await response.json().catch(() => ({}))) as {
        rankingBoard?: ClientRankingBoardView;
      } & ApiErrorPayload;

      if (!response.ok || !payload.rankingBoard) {
        throw new Error(
          payload.error?.message ?? 'Unable to load official rankings.',
        );
      }

      setRankingBoard(payload.rankingBoard);
    } catch (error) {
      setRankingBoard(null);
      setRankingError(
        error instanceof Error
          ? error.message
          : 'Unable to load official rankings.',
      );
    } finally {
      setIsLoadingRankings(false);
    }
  }

  if (!persistenceAvailable) {
    return (
      <div className="mx-auto max-w-5xl px-4 py-6 sm:px-6">
        <StateSurface
          variant="error"
          badgeLabel="Persistence unconfigured"
          title="Evaluation & Results persistence is not configured"
          description="Connect Firestore credentials to evaluate submitted attempts, store examiner reviews, and compute official rankings."
          actionLabel="Back to Exams & Practice"
          actionHref="/app/exams"
        />
      </div>
    );
  }

  const tabs: TabItem[] = [
    {
      id: 'scorecards',
      label: `My Scorecards & Analytics (${resultViews.length})`,
      content: (
        <div className="space-y-6">
          {scorecardActionError ? (
            <div
              role="alert"
              className="flex flex-wrap items-center justify-between gap-3 rounded-[var(--radius-md)] border border-[var(--color-danger)] bg-[var(--color-danger-subtle)] px-4 py-3 text-sm text-[var(--color-danger-ink)]"
            >
              <div className="flex items-start gap-2">
                <AlertTriangle
                  className="mt-0.5 h-4 w-4 shrink-0"
                  aria-hidden="true"
                />
                <span>{scorecardActionError}</span>
              </div>
              <div className="flex items-center gap-2">
                <Button
                  size="sm"
                  variant="secondary"
                  onClick={() => void handleRetryScorecardAction()}
                >
                  Retry
                </Button>
                <Button
                  size="sm"
                  variant="ghost"
                  onClick={() => {
                    setScorecardActionError(null);
                    setLastFailedScorecardAction(null);
                  }}
                >
                  Dismiss
                </Button>
              </div>
            </div>
          ) : null}

          {submittedAttempts.length === 0 && resultViews.length === 0 ? (
            <StateSurface
              variant="empty"
              title="No submitted attempts or scorecards yet"
              description="Complete an examination, practice, or revision attempt first to generate deterministic scores, analytics breakdowns, and official rankings."
              actionLabel="Go to Exams & Practice"
              actionHref="/app/exams"
            />
          ) : (
            <div className="grid gap-6 lg:grid-cols-12">
              <section
                aria-label="Submitted attempts list"
                className="space-y-4 lg:col-span-4"
              >
                <div className="rounded-[var(--radius-lg)] border border-[var(--color-border)] bg-[var(--color-surface)] p-4">
                  <div className="flex items-center justify-between gap-2">
                    <h2 className="text-sm font-semibold text-[var(--color-text)]">
                      Submitted Attempts
                    </h2>
                    <Button
                      size="sm"
                      variant="secondary"
                      onClick={() => void handleRefreshScorecards()}
                      isLoading={isRefreshingScorecards}
                    >
                      <RefreshCw className="h-3.5 w-3.5" aria-hidden="true" />
                      <span>Refresh</span>
                    </Button>
                  </div>

                  <div className="mt-3">
                    <Input
                      label="Filter attempts"
                      placeholder="Filter by test ID, attempt ID, or mode..."
                      value={scorecardFilter}
                      onChange={(e) => setScorecardFilter(e.target.value)}
                    />
                  </div>

                  {filteredSubmittedAttempts.length === 0 ? (
                    <div className="mt-4">
                      <StateSurface
                        variant="empty"
                        title="No matching attempts"
                        description="Adjust or clear your filter to inspect submitted attempts."
                        actionLabel="Reset filters"
                        onAction={() => setScorecardFilter('')}
                      />
                    </div>
                  ) : (
                    <ul className="mt-4 space-y-2.5">
                      {filteredSubmittedAttempts.map((attempt) => {
                        const view = resultViewByAttemptId.get(
                          attempt.attemptId,
                        );
                        const isSelected =
                          selectedAttemptId === attempt.attemptId;
                        return (
                          <li
                            key={attempt.attemptId}
                            className={`rounded-[var(--radius-md)] border p-3 transition-colors ${
                              isSelected
                                ? 'border-[var(--color-brand-primary)] bg-[var(--color-brand-primary-subtle)]'
                                : 'border-[var(--color-border)] bg-[var(--color-surface-raised)]'
                            }`}
                          >
                            <div className="flex flex-wrap items-center justify-between gap-2">
                              <span className="font-mono text-xs font-semibold text-[var(--color-text)]">
                                {attempt.testId}
                              </span>
                              <span className="rounded-[var(--radius-sm)] border border-[var(--color-border)] bg-[var(--color-surface)] px-2 py-0.5 text-xs font-medium text-[var(--color-text-muted)]">
                                {attempt.mode} · #{attempt.attemptNumber}
                              </span>
                            </div>
                            <p className="mt-1 font-mono text-xs text-[var(--color-text-muted)]">
                              Attempt: {attempt.attemptId}
                            </p>
                            <div className="mt-2 flex flex-wrap items-center gap-1.5">
                              {attempt.isFirstEligibleRankingAttempt ? (
                                <span className="inline-flex items-center gap-1 rounded-[var(--radius-sm)] border border-[var(--color-border)] bg-[var(--color-surface)] px-2 py-0.5 text-xs font-medium text-[var(--color-brand-primary-ink)]">
                                  <Trophy
                                    className="h-3 w-3"
                                    aria-hidden="true"
                                  />
                                  <span>First Eligible Ranking Attempt</span>
                                </span>
                              ) : null}
                              {view ? (
                                <span className="inline-flex items-center gap-1 rounded-[var(--radius-sm)] border border-[var(--color-border)] bg-[var(--color-surface)] px-2 py-0.5 text-xs font-medium text-[var(--color-text)]">
                                  {view.releaseStatus === 'released' ? (
                                    <>
                                      <CheckCircle2
                                        className="h-3 w-3 text-[var(--color-success-ink)]"
                                        aria-hidden="true"
                                      />
                                      <span>Released</span>
                                    </>
                                  ) : (
                                    <>
                                      <Lock
                                        className="h-3 w-3 text-[var(--color-brand-secondary-ink)]"
                                        aria-hidden="true"
                                      />
                                      <span>Unreleased</span>
                                    </>
                                  )}
                                </span>
                              ) : (
                                <span className="inline-flex items-center gap-1 rounded-[var(--radius-sm)] border border-[var(--color-border)] bg-[var(--color-surface)] px-2 py-0.5 text-xs font-medium text-[var(--color-warning-ink)]">
                                  <Clock
                                    className="h-3 w-3"
                                    aria-hidden="true"
                                  />
                                  <span>Not Evaluated Yet</span>
                                </span>
                              )}
                            </div>
                            <div className="mt-3 flex flex-wrap gap-2">
                              {view ? (
                                <Button
                                  size="sm"
                                  variant={isSelected ? 'primary' : 'secondary'}
                                  onClick={() =>
                                    setSelectedAttemptId(attempt.attemptId)
                                  }
                                >
                                  View Scorecard
                                </Button>
                              ) : (
                                <Button
                                  size="sm"
                                  variant="primary"
                                  isLoading={
                                    isEvaluatingAttemptId === attempt.attemptId
                                  }
                                  onClick={() =>
                                    void handleEvaluateAttempt(
                                      attempt.attemptId,
                                    )
                                  }
                                >
                                  Run Evaluation
                                </Button>
                              )}
                            </div>
                          </li>
                        );
                      })}
                    </ul>
                  )}
                </div>
              </section>

              <section
                aria-label="Selected scorecard and analytics"
                className="space-y-4 lg:col-span-8"
              >
                {!activeResultView ? (
                  <StateSurface
                    variant="empty"
                    title="Select an evaluated attempt"
                    description="Run evaluation on a submitted attempt or choose an existing scorecard to view results and analytics."
                  />
                ) : activeResultView.releaseStatus !== 'released' ? (
                  <div className="rounded-[var(--radius-lg)] border border-[var(--color-border)] bg-[var(--color-surface)] p-5">
                    <div className="flex items-start gap-3">
                      <Lock
                        className="mt-0.5 h-5 w-5 shrink-0 text-[var(--color-brand-secondary-ink)]"
                        aria-hidden="true"
                      />
                      <div className="min-w-0 flex-1 space-y-2">
                        <h2 className="text-base font-semibold text-[var(--color-text)]">
                          Result Pending Release (Pre-Release Protected)
                        </h2>
                        <p className="text-sm text-[var(--color-text-muted)]">
                          Restricted evaluation details—including obtained marks,
                          answer keys, rubrics, and solutions—remain hidden until
                          release policy requirements are fulfilled.
                        </p>
                        <dl className="mt-3 grid gap-3 sm:grid-cols-2">
                          <div className="rounded-[var(--radius-md)] border border-[var(--color-border)] bg-[var(--color-surface-raised)] p-3">
                            <dt className="text-xs font-medium text-[var(--color-text-muted)]">
                              Evaluation Status
                            </dt>
                            <dd className="mt-1 text-sm font-semibold text-[var(--color-text)]">
                              {formatEvaluationStatusLabel(
                                activeResultView.evaluationStatus,
                              )}
                            </dd>
                          </div>
                          <div className="rounded-[var(--radius-md)] border border-[var(--color-border)] bg-[var(--color-surface-raised)] p-3">
                            <dt className="text-xs font-medium text-[var(--color-text-muted)]">
                              Release Policy
                            </dt>
                            <dd className="mt-1 text-sm font-semibold text-[var(--color-text)]">
                              {formatReleasePolicyLabel(
                                activeResultView.resultReleasePolicy,
                              )}
                            </dd>
                          </div>
                          <div className="rounded-[var(--radius-md)] border border-[var(--color-border)] bg-[var(--color-surface-raised)] p-3">
                            <dt className="text-xs font-medium text-[var(--color-text-muted)]">
                              Completion &amp; Time Spent
                            </dt>
                            <dd className="mt-1 text-sm font-semibold text-[var(--color-text)] tabular-nums">
                              {activeResultView.completionPercent}% ·{' '}
                              {formatDurationSeconds(
                                activeResultView.timeSpentSeconds,
                              )}
                            </dd>
                          </div>
                          <div className="rounded-[var(--radius-md)] border border-[var(--color-border)] bg-[var(--color-surface-raised)] p-3">
                            <dt className="text-xs font-medium text-[var(--color-text-muted)]">
                              Maximum Marks
                            </dt>
                            <dd className="mt-1 text-sm font-semibold text-[var(--color-text)] tabular-nums">
                              {activeResultView.totalMaxMarks}
                            </dd>
                          </div>
                        </dl>
                      </div>
                    </div>
                  </div>
                ) : (
                  <div className="space-y-5">
                    <div className="rounded-[var(--radius-lg)] border border-[var(--color-border)] bg-[var(--color-surface)] p-5 shadow-[var(--shadow-sm)] sm:p-6">
                      <div className="flex flex-wrap items-start justify-between gap-4 border-b border-[var(--color-divider)] pb-4">
                        <div className="space-y-1">
                          <h2 className="text-base font-semibold text-[var(--color-text)] sm:text-lg">
                            Released Scorecard — {activeResultView.testId}
                          </h2>
                          <p className="text-xs text-[var(--color-text-muted)]">
                            Snapshot v{activeResultView.snapshotVersionNumber} ·{' '}
                            {formatEvaluationStatusLabel(
                              activeResultView.evaluationStatus,
                            )}
                            {activeResultView.isFirstEligibleRankingAttempt
                              ? ' · Counts Toward Official Ranking'
                              : ' · Personal Practice / Repeat Attempt'}
                          </p>
                        </div>
                        <span className="inline-flex items-center gap-1.5 rounded-[var(--radius-sm)] border border-[var(--color-success)] bg-[var(--color-success-subtle)] px-2.5 py-1 text-xs font-semibold text-[var(--color-success-ink)]">
                          <CheckCircle2
                            className="h-3.5 w-3.5"
                            aria-hidden="true"
                          />
                          <span>Released</span>
                        </span>
                      </div>

                      {(() => {
                        const totalObtained =
                          activeResultView.totalObtainedMarks ?? 0;
                        const totalMax = activeResultView.totalMaxMarks;
                        const scorePct =
                          activeResultView.analytics?.percentage ??
                          (totalMax > 0
                            ? Math.round((totalObtained / totalMax) * 100)
                            : 0);
                        const scoreTone =
                          scorePct >= 70
                            ? 'success'
                            : scorePct >= 45
                              ? 'warning'
                              : 'danger';
                        return (
                          <div className="mt-5 flex flex-col gap-5">
                            <div className="flex flex-wrap items-center justify-between gap-4 rounded-[var(--radius-md)] border border-[var(--color-border)] bg-[var(--color-surface-raised)] p-4">
                              <ProgressRing
                                value={scorePct}
                                max={100}
                                size={84}
                                strokeWidth={7}
                                tone={scoreTone}
                                label="Overall Score"
                                sublabel={`${totalObtained} / ${totalMax} marks`}
                              />
                              <div className="flex flex-wrap items-center gap-3 text-xs text-[var(--color-text-muted)]">
                                <span className="inline-flex items-center gap-1.5 rounded-[var(--radius-sm)] border border-[var(--color-border)] bg-[var(--color-surface)] px-2.5 py-1 font-medium text-[var(--color-text)]">
                                  <Clock
                                    className="h-3.5 w-3.5 text-[var(--color-brand-primary-ink)]"
                                    aria-hidden="true"
                                  />
                                  <span>
                                    {formatDurationSeconds(
                                      activeResultView.timeSpentSeconds,
                                    )}
                                  </span>
                                </span>
                                <span className="rounded-[var(--radius-sm)] border border-[var(--color-border)] bg-[var(--color-surface)] px-2.5 py-1 font-medium text-[var(--color-danger-ink)] tabular-nums">
                                  Negative: -{activeResultView.totalNegativeMarks ?? 0}
                                </span>
                              </div>
                            </div>

                            <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
                              <MetricStatTile
                                label="Score"
                                value={`${totalObtained} / ${totalMax}`}
                                caption={`${scorePct}% overall score`}
                                icon={<WorkspaceIcon id="award" />}
                                tone="primary"
                              />
                              <MetricStatTile
                                label="Accuracy"
                                value={`${activeResultView.accuracyPercent ?? 0}%`}
                                caption={`Completion: ${activeResultView.completionPercent}%`}
                                icon={<WorkspaceIcon id="target" />}
                                tone="secondary"
                              />
                              <MetricStatTile
                                label="Rank Eligibility"
                                value={
                                  activeResultView.isFirstEligibleRankingAttempt
                                    ? 'Eligible'
                                    : 'Practice'
                                }
                                caption={
                                  activeResultView.isFirstEligibleRankingAttempt
                                    ? 'First eligible attempt'
                                    : 'Non-ranking repeat/practice'
                                }
                                icon={<WorkspaceIcon id="chart" />}
                                tone={
                                  activeResultView.isFirstEligibleRankingAttempt
                                    ? 'success'
                                    : 'accent'
                                }
                              />
                              <MetricStatTile
                                label="Release Status"
                                value="Released"
                                caption={formatReleasePolicyLabel(
                                  activeResultView.resultReleasePolicy,
                                )}
                                icon={<WorkspaceIcon id="shield" />}
                                tone="success"
                              />
                            </div>
                          </div>
                        );
                      })()}
                    </div>

                    {activeResultView.analytics ? (
                      <div className="rounded-[var(--radius-lg)] border border-[var(--color-border)] bg-[var(--color-surface)] p-5 shadow-[var(--shadow-sm)]">
                        <div className="flex items-center gap-2">
                          <BarChart3
                            className="h-4 w-4 text-[var(--color-brand-primary-ink)]"
                            aria-hidden="true"
                          />
                          <h3 className="text-sm font-semibold text-[var(--color-text)]">
                            Section, Difficulty &amp; Topic Analytics
                          </h3>
                        </div>

                        <div className="mt-4 grid gap-4 sm:grid-cols-2">
                          {activeResultView.analytics.sections.map((sec) => {
                            const secPct =
                              sec.maxMarks > 0
                                ? Math.round(
                                    (sec.obtainedMarks / sec.maxMarks) * 100,
                                  )
                                : 0;
                            return (
                              <div
                                key={sec.sectionId}
                                className="space-y-2.5 rounded-[var(--radius-md)] border border-[var(--color-border)] bg-[var(--color-surface-raised)] p-3.5"
                              >
                                <MasteryBar
                                  label={sec.title}
                                  value={secPct}
                                  threshold={70}
                                  meta={`${sec.obtainedMarks}/${sec.maxMarks} · Acc ${sec.accuracyPercent}%`}
                                  tone={secPct >= 70 ? 'success' : 'secondary'}
                                />
                                <p className="text-xs text-[var(--color-text-muted)] tabular-nums">
                                  Correct: {sec.correctCount} · Incorrect:{' '}
                                  {sec.incorrectCount} · Unattempted:{' '}
                                  {sec.unattemptedCount} · Neg: -{sec.negativeMarks}
                                </p>
                              </div>
                            );
                          })}
                        </div>

                        <div className="mt-5 grid gap-5 sm:grid-cols-2">
                          <div className="space-y-2.5">
                            <h4 className="text-xs font-semibold text-[var(--color-text-muted)]">
                              Difficulty Breakdown
                            </h4>
                            <ul className="space-y-2 text-xs">
                              {activeResultView.analytics.difficultyBreakdown.map(
                                (item) => (
                                  <li
                                    key={item.difficulty}
                                    className="flex items-center justify-between rounded-[var(--radius-sm)] border border-[var(--color-border)] bg-[var(--color-surface-raised)] px-3 py-2"
                                  >
                                    <span className="font-medium capitalize text-[var(--color-text)]">
                                      {item.difficulty} ({item.count})
                                    </span>
                                    <span className="font-mono text-[var(--color-text-muted)] tabular-nums">
                                      {item.obtainedMarks} / {item.maxMarks}
                                    </span>
                                  </li>
                                ),
                              )}
                            </ul>
                          </div>

                          <div className="space-y-2.5">
                            <h4 className="text-xs font-semibold text-[var(--color-text-muted)]">
                              Topic Breakdown
                            </h4>
                            <div className="space-y-3">
                              {activeResultView.analytics.topicBreakdown.map(
                                (item) => {
                                  const topicPct =
                                    item.maxMarks > 0
                                      ? Math.round(
                                          (item.obtainedMarks / item.maxMarks) *
                                            100,
                                        )
                                      : 0;
                                  return (
                                    <MasteryBar
                                      key={item.topicKey}
                                      label={`${item.topicKey} (${item.count})`}
                                      value={topicPct}
                                      threshold={70}
                                      meta={`${item.obtainedMarks}/${item.maxMarks}`}
                                      tone={
                                        topicPct >= 70 ? 'success' : 'warning'
                                      }
                                    />
                                  );
                                },
                              )}
                            </div>
                          </div>
                        </div>
                      </div>
                    ) : null}

                    {activeResultView.releasedQuestions &&
                    activeResultView.releasedQuestions.length > 0 ? (
                      <div className="rounded-[var(--radius-lg)] border border-[var(--color-border)] bg-[var(--color-surface)] p-5">
                        <h3 className="text-sm font-semibold text-[var(--color-text)]">
                          Question-by-Question Review
                        </h3>
                        <ul className="mt-3 space-y-3">
                          {activeResultView.releasedQuestions.map(
                            (entry, idx) => (
                              <li
                                key={entry.questionSnapshotId}
                                className="rounded-[var(--radius-md)] border border-[var(--color-border)] bg-[var(--color-surface-raised)] p-4 text-sm"
                              >
                                <div className="flex flex-wrap items-center justify-between gap-2">
                                  <span className="font-semibold text-[var(--color-text)]">
                                    Q{idx + 1} · {entry.questionType}
                                  </span>
                                  <div className="flex flex-wrap items-center gap-1.5">
                                    <span className="inline-flex items-center gap-1 rounded-[var(--radius-sm)] border border-[var(--color-border)] bg-[var(--color-surface)] px-2 py-0.5 text-xs font-semibold text-[var(--color-text)]">
                                      {entry.finalSource ===
                                      'human_override' ? (
                                        <UserCheck
                                          className="h-3 w-3 text-[var(--color-brand-primary-ink)]"
                                          aria-hidden="true"
                                        />
                                      ) : entry.finalSource ===
                                        'ai_pending_approval' ? (
                                        <Sparkles
                                          className="h-3 w-3 text-[var(--color-brand-secondary-ink)]"
                                          aria-hidden="true"
                                        />
                                      ) : (
                                        <CheckCircle2
                                          className="h-3 w-3 text-[var(--color-success-ink)]"
                                          aria-hidden="true"
                                        />
                                      )}
                                      <span>
                                        Source:{' '}
                                        {formatFinalSourceLabel(
                                          entry.finalSource,
                                        )}
                                      </span>
                                    </span>
                                    <span className="rounded-[var(--radius-sm)] border border-[var(--color-border)] bg-[var(--color-surface)] px-2 py-0.5 text-xs font-semibold text-[var(--color-text)] tabular-nums">
                                      Effective Marks:{' '}
                                      {entry.effectiveAwardedMarks} /{' '}
                                      {entry.maxMarks}
                                    </span>
                                  </div>
                                </div>

                                <p className="mt-2 text-xs text-[var(--color-text)]">
                                  <strong>Original Response:</strong>{' '}
                                  {formatAnswerSummary(
                                    entry.originalAnswerSnapshot,
                                  )}
                                </p>

                                {entry.deterministicOutcome &&
                                entry.deterministicOutcome.status !==
                                  'not_applicable' ? (
                                  <p className="mt-1 text-xs text-[var(--color-text-muted)]">
                                    <strong>Deterministic Check:</strong>{' '}
                                    {entry.deterministicOutcome.status} (
                                    {entry.deterministicOutcome.awardedMarks}{' '}
                                    marks, neg -
                                    {
                                      entry.deterministicOutcome
                                        .negativeDeduction
                                    }
                                    )
                                  </p>
                                ) : null}

                                {entry.aiEvaluation ? (
                                  <div className="mt-2 rounded-[var(--radius-sm)] border border-[var(--color-border)] bg-[var(--color-surface)] p-2.5 text-xs">
                                    <p className="flex items-center gap-1.5 font-semibold text-[var(--color-brand-secondary-ink)]">
                                      <Sparkles
                                        className="h-3.5 w-3.5"
                                        aria-hidden="true"
                                      />
                                      <span>
                                        AI Rubric Suggestion:{' '}
                                        {entry.aiEvaluation.suggestedMarks} /{' '}
                                        {entry.aiEvaluation.maxMarks} ·
                                        Confidence:{' '}
                                        {Math.round(
                                          entry.aiEvaluation.confidenceScore *
                                            100,
                                        )}
                                        %
                                      </span>
                                    </p>
                                    {entry.aiEvaluation.flaggedForHumanReview ? (
                                      <p className="mt-1 flex items-center gap-1.5 font-medium text-[var(--color-warning-ink)]">
                                        <AlertTriangle
                                          className="h-3.5 w-3.5 shrink-0"
                                          aria-hidden="true"
                                        />
                                        <span>
                                          Low-Confidence AI Flag — Flagged for
                                          human verification
                                          {entry.aiEvaluation.uncertaintyNote
                                            ? ` — ${entry.aiEvaluation.uncertaintyNote}`
                                            : ''}
                                        </span>
                                      </p>
                                    ) : null}
                                  </div>
                                ) : null}

                                {entry.humanReviews.length > 0 ? (
                                  <div className="mt-2 rounded-[var(--radius-sm)] border border-[var(--color-border)] bg-[var(--color-surface)] p-2.5 text-xs">
                                    <p className="flex items-center gap-1.5 font-semibold text-[var(--color-brand-primary-ink)]">
                                      <UserCheck
                                        className="h-3.5 w-3.5"
                                        aria-hidden="true"
                                      />
                                      <span>
                                        Examiner Human Reviews (
                                        {entry.humanReviews.length})
                                      </span>
                                    </p>
                                    <ul className="mt-1 space-y-1 text-[var(--color-text-muted)]">
                                      {entry.humanReviews.map((rev, rIdx) => (
                                        <li key={`${rev.evaluatorUserId}-${rIdx}`}>
                                          {rev.evaluatorUserId}:{' '}
                                          <strong>{rev.awardedMarks}</strong>{' '}
                                          marks ({rev.approved ? 'Approved' : 'Pending'}) —{' '}
                                          {rev.comment}
                                        </li>
                                      ))}
                                    </ul>
                                  </div>
                                ) : null}

                                {entry.answerKeySummary ||
                                entry.explanationRichText ? (
                                  <div className="mt-2 border-t border-[var(--color-divider)] pt-2 text-xs text-[var(--color-text-muted)]">
                                    {entry.answerKeySummary ? (
                                      <p>
                                        <strong>Answer Key:</strong>{' '}
                                        {entry.answerKeySummary}
                                      </p>
                                    ) : null}
                                    {entry.explanationRichText ? (
                                      <p className="mt-1">
                                        <strong>Explanation:</strong>{' '}
                                        {entry.explanationRichText}
                                      </p>
                                    ) : null}
                                  </div>
                                ) : null}
                              </li>
                            ),
                          )}
                        </ul>
                      </div>
                    ) : null}

                    {activeResultView.recalculationHistory &&
                    activeResultView.recalculationHistory.length > 0 ? (
                      <Collapsible
                        title={`Recalculation Audit History (${activeResultView.recalculationHistory.length})`}
                        description="Immutable audit log of evaluation revisions and score adjustments."
                      >
                        <ul className="space-y-2 text-xs">
                          {activeResultView.recalculationHistory.map((rec) => (
                            <li
                              key={rec.revisionNumber}
                              className="rounded-[var(--radius-sm)] border border-[var(--color-border)] bg-[var(--color-surface-raised)] p-2.5"
                            >
                              <span className="font-semibold text-[var(--color-text)]">
                                Rev #{rec.revisionNumber}
                              </span>{' '}
                              by{' '}
                              <span className="font-mono">
                                {rec.triggeredByUserId}
                              </span>
                              : {rec.previousTotalScore} →{' '}
                              <strong>{rec.newTotalScore}</strong> — {rec.reason}
                            </li>
                          ))}
                        </ul>
                      </Collapsible>
                    ) : null}
                  </div>
                )}
              </section>
            </div>
          )}
        </div>
      ),
    },
    {
      id: 'examiner',
      label: `Examiner Review & Release (${initialOwnedTests.length})`,
      content: (
        <div className="space-y-6">
          {examinerError ? (
            <div
              role="alert"
              className="flex flex-wrap items-center justify-between gap-3 rounded-[var(--radius-md)] border border-[var(--color-danger)] bg-[var(--color-danger-subtle)] px-4 py-3 text-sm text-[var(--color-danger-ink)]"
            >
              <div className="flex items-start gap-2">
                <AlertTriangle
                  className="mt-0.5 h-4 w-4 shrink-0"
                  aria-hidden="true"
                />
                <span>{examinerError}</span>
              </div>
              <div className="flex items-center gap-2">
                <Button
                  size="sm"
                  variant="secondary"
                  onClick={() => void handleRetryExaminerAction()}
                >
                  Retry
                </Button>
                <Button
                  size="sm"
                  variant="ghost"
                  onClick={() => {
                    setExaminerError(null);
                    setLastFailedExaminerAction(null);
                  }}
                >
                  Dismiss
                </Button>
              </div>
            </div>
          ) : null}

          {initialOwnedTests.length === 0 ? (
            <StateSurface
              variant="empty"
              title="No authored or examiner-owned published tests"
              description="Publish a test in Test Builder to review candidate evaluations, add human/AI rubric marks, recalculate scores, and release results."
              actionLabel="Open Test Builder"
              actionHref="/app/tests"
            />
          ) : (
            <div className="space-y-5">
              <div className="rounded-[var(--radius-lg)] border border-[var(--color-border)] bg-[var(--color-surface)] p-4">
                <div className="grid gap-3 sm:grid-cols-12 sm:items-end">
                  <div className="sm:col-span-8">
                    <Select
                      label="Owned / Examiner Published Test"
                      value={selectedExaminerTestId}
                      onChange={(e) => setSelectedExaminerTestId(e.target.value)}
                      options={initialOwnedTests.map((test) => ({
                        value: test.testId,
                        label: `${test.title} (v${test.versionNumber} · ${formatReleasePolicyLabel(test.resultReleasePolicy)})`,
                      }))}
                    />
                  </div>
                  <div className="sm:col-span-4">
                    <Button
                      variant="primary"
                      className="w-full"
                      isLoading={isLoadingExaminerList}
                      onClick={() =>
                        void handleLoadExaminerEvaluations(
                          selectedExaminerTestId,
                        )
                      }
                    >
                      <ClipboardCheck className="h-4 w-4" aria-hidden="true" />
                      <span>Load Evaluations</span>
                    </Button>
                  </div>
                </div>
              </div>

              {examinerEvaluations.length === 0 ? (
                <StateSurface
                  variant="empty"
                  title="No evaluations loaded for this test"
                  description="Click Load Evaluations once candidates have submitted and evaluated attempts for this test."
                />
              ) : (
                <div className="grid gap-6 lg:grid-cols-12">
                  <div className="space-y-3 lg:col-span-4">
                    <h3 className="text-sm font-semibold text-[var(--color-text)]">
                      Attempt Evaluations ({filteredExaminerEvaluations.length}/
                      {examinerEvaluations.length})
                    </h3>
                    <Input
                      label="Filter evaluations"
                      placeholder="Filter by candidate, ID, status, or release..."
                      value={examinerFilter}
                      onChange={(e) => setExaminerFilter(e.target.value)}
                    />
                    {filteredExaminerEvaluations.length === 0 ? (
                      <StateSurface
                        variant="empty"
                        title="No matching evaluations"
                        description="Adjust or reset your evaluation filter to review candidate submissions."
                        actionLabel="Reset filters"
                        onAction={() => setExaminerFilter('')}
                      />
                    ) : (
                      <ul className="space-y-2">
                        {filteredExaminerEvaluations.map((ev) => {
                          const isSelected =
                            selectedExaminerEvaluation?.id === ev.id;
                          return (
                            <li key={ev.id}>
                              <button
                                type="button"
                                onClick={() => {
                                  setSelectedEvaluationId(ev.id);
                                  setSelectedQuestionSnapshotId(
                                    ev.questionEvaluations[0]
                                      ?.questionSnapshotId ?? '',
                                  );
                                }}
                                className={`w-full rounded-[var(--radius-md)] border p-3 text-left text-xs transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--color-focus)] ${
                                  isSelected
                                    ? 'border-[var(--color-brand-primary)] bg-[var(--color-brand-primary-subtle)]'
                                    : 'border-[var(--color-border)] bg-[var(--color-surface)] hover:bg-[var(--color-surface-raised)]'
                                }`}
                              >
                                <p className="font-mono font-semibold text-[var(--color-text)]">
                                  {ev.id} · {ev.ownerUserId}
                                </p>
                                <p className="mt-1 text-[var(--color-text-muted)] tabular-nums">
                                  Score: {ev.totalObtainedMarks} /{' '}
                                  {ev.totalMaxMarks} ·{' '}
                                  {ev.releaseStatus === 'released'
                                    ? 'Released'
                                    : 'Unreleased'}
                                </p>
                                <p className="mt-0.5 text-[var(--color-text-muted)]">
                                  Status:{' '}
                                  {formatEvaluationStatusLabel(
                                    ev.evaluationStatus,
                                  )}
                                </p>
                              </button>
                            </li>
                          );
                        })}
                      </ul>
                    )}
                  </div>

                  {selectedExaminerEvaluation ? (
                    <div className="space-y-5 lg:col-span-8">
                      <div className="rounded-[var(--radius-lg)] border border-[var(--color-border)] bg-[var(--color-surface)] p-4">
                        <div className="flex flex-wrap items-center justify-between gap-3">
                          <div>
                            <h3 className="text-sm font-semibold text-[var(--color-text)]">
                              Reviewing {selectedExaminerEvaluation.id}
                            </h3>
                            <p className="text-xs text-[var(--color-text-muted)] tabular-nums">
                              Total:{' '}
                              {selectedExaminerEvaluation.totalObtainedMarks} /{' '}
                              {selectedExaminerEvaluation.totalMaxMarks} ·
                              Release:{' '}
                              {selectedExaminerEvaluation.releaseStatus}
                            </p>
                          </div>
                          <Button
                            variant="primary"
                            size="sm"
                            isLoading={isReleasing}
                            disabled={
                              selectedExaminerEvaluation.releaseStatus ===
                              'released'
                            }
                            onClick={() => void handleReleaseResult()}
                          >
                            <ShieldCheck
                              className="h-4 w-4"
                              aria-hidden="true"
                            />
                            <span>
                              {selectedExaminerEvaluation.releaseStatus ===
                              'released'
                                ? 'Result Released'
                                : 'Release Result to Candidate'}
                            </span>
                          </Button>
                        </div>

                        <div className="mt-4 space-y-2">
                          <Select
                            label="Question Entry to Review"
                            value={selectedQuestionSnapshotId}
                            onChange={(e) =>
                              setSelectedQuestionSnapshotId(e.target.value)
                            }
                            options={selectedExaminerEvaluation.questionEvaluations.map(
                              (q, idx) => ({
                                value: q.questionSnapshotId,
                                label: `Q${idx + 1} (${q.questionType}) — Effective: ${q.effectiveAwardedMarks}/${q.maxMarks} [${formatFinalSourceLabel(q.finalSource)}]`,
                              }),
                            )}
                          />
                          {selectedExaminerQuestion ? (
                            <div className="flex flex-wrap items-center gap-2 text-xs">
                              <span className="inline-flex items-center gap-1 rounded-[var(--radius-sm)] border border-[var(--color-border)] bg-[var(--color-surface-raised)] px-2 py-0.5 font-semibold text-[var(--color-text)]">
                                Source:{' '}
                                {formatFinalSourceLabel(
                                  selectedExaminerQuestion.finalSource,
                                )}
                              </span>
                              {selectedExaminerQuestion.aiEvaluation
                                ?.flaggedForHumanReview ? (
                                <span className="inline-flex items-center gap-1 rounded-[var(--radius-sm)] border border-[var(--color-warning)] bg-[var(--color-warning-subtle)] px-2 py-0.5 font-semibold text-[var(--color-warning-ink)]">
                                  <AlertTriangle
                                    className="h-3 w-3"
                                    aria-hidden="true"
                                  />
                                  <span>
                                    Low-Confidence AI Flag (
                                    {Math.round(
                                      selectedExaminerQuestion.aiEvaluation
                                        .confidenceScore * 100,
                                    )}
                                    %)
                                  </span>
                                </span>
                              ) : null}
                            </div>
                          ) : null}
                        </div>
                      </div>

                      <div className="grid gap-4 md:grid-cols-2">
                        {/* Side-by-Side Card 1: Human Examiner Override / Final Marks */}
                        <section
                          aria-label="Human Examiner Override"
                          className="flex flex-col justify-between gap-4 rounded-[var(--radius-lg)] border border-[var(--color-brand-primary)] bg-[var(--color-surface)] p-4 shadow-[var(--shadow-sm)]"
                        >
                          <div className="space-y-2.5">
                            <div className="flex flex-wrap items-center justify-between gap-2">
                              <span className="inline-flex items-center gap-1.5 text-sm font-semibold text-[var(--color-brand-primary-ink)]">
                                <UserCheck
                                  className="h-4 w-4 shrink-0"
                                  aria-hidden="true"
                                />
                                <span>Human Examiner Override / Final Marks</span>
                              </span>
                              <span className="rounded-[var(--radius-sm)] border border-[var(--color-border)] bg-[var(--color-brand-primary-subtle)] px-2 py-0.5 text-[11px] font-semibold text-[var(--color-brand-primary-ink)]">
                                Authoritative
                              </span>
                            </div>
                            <p className="text-xs text-[var(--color-text-muted)]">
                              Human marks always take precedence and are never
                              overwritten by subsequent AI rubric evaluations.
                            </p>

                            {selectedExaminerQuestion ? (
                              <div className="rounded-[var(--radius-md)] border border-[var(--color-border)] bg-[var(--color-surface-raised)] p-3 text-xs">
                                <p className="font-semibold text-[var(--color-text)] tabular-nums">
                                  Effective Final Marks:{' '}
                                  {selectedExaminerQuestion.effectiveAwardedMarks}{' '}
                                  / {selectedExaminerQuestion.maxMarks}
                                </p>
                                {selectedExaminerQuestion.humanReviews.length >
                                0 ? (
                                  <ul className="mt-2 space-y-1 text-[var(--color-text-muted)]">
                                    {selectedExaminerQuestion.humanReviews.map(
                                      (rev, idx) => (
                                        <li
                                          key={`${rev.evaluatorUserId}-${idx}`}
                                        >
                                          <strong className="text-[var(--color-text)]">
                                            {rev.awardedMarks} marks
                                          </strong>{' '}
                                          ({rev.approved ? 'Approved' : 'Pending'})
                                          — {rev.comment}
                                        </li>
                                      ),
                                    )}
                                  </ul>
                                ) : (
                                  <p className="mt-1 text-[var(--color-text-muted)]">
                                    No human override recorded for this question yet.
                                  </p>
                                )}
                              </div>
                            ) : null}
                          </div>

                          <Button
                            type="button"
                            variant="primary"
                            size="sm"
                            onClick={() => setIsHumanDrawerOpen(true)}
                          >
                            <UserCheck className="h-4 w-4 shrink-0" aria-hidden="true" />
                            <span>Save Human Review</span>
                          </Button>
                        </section>

                        {/* Side-by-Side Card 2: AI-Assisted Suggestion */}
                        <section
                          aria-label="AI-Assisted Suggestion"
                          className="flex flex-col justify-between gap-4 rounded-[var(--radius-lg)] border border-[var(--color-border)] bg-[var(--color-surface)] p-4 shadow-[var(--shadow-sm)]"
                        >
                          <div className="space-y-2.5">
                            <div className="flex flex-wrap items-center justify-between gap-2">
                              <span className="inline-flex items-center gap-1.5 text-sm font-semibold text-[var(--color-brand-secondary-ink)]">
                                <Sparkles
                                  className="h-4 w-4 shrink-0"
                                  aria-hidden="true"
                                />
                                <span>AI-Assisted Suggestion</span>
                              </span>
                              {selectedExaminerQuestion?.aiEvaluation ? (
                                <span
                                  className={`rounded-[var(--radius-sm)] border px-2 py-0.5 text-[11px] font-semibold tabular-nums ${
                                    selectedExaminerQuestion.aiEvaluation
                                      .flaggedForHumanReview
                                      ? 'border-[var(--color-warning)] bg-[var(--color-warning-subtle)] text-[var(--color-warning-ink)]'
                                      : 'border-[var(--color-border)] bg-[var(--color-brand-secondary-subtle)] text-[var(--color-brand-secondary-ink)]'
                                  }`}
                                >
                                  Confidence:{' '}
                                  {Math.round(
                                    selectedExaminerQuestion.aiEvaluation
                                      .confidenceScore * 100,
                                  )}
                                  %
                                </span>
                              ) : (
                                <span className="rounded-[var(--radius-sm)] border border-[var(--color-border)] bg-[var(--color-surface-raised)] px-2 py-0.5 text-[11px] text-[var(--color-text-muted)]">
                                  Advisory Only
                                </span>
                              )}
                            </div>
                            <p className="text-xs text-[var(--color-text-muted)]">
                              AI suggestions never silently overwrite human marks.
                              Scores with confidence below 0.75 are flagged for
                              human verification.
                            </p>

                            {selectedExaminerQuestion?.aiEvaluation ? (
                              <div className="rounded-[var(--radius-md)] border border-[var(--color-border)] bg-[var(--color-surface-raised)] p-3 text-xs">
                                <p className="font-semibold text-[var(--color-text)] tabular-nums">
                                  Suggested Marks:{' '}
                                  {
                                    selectedExaminerQuestion.aiEvaluation
                                      .suggestedMarks
                                  }{' '}
                                  /{' '}
                                  {
                                    selectedExaminerQuestion.aiEvaluation
                                      .maxMarks
                                  }
                                </p>
                                {selectedExaminerQuestion.aiEvaluation
                                  .uncertaintyNote ? (
                                  <p className="mt-1 text-[var(--color-text-muted)]">
                                    Note:{' '}
                                    {
                                      selectedExaminerQuestion.aiEvaluation
                                        .uncertaintyNote
                                    }
                                  </p>
                                ) : null}
                              </div>
                            ) : (
                              <div className="rounded-[var(--radius-md)] border border-[var(--color-border)] bg-[var(--color-surface-raised)] p-3 text-xs text-[var(--color-text-muted)]">
                                No AI rubric suggestion recorded for this question.
                              </div>
                            )}
                          </div>

                          <Button
                            type="button"
                            variant="secondary"
                            size="sm"
                            onClick={() => setIsAiDrawerOpen(true)}
                          >
                            <Sparkles className="h-4 w-4 shrink-0" aria-hidden="true" />
                            <span>Record AI Suggestion</span>
                          </Button>
                        </section>
                      </div>

                      <div className="space-y-3 rounded-[var(--radius-lg)] border border-[var(--color-border)] bg-[var(--color-surface)] p-4">
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <div>
                            <h4 className="text-sm font-semibold text-[var(--color-text)]">
                              Auditable Recalculation
                            </h4>
                            <p className="text-xs text-[var(--color-text-muted)]">
                              Recompute aggregate scores with an immutable audit reason while preserving all human overrides.
                            </p>
                          </div>
                          <Button
                            type="button"
                            variant="secondary"
                            size="sm"
                            onClick={() => setIsRecalcDrawerOpen(true)}
                          >
                            <RefreshCw className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                            <span>Run Recalculation</span>
                          </Button>
                        </div>

                        <Collapsible
                          title={`Recalculation Audit History (${selectedExaminerEvaluation.recalculationHistory.length})`}
                          description="Immutable trail of evaluation score recalculations."
                        >
                          {selectedExaminerEvaluation.recalculationHistory
                            .length > 0 ? (
                            <ul className="space-y-1.5 text-xs text-[var(--color-text-muted)]">
                              {selectedExaminerEvaluation.recalculationHistory.map(
                                (rec) => (
                                  <li
                                    key={rec.revisionNumber}
                                    className="rounded-[var(--radius-sm)] border border-[var(--color-border)] bg-[var(--color-surface-raised)] px-3 py-2"
                                  >
                                    <strong className="text-[var(--color-text)]">
                                      Rev #{rec.revisionNumber}
                                    </strong>{' '}
                                    ({rec.triggeredByUserId}):{' '}
                                    {rec.previousTotalScore} →{' '}
                                    <strong className="text-[var(--color-text)]">
                                      {rec.newTotalScore}
                                    </strong>{' '}
                                    — {rec.reason}
                                  </li>
                                ),
                              )}
                            </ul>
                          ) : (
                            <p className="text-xs text-[var(--color-text-muted)]">
                              No score recalculations have been recorded for this evaluation.
                            </p>
                          )}
                        </Collapsible>
                      </div>
                    </div>
                  ) : null}
                </div>
              )}
            </div>
          )}
        </div>
      ),
    },
    {
      id: 'rankings',
      label: `Official Rankings (${initialRankableTests.length})`,
      content: (
        <div className="space-y-6">
          {rankingError ? (
            <div
              role="alert"
              className="flex flex-wrap items-center justify-between gap-3 rounded-[var(--radius-md)] border border-[var(--color-danger)] bg-[var(--color-danger-subtle)] px-4 py-3 text-sm text-[var(--color-danger-ink)]"
            >
              <div className="flex items-start gap-2">
                <AlertTriangle
                  className="mt-0.5 h-4 w-4 shrink-0"
                  aria-hidden="true"
                />
                <span>{rankingError}</span>
              </div>
              <div className="flex items-center gap-2">
                <Button
                  size="sm"
                  variant="secondary"
                  onClick={() => void handleLoadRankings()}
                >
                  Retry
                </Button>
                <Button
                  size="sm"
                  variant="ghost"
                  onClick={() => setRankingError(null)}
                >
                  Dismiss
                </Button>
              </div>
            </div>
          ) : null}

          {initialRankableTests.length === 0 ? (
            <StateSurface
              variant="empty"
              title="No accessible published tests for rankings"
              description="Join or publish a test and complete an official examination attempt to inspect rankings."
              actionLabel="Browse Exams & Practice"
              actionHref="/app/exams"
            />
          ) : (
            <div className="space-y-5">
              <div className="rounded-[var(--radius-lg)] border border-[var(--color-border)] bg-[var(--color-surface)] p-4">
                <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4 lg:items-end">
                  <Select
                    label="Published Test"
                    value={selectedRankingTestId}
                    onChange={(e) => {
                      setSelectedRankingTestId(e.target.value);
                      setRankingSectionId('');
                    }}
                    options={initialRankableTests.map((t) => ({
                      value: t.testId,
                      label: `${t.title} (${formatRankingVisibilityLabel(t.rankingVisibility)})`,
                    }))}
                  />
                  <Select
                    label="Ranking Scope"
                    value={rankingScope}
                    onChange={(e) =>
                      setRankingScope(e.target.value as ClientRankingScope)
                    }
                    options={[
                      { value: 'overall', label: 'Overall Test Ranking' },
                      { value: 'sectional', label: 'Sectional Ranking' },
                      {
                        value: 'institution_batch',
                        label: 'Institution Batch Ranking',
                      },
                    ]}
                  />
                  {rankingScope === 'sectional' && selectedRankingTest ? (
                    <Select
                      label="Section"
                      value={rankingSectionId}
                      onChange={(e) => setRankingSectionId(e.target.value)}
                      placeholder="Choose section..."
                      options={selectedRankingTest.sections.map((sec) => ({
                        value: sec.id,
                        label: sec.title,
                      }))}
                    />
                  ) : (
                    <Input
                      label="Minimum Participant Threshold"
                      type="number"
                      min="1"
                      max="10000"
                      value={rankingThresholdInput}
                      onChange={(e) => setRankingThresholdInput(e.target.value)}
                    />
                  )}
                  <Button
                    variant="primary"
                    isLoading={isLoadingRankings}
                    onClick={() => void handleLoadRankings()}
                  >
                    <Trophy className="h-4 w-4" aria-hidden="true" />
                    <span>Load Official Rankings</span>
                  </Button>
                </div>
                <p className="mt-3 text-xs text-[var(--color-text-muted)]">
                  <strong>First Eligible Examination Attempt Only:</strong>{' '}
                  Official rankings include only each learner&apos;s first
                  eligible released examination attempt. Repeat exam runs and
                  practice/revision attempts never replace an official rank.
                </p>
              </div>

              {selectedRankingTest?.rankingVisibility === 'disabled' &&
              !rankingBoard ? (
                <StateSurface
                  variant="empty"
                  badgeLabel="Rankings disabled"
                  title="Official rankings are disabled for this test"
                  description="The test author has disabled leaderboard visibility for this assessment. You can still inspect your personal scorecard under My Scorecards & Analytics."
                  actionLabel="Back to Exams & Practice"
                  actionHref="/app/exams"
                />
              ) : null}

              {rankingBoard ? (
                <div className="rounded-[var(--radius-lg)] border border-[var(--color-border)] bg-[var(--color-surface)] p-5">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div>
                      <h3 className="text-base font-semibold text-[var(--color-text)]">
                        Official Ranking Board — {rankingBoard.testId}
                      </h3>
                      <p className="mt-0.5 text-xs text-[var(--color-text-muted)]">
                        Tie-Breaker:{' '}
                        {formatTieBreakerLabel(rankingBoard.tieBreakerRule)}
                      </p>
                    </div>
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="rounded-[var(--radius-sm)] border border-[var(--color-border)] bg-[var(--color-surface-raised)] px-2.5 py-1 text-xs font-semibold text-[var(--color-text)]">
                        {formatRankingVisibilityLabel(rankingBoard.visibility)}
                      </span>
                      <span className="rounded-[var(--radius-sm)] border border-[var(--color-border)] bg-[var(--color-surface-raised)] px-2.5 py-1 text-xs font-semibold text-[var(--color-text)] tabular-nums">
                        Participants: {rankingBoard.participantCount} (Min{' '}
                        {rankingBoard.minimumParticipantThreshold})
                      </span>
                    </div>
                  </div>

                  {!rankingBoard.thresholdMet ? (
                    <div className="mt-4">
                      <StateSurface
                        variant="empty"
                        badgeLabel="Threshold not met"
                        title="Participant threshold not yet met"
                        description={`This ranking board requires at least ${rankingBoard.minimumParticipantThreshold} eligible released candidates (currently ${rankingBoard.participantCount}).`}
                      />
                    </div>
                  ) : rankingBoard.entries.length === 0 ? (
                    <div className="mt-4">
                      <StateSurface
                        variant="empty"
                        title="No eligible ranking entries yet"
                        description="Released first-eligible examination attempts will appear here automatically."
                      />
                    </div>
                  ) : (
                    <>
                      {/* Mobile Stacked Leaderboard Cards (< sm) */}
                      <ul className="mt-4 space-y-2.5 sm:hidden">
                        {rankingBoard.entries.map((entry) => (
                          <li
                            key={`mobile-${entry.rank}-${entry.attemptId}`}
                            className={`rounded-[var(--radius-md)] border p-3.5 text-xs ${
                              entry.isCurrentUser
                                ? 'border-[var(--color-brand-primary)] bg-[var(--color-brand-primary-subtle)]'
                                : 'border-[var(--color-border)] bg-[var(--color-surface-raised)]'
                            }`}
                          >
                            <div className="flex items-center justify-between gap-2">
                              <span className="font-mono text-sm font-bold text-[var(--color-text)] tabular-nums">
                                #{entry.rank} · {entry.displayLabel}
                              </span>
                              {entry.isCurrentUser ? (
                                <span className="rounded-[var(--radius-sm)] border border-[var(--color-border)] bg-[var(--color-surface)] px-2 py-0.5 font-semibold text-[var(--color-brand-primary-ink)]">
                                  You
                                </span>
                              ) : null}
                            </div>
                            <div className="mt-2 flex flex-wrap items-center gap-3 text-[var(--color-text-muted)] tabular-nums">
                              <span>
                                Marks: <strong className="text-[var(--color-text)]">{entry.obtainedMarks} / {entry.maxMarks}</strong>
                              </span>
                              <span>Accuracy: {entry.accuracyPercent}%</span>
                              <span>
                                Time: {formatDurationSeconds(entry.timeSpentSeconds)}
                              </span>
                            </div>
                          </li>
                        ))}
                      </ul>

                      {/* Desktop/Tablet Structured Table (sm+) */}
                      <div className="mt-4 hidden overflow-x-auto sm:block">
                        <table className="w-full min-w-[32rem] border-collapse text-left text-sm">
                          <thead>
                            <tr className="border-b border-[var(--color-border)] text-xs font-semibold text-[var(--color-text-muted)]">
                              <th className="py-2.5 pr-3">Rank</th>
                              <th className="py-2.5 pr-3">Candidate</th>
                              <th className="py-2.5 pr-3">Marks</th>
                              <th className="py-2.5 pr-3">Accuracy</th>
                              <th className="py-2.5">Time</th>
                            </tr>
                          </thead>
                          <tbody>
                            {rankingBoard.entries.map((entry) => (
                              <tr
                                key={`${entry.rank}-${entry.attemptId}`}
                                className={`border-b border-[var(--color-divider)] ${
                                  entry.isCurrentUser
                                    ? 'bg-[var(--color-brand-primary-subtle)] font-semibold'
                                    : ''
                                }`}
                              >
                                <td className="py-2.5 pr-3 font-mono tabular-nums">
                                  #{entry.rank}
                                </td>
                                <td className="py-2.5 pr-3">
                                  <span>{entry.displayLabel}</span>
                                  {entry.isCurrentUser ? (
                                    <span className="ml-2 rounded-[var(--radius-sm)] border border-[var(--color-border)] bg-[var(--color-surface)] px-1.5 py-0.5 text-xs font-semibold text-[var(--color-brand-primary-ink)]">
                                      You
                                    </span>
                                  ) : null}
                                </td>
                                <td className="py-2.5 pr-3 tabular-nums">
                                  {entry.obtainedMarks} / {entry.maxMarks}
                                </td>
                                <td className="py-2.5 pr-3 tabular-nums">
                                  {entry.accuracyPercent}%
                                </td>
                                <td className="py-2.5 tabular-nums">
                                  {formatDurationSeconds(entry.timeSpentSeconds)}
                                </td>
                              </tr>
                            ))}
                          </tbody>
                        </table>
                      </div>
                    </>
                  )}
                </div>
              ) : null}
            </div>
          )}
        </div>
      ),
    },
  ];

  return (
    <div className="mx-auto max-w-6xl space-y-6 px-4 py-6 sm:px-6 sm:py-8">
      <WorkspacePageHeader
        groupLabel="Assessments & Mastery"
        title="Results, Evaluation & Official Rankings"
        subtitle="Inspect released scorecards and section/topic mastery bars, manage examiner human & AI rubric reviews, and view first-eligible official rankings."
        infoPopover={{
          label: 'Human marks stay final · 1st attempt ranks',
          title: 'How grading & rankings work',
          children:
            'AI grading suggestions never overwrite teacher marks. Only your first eligible Exam Mode attempt counts toward official rankings, while later attempts stay available for personal practice.',
        }}
        badges={
          <span className="rounded-[var(--radius-sm)] border border-[var(--color-border)] bg-[var(--color-surface-raised)] px-2.5 py-0.5 font-mono text-xs text-[var(--color-text-muted)]">
            Account: {userId}
          </span>
        }
        actions={
          <Link
            href="/app/exams"
            className="inline-flex min-h-11 items-center rounded-[var(--radius-md)] border border-[var(--color-border)] bg-[var(--color-surface)] px-3.5 py-2 text-xs font-semibold text-[var(--color-text)] transition-colors hover:bg-[var(--color-surface-raised)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--color-focus)]"
          >
            Exams &amp; Practice
          </Link>
        }
        secondaryActions={[
          {
            id: 'refresh-scorecards',
            label: 'Refresh Scorecards',
            onSelect: () => void handleRefreshScorecards(),
          },
          {
            id: 'open-exams',
            label: 'Exams & Practice',
            href: '/app/exams',
          },
          {
            id: 'open-progress',
            label: 'Learning Progress',
            href: '/app/progress',
          },
        ]}
      />

      {isOffline ? (
        <div
          role="status"
          className="rounded-[var(--radius-md)] border border-[var(--color-warning)] bg-[var(--color-warning-subtle)] px-4 py-2.5 text-xs font-medium text-[var(--color-warning-ink)]"
        >
          Offline detected: scorecards shown are cached from your last server
          sync. Reconnect to evaluate attempts, submit reviews, or refresh
          rankings.
        </div>
      ) : null}

      {loadError ? (
        <div
          role="alert"
          className="flex flex-wrap items-center justify-between gap-3 rounded-[var(--radius-md)] border border-[var(--color-danger)] bg-[var(--color-danger-subtle)] px-4 py-3 text-sm text-[var(--color-danger-ink)]"
        >
          <span>{loadError}</span>
          <Button
            size="sm"
            variant="secondary"
            onClick={() => void handleRefreshScorecards()}
          >
            Retry
          </Button>
        </div>
      ) : null}

      <Tabs
        items={tabs}
        value={activeTab}
        onValueChange={setActiveTab}
        ariaLabel="Results, Examiner Review, and Official Rankings"
      />

      <ActionDrawerForm
        open={isHumanDrawerOpen}
        onClose={() => setIsHumanDrawerOpen(false)}
        title="Human Examiner Override"
        description="Human marks always take precedence and are never overwritten by AI rubric suggestions."
        submitLabel="Save Human Review"
        isSubmitting={isSubmittingHuman}
        onSubmit={(e) => void handleSubmitHumanReview(e)}
      >
        <Input
          label="Awarded Marks"
          type="number"
          step="0.5"
          value={humanMarksInput}
          onChange={(e) => setHumanMarksInput(e.target.value)}
        />
        <Textarea
          label="Examiner Review Comment"
          rows={3}
          placeholder="Document rubric justification or moderation feedback..."
          value={humanCommentInput}
          onChange={(e) => setHumanCommentInput(e.target.value)}
        />
        <Checkbox
          label="Mark this question review as approved"
          checked={humanApprovedInput}
          onChange={(e) => setHumanApprovedInput(e.target.checked)}
        />
      </ActionDrawerForm>

      <ActionDrawerForm
        open={isAiDrawerOpen}
        onClose={() => setIsAiDrawerOpen(false)}
        title="AI-Assisted Rubric Suggestion"
        description="AI suggestions are stored separately and never silently overwrite human examiner marks."
        submitLabel="Record AI Suggestion"
        isSubmitting={isSubmittingAi}
        onSubmit={(e) => void handleSubmitAiEvaluation(e)}
      >
        <Input
          label="AI Suggested Marks"
          type="number"
          step="0.5"
          value={aiMarksInput}
          onChange={(e) => setAiMarksInput(e.target.value)}
        />
        <Input
          label="Confidence Score (0.0 – 1.0)"
          type="number"
          step="0.05"
          min="0"
          max="1"
          value={aiConfidenceInput}
          onChange={(e) => setAiConfidenceInput(e.target.value)}
        />
        <Input
          label="Matched Rubric Criteria (comma-separated)"
          placeholder="e.g. Energy conservation, Sign convention"
          value={aiRubricMatchesInput}
          onChange={(e) => setAiRubricMatchesInput(e.target.value)}
        />
        <Input
          label="Uncertainty Note (optional)"
          placeholder="Optional note when rubric match is ambiguous"
          value={aiUncertaintyInput}
          onChange={(e) => setAiUncertaintyInput(e.target.value)}
        />
      </ActionDrawerForm>

      <ActionDrawerForm
        open={isRecalcDrawerOpen}
        onClose={() => setIsRecalcDrawerOpen(false)}
        title="Run Auditable Recalculation"
        description="Records an immutable recalculation entry while preserving all approved human overrides."
        submitLabel="Run Recalculation"
        isSubmitting={isRecalculating}
        onSubmit={(e) => void handleRecalculate(e)}
      >
        <Input
          label="Recalculation Audit Reason"
          placeholder="e.g. Re-verified answer key scoring across objective items"
          value={recalcReasonInput}
          onChange={(e) => setRecalcReasonInput(e.target.value)}
        />
      </ActionDrawerForm>
    </div>
  );
}
