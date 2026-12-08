'use client';

import { useEffect, useMemo, useState } from 'react';
import {
  AlertTriangle,
  Bookmark,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Clock,
  Flag,
  HelpCircle,
  LayoutGrid,
  Lock,
  Play,
  RefreshCw,
  Send,
  ShieldCheck,
  Sparkles,
} from 'lucide-react';
import { StateSurface } from '@/components/feedback/StateSurface';
import { WorkspaceIcon } from '@/components/layout/WorkspaceIcons';
import {
  Button,
  Collapsible,
  Input,
  MetricStatTile,
  Select,
  Textarea,
  useToast,
} from '@/components/ui';
import { WorkspacePageHeader } from '@/components/workspace/WorkspaceChrome';
import { cn } from '@/lib/cn';
import {
  CLIENT_ATTEMPT_MODE_LABELS,
  CLIENT_ATTEMPT_STATUS_LABELS,
  CLIENT_SECTION_RUNTIME_STATUS_LABELS,
  type ClientAccessiblePublishedTestSummary,
  type ClientAttemptAnswerValue,
  type ClientAttemptMode,
  type ClientCandidateAttemptView,
  type ClientCandidateSafeQuestionPreview,
  type ClientPracticeQuestionFeedback,
  type ClientTestAttemptRecord,
} from './examDeliveryClientTypes';
import {
  CLIENT_RESULT_RELEASE_POLICY_LABELS,
  CLIENT_TEST_TIMING_MODE_LABELS,
} from './testBuilderClientTypes';

const CSRF_HEADER_NAME = 'x-studybuddy-csrf';
const CSRF_HEADER_VALUE = '1';

export interface ExamWorkspaceViewProps {
  readonly userId: string;
  readonly activeTenantId: string | null;
  readonly initialPublishedTests: readonly ClientAccessiblePublishedTestSummary[];
  readonly initialAttempts: readonly ClientTestAttemptRecord[];
  readonly initialActiveView?: ClientCandidateAttemptView | null;
  readonly initialPersistenceAvailable?: boolean;
  readonly initialError?: string | null;
  readonly initialRunnerError?: string | null;
  readonly initialModeFilter?: string;
  readonly initialStatusFilter?: string;
  readonly initialTestSearchQuery?: string;
  readonly initialDraftAnswersByQuestionId?: Readonly<
    Record<string, ClientAttemptAnswerValue>
  >;
}

interface ApiErrorPayload {
  readonly error?: {
    readonly code?: string;
    readonly message?: string;
  };
}

function formatSecondsToClock(seconds: number | null): string {
  if (seconds === null || !Number.isFinite(seconds)) {
    return '--:--';
  }
  const clamped = Math.max(0, Math.floor(seconds));
  const hrs = Math.floor(clamped / 3600);
  const mins = Math.floor((clamped % 3600) / 60);
  const secs = clamped % 60;
  if (hrs > 0) {
    return `${hrs}h ${String(mins).padStart(2, '0')}m ${String(secs).padStart(2, '0')}s`;
  }
  return `${String(mins).padStart(2, '0')}m ${String(secs).padStart(2, '0')}s`;
}

function hasAnswerContent(value: ClientAttemptAnswerValue | undefined): boolean {
  if (!value) {
    return false;
  }
  if (value.selectedOptionIds && value.selectedOptionIds.length > 0) {
    return true;
  }
  if (typeof value.textAnswer === 'string' && value.textAnswer.trim().length > 0) {
    return true;
  }
  if (typeof value.numericAnswer === 'number' && Number.isFinite(value.numericAnswer)) {
    return true;
  }
  if (value.orderedIds && value.orderedIds.length > 0) {
    return true;
  }
  if (value.matchedPairs && value.matchedPairs.length > 0) {
    return true;
  }
  return false;
}

export function ExamWorkspaceView({
  userId,
  activeTenantId,
  initialPublishedTests,
  initialAttempts,
  initialActiveView = null,
  initialPersistenceAvailable = true,
  initialError = null,
  initialRunnerError = null,
  initialModeFilter = 'all',
  initialStatusFilter = 'all',
  initialTestSearchQuery = '',
  initialDraftAnswersByQuestionId,
}: ExamWorkspaceViewProps) {
  const { pushToast } = useToast();

  const [publishedTests] =
    useState<readonly ClientAccessiblePublishedTestSummary[]>(
      initialPublishedTests,
    );
  const [attempts, setAttempts] =
    useState<readonly ClientTestAttemptRecord[]>(initialAttempts);
  const [activeView, setActiveView] =
    useState<ClientCandidateAttemptView | null>(initialActiveView);

  const [selectedModeBySnapshotId, setSelectedModeBySnapshotId] = useState<
    Record<string, ClientAttemptMode>
  >({});
  const [testSearchQuery, setTestSearchQuery] = useState<string>(
    initialTestSearchQuery,
  );
  const [modeFilter, setModeFilter] = useState<string>(initialModeFilter);
  const [statusFilter, setStatusFilter] = useState<string>(initialStatusFilter);

  const [activeQuestionSnapshotId, setActiveQuestionSnapshotId] = useState<
    string | null
  >(() => {
    const firstSec = initialActiveView?.candidatePreview.sections[0];
    return firstSec?.questions[0]?.snapshotId ?? null;
  });

  // Unsaved client draft answers keyed by questionSnapshotId so transient errors never discard learner work
  const [draftAnswersByQuestionId, setDraftAnswersByQuestionId] = useState<
    Record<string, ClientAttemptAnswerValue>
  >(() => {
    const map: Record<string, ClientAttemptAnswerValue> = {};
    if (initialActiveView) {
      for (const [qId, rec] of Object.entries(
        initialActiveView.answersByQuestionSnapshotId,
      )) {
        map[qId] = rec.value;
      }
    }
    if (initialDraftAnswersByQuestionId) {
      for (const [qId, draftVal] of Object.entries(
        initialDraftAnswersByQuestionId,
      )) {
        map[qId] = draftVal;
      }
    }
    return map;
  });

  const [practiceFeedbackByQuestionId, setPracticeFeedbackByQuestionId] =
    useState<Record<string, ClientPracticeQuestionFeedback>>({});

  const [workspaceError, setWorkspaceError] = useState<string | null>(
    initialError,
  );
  const [runnerError, setRunnerError] = useState<string | null>(
    initialRunnerError,
  );
  const [isOffline, setIsOffline] = useState(false);
  const [hadDisconnectSinceLastSave, setHadDisconnectSinceLastSave] =
    useState(false);

  const [isRefreshingAttempts, setIsRefreshingAttempts] = useState(false);
  const [isEnteringLobbyId, setIsEnteringLobbyId] = useState<string | null>(
    null,
  );
  const [isStartingAttempt, setIsStartingAttempt] = useState(false);
  const [isSyncingTimer, setIsSyncingTimer] = useState(false);
  const [isSavingAnswer, setIsSavingAnswer] = useState(false);
  const [isSwitchingSectionId, setIsSwitchingSectionId] = useState<
    string | null
  >(null);
  const [isCheckingFeedback, setIsCheckingFeedback] = useState(false);
  const [isPaletteOpen, setIsPaletteOpen] = useState(false);
  const [showSubmitConfirm, setShowSubmitConfirm] = useState(false);
  const [isSubmittingAttempt, setIsSubmittingAttempt] = useState(false);

  useEffect(() => {
    if (typeof window === 'undefined') {
      return;
    }
    const syncOnlineStatus = () => {
      const offlineNow = !window.navigator.onLine;
      setIsOffline(offlineNow);
      if (offlineNow) {
        setHadDisconnectSinceLastSave(true);
      }
    };
    syncOnlineStatus();
    window.addEventListener('online', syncOnlineStatus);
    window.addEventListener('offline', syncOnlineStatus);
    return () => {
      window.removeEventListener('online', syncOnlineStatus);
      window.removeEventListener('offline', syncOnlineStatus);
    };
  }, []);

  function syncActiveViewState(nextView: ClientCandidateAttemptView) {
    setActiveView(nextView);
    setAttempts((prev) => {
      const exists = prev.some((item) => item.id === nextView.attempt.id);
      if (exists) {
        return prev.map((item) =>
          item.id === nextView.attempt.id ? nextView.attempt : item,
        );
      }
      return [nextView.attempt, ...prev];
    });

    setDraftAnswersByQuestionId((prev) => {
      const merged = { ...prev };
      for (const [qId, record] of Object.entries(
        nextView.answersByQuestionSnapshotId,
      )) {
        if (merged[qId] === undefined) {
          merged[qId] = record.value;
        }
      }
      return merged;
    });

    const targetSectionId =
      nextView.attempt.activeSectionId ??
      nextView.candidatePreview.sections[0]?.id ??
      null;
    const targetSection = nextView.candidatePreview.sections.find(
      (sec) => sec.id === targetSectionId,
    );
    if (targetSection) {
      const hasCurrentInSection = targetSection.questions.some(
        (q) => q.snapshotId === activeQuestionSnapshotId,
      );
      if (!hasCurrentInSection) {
        setActiveQuestionSnapshotId(
          targetSection.questions[0]?.snapshotId ?? null,
        );
      }
    }
  }

  const filteredPublishedTests = useMemo(() => {
    const q = testSearchQuery.trim().toLowerCase();
    if (!q) {
      return publishedTests;
    }
    return publishedTests.filter((summary) => {
      const titleMatch = summary.candidatePreview.title
        .toLowerCase()
        .includes(q);
      const descMatch = summary.candidatePreview.description
        .toLowerCase()
        .includes(q);
      const idMatch = summary.snapshotId.toLowerCase().includes(q);
      return titleMatch || descMatch || idMatch;
    });
  }, [publishedTests, testSearchQuery]);

  const filteredAttempts = useMemo(() => {
    return attempts.filter((attempt) => {
      if (modeFilter !== 'all' && attempt.mode !== modeFilter) {
        return false;
      }
      if (statusFilter !== 'all' && attempt.status !== statusFilter) {
        return false;
      }
      return true;
    });
  }, [attempts, modeFilter, statusFilter]);

  const activeSectionPreview = useMemo(() => {
    if (!activeView) {
      return null;
    }
    const targetSectionId =
      activeView.attempt.activeSectionId ??
      activeView.candidatePreview.sections[0]?.id ??
      null;
    return (
      activeView.candidatePreview.sections.find(
        (sec) => sec.id === targetSectionId,
      ) ??
      activeView.candidatePreview.sections[0] ??
      null
    );
  }, [activeView]);

  const activeQuestionPreview: ClientCandidateSafeQuestionPreview | null =
    useMemo(() => {
      if (!activeSectionPreview) {
        return null;
      }
      return (
        activeSectionPreview.questions.find(
          (q) => q.snapshotId === activeQuestionSnapshotId,
        ) ??
        activeSectionPreview.questions[0] ??
        null
      );
    }, [activeSectionPreview, activeQuestionSnapshotId]);

  const currentQuestionDraft: ClientAttemptAnswerValue = useMemo(() => {
    if (!activeQuestionPreview) {
      return {};
    }
    const localDraft = draftAnswersByQuestionId[activeQuestionPreview.snapshotId];
    if (localDraft !== undefined) {
      return localDraft;
    }
    const saved =
      activeView?.answersByQuestionSnapshotId[activeQuestionPreview.snapshotId];
    return saved?.value ?? {};
  }, [
    activeQuestionPreview,
    draftAnswersByQuestionId,
    activeView?.answersByQuestionSnapshotId,
  ]);

  function updateCurrentQuestionDraft(patch: Partial<ClientAttemptAnswerValue>) {
    if (!activeQuestionPreview) {
      return;
    }
    const qId = activeQuestionPreview.snapshotId;
    setDraftAnswersByQuestionId((prev) => ({
      ...prev,
      [qId]: {
        ...(prev[qId] ??
          activeView?.answersByQuestionSnapshotId[qId]?.value ??
          {}),
        ...patch,
      },
    }));
  }

  async function handleRefreshAttempts() {
    if (isRefreshingAttempts) {
      return;
    }
    setIsRefreshingAttempts(true);
    setWorkspaceError(null);
    try {
      const response = await fetch('/api/workspace/exams/attempts', {
        method: 'GET',
        headers: { Accept: 'application/json' },
        cache: 'no-store',
      });
      const payload = (await response.json().catch(() => ({}))) as {
        attempts?: ClientTestAttemptRecord[];
      } & ApiErrorPayload;

      if (!response.ok || !payload.attempts) {
        throw new Error(
          payload.error?.message ?? 'Unable to refresh test attempts.',
        );
      }
      setAttempts(payload.attempts);
    } catch (error) {
      const message =
        error instanceof Error
          ? error.message
          : 'Unable to refresh test attempts.';
      setWorkspaceError(message);
    } finally {
      setIsRefreshingAttempts(false);
    }
  }

  async function handleLoadAttemptView(attemptId: string) {
    if (isSyncingTimer) {
      return;
    }
    setIsSyncingTimer(true);
    setRunnerError(null);
    try {
      const response = await fetch(
        `/api/workspace/exams/attempts?attemptId=${encodeURIComponent(attemptId)}`,
        {
          method: 'GET',
          headers: { Accept: 'application/json' },
          cache: 'no-store',
        },
      );
      const payload = (await response.json().catch(() => ({}))) as {
        view?: ClientCandidateAttemptView;
      } & ApiErrorPayload;

      if (!response.ok || !payload.view) {
        throw new Error(
          payload.error?.message ??
            'Unable to synchronize attempt with server clock.',
        );
      }
      syncActiveViewState(payload.view);
    } catch (error) {
      const message =
        error instanceof Error
          ? error.message
          : 'Unable to load candidate attempt view.';
      setRunnerError(message);
    } finally {
      setIsSyncingTimer(false);
    }
  }

  async function handleEnterWaitingLobby(snapshotId: string) {
    if (isEnteringLobbyId) {
      return;
    }
    const mode = selectedModeBySnapshotId[snapshotId] ?? 'examination';
    setIsEnteringLobbyId(snapshotId);
    setWorkspaceError(null);
    setRunnerError(null);
    try {
      const response = await fetch('/api/workspace/exams/attempts', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          [CSRF_HEADER_NAME]: CSRF_HEADER_VALUE,
        },
        body: JSON.stringify({
          action: 'enter_lobby',
          snapshotId,
          mode,
        }),
      });
      const payload = (await response.json().catch(() => ({}))) as {
        attempt?: ClientTestAttemptRecord;
        view?: ClientCandidateAttemptView;
      } & ApiErrorPayload;

      if (!response.ok || !payload.view) {
        throw new Error(
          payload.error?.message ?? 'Could not enter the waiting lobby.',
        );
      }

      syncActiveViewState(payload.view);
      setShowSubmitConfirm(false);
      pushToast({
        variant: 'success',
        title: 'Entered waiting lobby',
        description: `Bound to immutable published snapshot v${payload.view.attempt.snapshotVersionNumber} in ${CLIENT_ATTEMPT_MODE_LABELS[payload.view.attempt.mode]}.`,
      });
    } catch (error) {
      const message =
        error instanceof Error
          ? error.message
          : 'Could not enter waiting lobby.';
      setWorkspaceError(message);
      pushToast({
        variant: 'danger',
        title: 'Lobby entry blocked',
        description: message,
      });
    } finally {
      setIsEnteringLobbyId(null);
    }
  }

  async function handleStartAttempt() {
    if (!activeView || isStartingAttempt) {
      return;
    }
    setIsStartingAttempt(true);
    setRunnerError(null);
    try {
      const response = await fetch('/api/workspace/exams/attempts', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          [CSRF_HEADER_NAME]: CSRF_HEADER_VALUE,
        },
        body: JSON.stringify({
          action: 'start',
          attemptId: activeView.attempt.id,
        }),
      });
      const payload = (await response.json().catch(() => ({}))) as {
        view?: ClientCandidateAttemptView;
      } & ApiErrorPayload;

      if (!response.ok || !payload.view) {
        throw new Error(
          payload.error?.message ??
            'Could not start attempt from waiting lobby.',
        );
      }
      syncActiveViewState(payload.view);
      pushToast({
        variant: 'success',
        title: 'Attempt started',
        description: 'Your official exam timer is now running.',
      });
    } catch (error) {
      const message =
        error instanceof Error ? error.message : 'Unable to start attempt.';
      setRunnerError(message);
    } finally {
      setIsStartingAttempt(false);
    }
  }

  async function handleSaveAnswer() {
    if (
      !activeView ||
      !activeSectionPreview ||
      !activeQuestionPreview ||
      isSavingAnswer
    ) {
      return;
    }
    setIsSavingAnswer(true);
    setRunnerError(null);
    try {
      const response = await fetch('/api/workspace/exams/attempts', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          [CSRF_HEADER_NAME]: CSRF_HEADER_VALUE,
        },
        body: JSON.stringify({
          action: 'save_answer',
          attemptId: activeView.attempt.id,
          sectionId: activeSectionPreview.id,
          questionSnapshotId: activeQuestionPreview.snapshotId,
          value: currentQuestionDraft,
          clientDisconnectedSinceLastSave: hadDisconnectSinceLastSave,
        }),
      });
      const payload = (await response.json().catch(() => ({}))) as {
        view?: ClientCandidateAttemptView;
      } & ApiErrorPayload;

      if (!response.ok || !payload.view) {
        throw new Error(
          payload.error?.message ??
            'Unable to save answer. Your local draft is preserved.',
        );
      }
      setHadDisconnectSinceLastSave(false);
      syncActiveViewState(payload.view);
      pushToast({
        variant: 'success',
        title: 'Answer saved',
        description: `Saved to server revision #${payload.view.answersByQuestionSnapshotId[activeQuestionPreview.snapshotId]?.saveRevision ?? 1}.`,
      });
    } catch (error) {
      const message =
        error instanceof Error
          ? error.message
          : 'Unable to save answer. Your local draft is preserved.';
      setRunnerError(message);
    } finally {
      setIsSavingAnswer(false);
    }
  }

  async function handleSwitchSection(targetSectionId: string) {
    if (!activeView || isSwitchingSectionId) {
      return;
    }
    setIsSwitchingSectionId(targetSectionId);
    setRunnerError(null);
    try {
      const response = await fetch('/api/workspace/exams/attempts', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          [CSRF_HEADER_NAME]: CSRF_HEADER_VALUE,
        },
        body: JSON.stringify({
          action: 'switch_section',
          attemptId: activeView.attempt.id,
          targetSectionId,
        }),
      });
      const payload = (await response.json().catch(() => ({}))) as {
        view?: ClientCandidateAttemptView;
      } & ApiErrorPayload;

      if (!response.ok || !payload.view) {
        throw new Error(
          payload.error?.message ?? 'Could not switch to target section.',
        );
      }
      syncActiveViewState(payload.view);
    } catch (error) {
      const message =
        error instanceof Error ? error.message : 'Section switch denied.';
      setRunnerError(message);
    } finally {
      setIsSwitchingSectionId(null);
    }
  }

  async function handleCheckPracticeFeedback() {
    if (
      !activeView ||
      !activeQuestionPreview ||
      activeView.attempt.mode === 'examination' ||
      isCheckingFeedback
    ) {
      return;
    }
    setIsCheckingFeedback(true);
    setRunnerError(null);
    try {
      const response = await fetch('/api/workspace/exams/attempts', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          [CSRF_HEADER_NAME]: CSRF_HEADER_VALUE,
        },
        body: JSON.stringify({
          action: 'practice_feedback',
          attemptId: activeView.attempt.id,
          questionSnapshotId: activeQuestionPreview.snapshotId,
        }),
      });
      const payload = (await response.json().catch(() => ({}))) as {
        feedback?: ClientPracticeQuestionFeedback;
      } & ApiErrorPayload;

      if (!response.ok || !payload.feedback) {
        throw new Error(
          payload.error?.message ??
            'Could not load practice feedback for this question.',
        );
      }
      const feedback = payload.feedback;
      setPracticeFeedbackByQuestionId((prev) => ({
        ...prev,
        [feedback.questionSnapshotId]: feedback,
      }));
    } catch (error) {
      const message =
        error instanceof Error
          ? error.message
          : 'Could not load practice feedback.';
      setRunnerError(message);
    } finally {
      setIsCheckingFeedback(false);
    }
  }

  async function handleConfirmSubmitAttempt() {
    if (!activeView || isSubmittingAttempt) {
      return;
    }
    setIsSubmittingAttempt(true);
    setRunnerError(null);
    try {
      const idempotencyKey = `submit-${activeView.attempt.id}-v${activeView.attempt.snapshotVersionNumber}`;
      const response = await fetch('/api/workspace/exams/attempts', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          [CSRF_HEADER_NAME]: CSRF_HEADER_VALUE,
        },
        body: JSON.stringify({
          action: 'submit',
          attemptId: activeView.attempt.id,
          idempotencyKey,
        }),
      });
      const payload = (await response.json().catch(() => ({}))) as {
        view?: ClientCandidateAttemptView;
        alreadySubmitted?: boolean;
      } & ApiErrorPayload;

      if (!response.ok || !payload.view) {
        throw new Error(
          payload.error?.message ?? 'Could not submit test attempt.',
        );
      }
      syncActiveViewState(payload.view);
      setShowSubmitConfirm(false);
      pushToast({
        variant: 'success',
        title: payload.alreadySubmitted
          ? 'Attempt already submitted (idempotent)'
          : 'Attempt submitted',
        description:
          'Your responses are locked against the immutable published snapshot.',
      });
    } catch (error) {
      const message =
        error instanceof Error ? error.message : 'Unable to submit attempt.';
      setRunnerError(message);
    } finally {
      setIsSubmittingAttempt(false);
    }
  }

  if (!initialPersistenceAvailable) {
    return (
      <div className="mx-auto w-full max-w-6xl space-y-6 px-4 py-8 sm:px-6">
        <StateSurface
          variant="error"
          badgeLabel="503 · Persistence not configured"
          title="Examination Delivery persistence is unavailable"
          description="Configure Firebase Admin credentials and Firestore to persist waiting lobby states, protected exam timers, and candidate attempts under testAttempts/{attemptId}."
          actionLabel="Open Test Builder"
          actionHref="/app/tests"
          secondaryActionLabel="Back to Learner Overview"
          secondaryActionHref="/app"
        />
      </div>
    );
  }

  const answeredCount = activeView
    ? Object.values(activeView.answersByQuestionSnapshotId).filter((rec) =>
        hasAnswerContent(rec.value),
      ).length
    : 0;

  const mandatoryUnansweredCount = activeView
    ? activeView.candidatePreview.sections
        .flatMap((sec) => sec.questions)
        .filter(
          (q) =>
            q.mandatory &&
            !hasAnswerContent(
              activeView.answersByQuestionSnapshotId[q.snapshotId]?.value,
            ),
        ).length
    : 0;

  const inProgressAttemptsCount = attempts.filter(
    (att) => att.status === 'in_progress' || att.status === 'waiting_lobby',
  ).length;
  const submittedAttemptsCount = attempts.filter(
    (att) =>
      att.status === 'submitted' || att.status === 'auto_submitted_expired',
  ).length;

  const hasDirectoryFilters =
    testSearchQuery.trim().length > 0 ||
    modeFilter !== 'all' ||
    statusFilter !== 'all';

  const activeSectionQuestions = activeSectionPreview?.questions ?? [];
  const activeQuestionIndex = activeQuestionPreview
    ? activeSectionQuestions.findIndex(
        (q) => q.snapshotId === activeQuestionPreview.snapshotId,
      )
    : -1;
  const prevQuestionSnapshotId =
    activeQuestionIndex > 0
      ? activeSectionQuestions[activeQuestionIndex - 1]?.snapshotId ?? null
      : null;
  const nextQuestionSnapshotId =
    activeQuestionIndex >= 0 &&
    activeQuestionIndex < activeSectionQuestions.length - 1
      ? activeSectionQuestions[activeQuestionIndex + 1]?.snapshotId ?? null
      : null;

  const activeSectionConfig = activeSectionPreview;
  const activeQuestionSavedRecord =
    activeView && activeQuestionPreview
      ? activeView.answersByQuestionSnapshotId[activeQuestionPreview.snapshotId]
      : undefined;
  const hasUnsavedCurrentDraft = Boolean(
    activeQuestionPreview &&
      hasAnswerContent(currentQuestionDraft) &&
      JSON.stringify(currentQuestionDraft) !==
        JSON.stringify(activeQuestionSavedRecord?.value ?? {}),
  );

  return (
    <div className="mx-auto w-full max-w-6xl space-y-6 px-4 py-6 sm:px-6 sm:py-8">
      <WorkspacePageHeader
        groupLabel="Assessments & Mastery"
        title="Examinations, Timed Lobby & Practice Runner"
        subtitle="Start timed exams, practice tests, or untimed revision. Exam questions stay locked once you begin, and only your first eligible exam attempt counts toward official rankings."
        infoPopover={{
          label: 'Fair, locked-in exam rules',
          title: 'How exams & practice modes work',
          children:
            'Questions and grading rules stay fixed once an exam starts. Official Exam mode keeps answer keys hidden until results are released, while Practice and Revision offer guided feedback without affecting your first-attempt ranking.',
        }}
        badges={
          <>
            <span className="inline-flex items-center gap-1 rounded-[var(--radius-sm)] border border-[var(--color-border)] bg-[var(--color-surface-raised)] px-2.5 py-0.5 font-mono text-xs text-[var(--color-text-muted)]">
              Account: {userId}
              {activeTenantId ? ` · Tenant: ${activeTenantId}` : ' · Personal'}
            </span>
          </>
        }
        actions={
          <Button
            size="sm"
            variant="secondary"
            isLoading={isRefreshingAttempts}
            loadingLabel="Refreshing..."
            onClick={() => void handleRefreshAttempts()}
          >
            <RefreshCw className="h-4 w-4 shrink-0" aria-hidden="true" />
            <span>Refresh Attempts</span>
          </Button>
        }
        secondaryActions={[
          {
            id: 'refresh-attempts',
            label: 'Refresh Attempts',
            onSelect: () => void handleRefreshAttempts(),
          },
          {
            id: 'view-results',
            label: 'Results & Rankings',
            href: '/app/results',
          },
          {
            id: 'open-test-builder',
            label: 'Test Builder',
            href: '/app/tests',
          },
        ]}
      />

      {/* Crisp KPI Strip */}
      <section
        aria-label="Examination and practice summary"
        className="grid grid-cols-1 gap-4 sm:grid-cols-3"
      >
        <MetricStatTile
          label="Available Tests"
          value={publishedTests.length}
          caption="Immutable published snapshots ready for lobby entry"
          icon={<WorkspaceIcon id="timer" />}
          tone="primary"
        />
        <MetricStatTile
          label="In-Progress Attempts"
          value={inProgressAttemptsCount}
          caption="Active timed exams or waiting lobby sessions"
          icon={<WorkspaceIcon id="history" />}
          tone="warning"
        />
        <MetricStatTile
          label="Submitted Attempts"
          value={submittedAttemptsCount}
          caption="Finalized attempts locked against snapshot versions"
          icon={<WorkspaceIcon id="award" />}
          tone="success"
        />
      </section>

      {isOffline ? (
        <StateSurface
          compact
          variant="offline"
          badgeLabel="Offline"
          title="Network connection lost — local answer draft preserved"
          description="Keep editing your current response locally. Server deadlines remain authoritative and will not silently extend while disconnected. Reconnect to save your answer."
          actionLabel="Retry server sync"
          onAction={() =>
            activeView
              ? void handleLoadAttemptView(activeView.attempt.id)
              : void handleRefreshAttempts()
          }
        />
      ) : null}

      {workspaceError ? (
        <div
          role="alert"
          className="flex flex-wrap items-center justify-between gap-3 rounded-[var(--radius-lg)] border border-[var(--color-danger)] bg-[var(--color-danger-subtle)] p-4 text-sm text-[var(--color-danger-ink)]"
        >
          <div className="flex items-start gap-2.5">
            <AlertTriangle
              className="mt-0.5 h-4 w-4 shrink-0"
              aria-hidden="true"
            />
            <span>{workspaceError}</span>
          </div>
          <div className="flex items-center gap-2">
            <Button
              size="sm"
              variant="secondary"
              onClick={() => void handleRefreshAttempts()}
            >
              Retry refresh
            </Button>
            <Button
              size="sm"
              variant="ghost"
              onClick={() => setWorkspaceError(null)}
            >
              Dismiss
            </Button>
          </div>
        </div>
      ) : null}

      {activeView ? (
        <section
          aria-labelledby="active-attempt-runner-heading"
          className="space-y-5 rounded-[var(--radius-lg)] border border-[var(--color-border)] bg-[var(--color-surface)] p-4 shadow-[var(--shadow-sm)] sm:p-6"
        >
          {runnerError ? (
            <div
              role="alert"
              className="flex flex-wrap items-center justify-between gap-3 rounded-[var(--radius-md)] border border-[var(--color-danger)] bg-[var(--color-danger-subtle)] p-3.5 text-xs text-[var(--color-danger-ink)]"
            >
              <div className="flex items-start gap-2">
                <AlertTriangle
                  className="mt-0.5 h-4 w-4 shrink-0"
                  aria-hidden="true"
                />
                <span>
                  {runnerError} (Your unsaved answer input and current question
                  selection remain intact below. Server time is authoritative
                  and disconnects do not silently extend deadlines.)
                </span>
              </div>
              <div className="flex flex-wrap items-center gap-2">
                {activeView.attempt.status === 'in_progress' ? (
                  <Button
                    size="sm"
                    variant="secondary"
                    onClick={() => void handleSaveAnswer()}
                  >
                    Retry save
                  </Button>
                ) : null}
                <Button
                  size="sm"
                  variant="secondary"
                  onClick={() =>
                    void handleLoadAttemptView(activeView.attempt.id)
                  }
                >
                  Refresh Server Clock
                </Button>
                <Button
                  size="sm"
                  variant="ghost"
                  onClick={() => setRunnerError(null)}
                >
                  Dismiss
                </Button>
              </div>
            </div>
          ) : null}

          <div className="flex flex-wrap items-start justify-between gap-4 border-b border-[var(--color-divider)] pb-4">
            <div className="min-w-0 space-y-1.5">
              <div className="flex flex-wrap items-center gap-2">
                <span className="inline-flex items-center rounded-[var(--radius-sm)] border border-[var(--color-border)] bg-[var(--color-brand-primary-subtle)] px-2.5 py-0.5 text-xs font-semibold text-[var(--color-brand-primary-ink)]">
                  {CLIENT_ATTEMPT_MODE_LABELS[activeView.attempt.mode]}
                </span>
                <span className="inline-flex items-center rounded-[var(--radius-sm)] border border-[var(--color-border)] bg-[var(--color-surface-raised)] px-2.5 py-0.5 text-xs font-semibold text-[var(--color-text)]">
                  Status: {CLIENT_ATTEMPT_STATUS_LABELS[activeView.attempt.status]}
                </span>
                <span className="inline-flex items-center rounded-[var(--radius-sm)] border border-[var(--color-border)] bg-[var(--color-surface-raised)] px-2.5 py-0.5 font-mono text-xs text-[var(--color-text-muted)]">
                  Snapshot v{activeView.attempt.snapshotVersionNumber} · Attempt #
                  {activeView.attempt.attemptNumber}
                </span>
                {activeView.attempt.isFirstEligibleRankingAttempt ? (
                  <span className="inline-flex items-center gap-1 rounded-[var(--radius-sm)] border border-[var(--color-success)] bg-[var(--color-success-subtle)] px-2.5 py-0.5 text-xs font-semibold text-[var(--color-success-ink)]">
                    <ShieldCheck className="h-3.5 w-3.5" aria-hidden="true" />
                    <span>Official Ranking Eligible (1st Attempt)</span>
                  </span>
                ) : (
                  <span className="inline-flex items-center rounded-[var(--radius-sm)] border border-[var(--color-border)] bg-[var(--color-surface-raised)] px-2.5 py-0.5 text-xs font-medium text-[var(--color-text-muted)]">
                    Personal Practice / Non-Ranking Attempt
                  </span>
                )}
              </div>

              <h2
                id="active-attempt-runner-heading"
                className="text-xl font-semibold text-[var(--color-text)]"
              >
                {activeView.candidatePreview.title}
              </h2>
              <p className="text-xs text-[var(--color-text-muted)]">
                {CLIENT_TEST_TIMING_MODE_LABELS[activeView.candidatePreview.timingMode]}{' '}
                · {activeView.candidatePreview.totalQuestions} questions ·{' '}
                {activeView.candidatePreview.totalMarks} marks · Release policy:{' '}
                {
                  CLIENT_RESULT_RELEASE_POLICY_LABELS[
                    activeView.candidatePreview.resultReleasePolicy
                  ]
                }
              </p>
            </div>
          </div>

          {/* Compact Sticky Exam Status Bar */}
          <div
            role="region"
            aria-label="Official exam timer status"
            className="sticky top-[var(--header-height)] z-[var(--z-sticky)] flex flex-wrap items-center justify-between gap-3 rounded-[var(--radius-md)] border border-[var(--color-border)] bg-[var(--color-surface-raised)] px-3.5 py-3 shadow-[var(--shadow-sm)]"
          >
            <div className="flex flex-wrap items-center gap-3 sm:gap-4">
              <div className="flex items-center gap-2">
                <Clock
                  className="h-4 w-4 shrink-0 text-[var(--color-brand-primary-ink)]"
                  aria-hidden="true"
                />
                <div>
                  <p className="text-[11px] font-medium text-[var(--color-text-muted)]">
                    Overall Remaining (Server Clock)
                  </p>
                  <p className="font-mono text-sm font-bold text-[var(--color-text)] tabular-nums sm:text-base">
                    {activeView.attempt.status === 'waiting_lobby'
                      ? `Lobby Countdown: ${formatSecondsToClock(activeView.timer.lobbyRemainingSeconds)}`
                      : formatSecondsToClock(
                          activeView.timer.overallRemainingSeconds,
                        )}
                  </p>
                </div>
              </div>

              {activeView.timer.activeSectionRemainingSeconds !== null ? (
                <div className="border-l border-[var(--color-divider)] pl-3 sm:pl-4">
                  <p className="text-[11px] font-medium text-[var(--color-text-muted)]">
                    Active Section Timer
                  </p>
                  <p className="font-mono text-sm font-bold text-[var(--color-brand-secondary-ink)] tabular-nums sm:text-base">
                    {formatSecondsToClock(
                      activeView.timer.activeSectionRemainingSeconds,
                    )}
                  </p>
                </div>
              ) : null}

              {activeSectionConfig ? (
                <span className="inline-flex items-center gap-1.5 rounded-[var(--radius-sm)] border border-[var(--color-border)] bg-[var(--color-surface)] px-2.5 py-1 text-xs font-medium text-[var(--color-text)]">
                  {activeSectionConfig.lockOnExit ||
                  !activeSectionConfig.allowRevisit ? (
                    <Lock
                      className="h-3.5 w-3.5 text-[var(--color-warning-ink)]"
                      aria-hidden="true"
                    />
                  ) : null}
                  <span>{activeSectionConfig.title}</span>
                </span>
              ) : null}

              <span
                className={cn(
                  'inline-flex items-center gap-1 rounded-[var(--radius-sm)] border px-2.5 py-1 text-xs font-medium',
                  hasUnsavedCurrentDraft
                    ? 'border-[var(--color-warning)] bg-[var(--color-warning-subtle)] text-[var(--color-warning-ink)]'
                    : 'border-[var(--color-border)] bg-[var(--color-surface)] text-[var(--color-text-muted)]',
                )}
              >
                {hasUnsavedCurrentDraft
                  ? 'Unsaved local draft'
                  : activeQuestionSavedRecord
                    ? `Synced rev #${activeQuestionSavedRecord.saveRevision}`
                    : 'Synced'}
              </span>

              {activeView.timer.inGraceWindow ? (
                <span className="inline-flex items-center gap-1.5 rounded-[var(--radius-sm)] border border-[var(--color-warning)] bg-[var(--color-warning-subtle)] px-2.5 py-1 text-xs font-semibold text-[var(--color-warning-ink)]">
                  <AlertTriangle className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>Grace Window Active — Submit Immediately</span>
                </span>
              ) : null}
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <Button
                size="sm"
                variant="secondary"
                isLoading={isSyncingTimer}
                loadingLabel="Syncing..."
                onClick={() => void handleLoadAttemptView(activeView.attempt.id)}
              >
                <Clock className="h-4 w-4 shrink-0" aria-hidden="true" />
                <span>Sync Server Clock</span>
              </Button>
              {activeView.attempt.status === 'in_progress' ? (
                <Button
                  size="sm"
                  variant="primary"
                  onClick={() => setShowSubmitConfirm(true)}
                >
                  <Send className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                  <span>Submit Exam</span>
                </Button>
              ) : null}
            </div>
          </div>

          <p className="text-xs text-[var(--color-text-muted)]">
            Server clock is authoritative ({activeView.timer.serverNowIso}).
            Client disconnects or page reloads never silently extend deadlines.
          </p>

          {/* WAITING LOBBY STATE */}
          {activeView.attempt.status === 'waiting_lobby' ? (
            <div className="space-y-5 rounded-[var(--radius-lg)] border border-[var(--color-border)] bg-[var(--color-surface-raised)] p-5">
              <div className="space-y-2">
                <span className="inline-flex items-center gap-1.5 rounded-[var(--radius-sm)] border border-[var(--color-border)] bg-[var(--color-surface)] px-2.5 py-1 text-xs font-semibold text-[var(--color-brand-primary-ink)]">
                  <Clock className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>Pre-Test Waiting Lobby</span>
                </span>
                <h3 className="text-lg font-semibold text-[var(--color-text)]">
                  {activeView.candidatePreview.waitingLobbyMessage ||
                    'Review instructions carefully before starting your attempt.'}
                </h3>
                <p className="max-w-3xl text-sm leading-6 text-[var(--color-text-muted)]">
                  {activeView.candidatePreview.instructions ||
                    'Once started, the server records your official deadline and activates Section 1.'}
                </p>
              </div>

              <dl className="grid gap-3 rounded-[var(--radius-md)] border border-[var(--color-border)] bg-[var(--color-surface)] p-4 text-xs sm:grid-cols-2 lg:grid-cols-4">
                <div>
                  <dt className="text-[var(--color-text-muted)]">
                    Lobby Countdown Remaining
                  </dt>
                  <dd className="mt-1 font-mono text-sm font-semibold text-[var(--color-text)] tabular-nums">
                    {formatSecondsToClock(
                      activeView.timer.lobbyRemainingSeconds,
                    )}
                  </dd>
                </div>
                <div>
                  <dt className="text-[var(--color-text-muted)]">
                    Duration &amp; Grace Policy
                  </dt>
                  <dd className="mt-1 font-semibold text-[var(--color-text)]">
                    {activeView.candidatePreview.overallDurationMinutes} min ·{' '}
                    {activeView.candidatePreview.lateEntryPolicy} (
                    {activeView.candidatePreview.graceWindowMinutes}m grace)
                  </dd>
                </div>
                <div>
                  <dt className="text-[var(--color-text-muted)]">
                    Official Attempt Cap
                  </dt>
                  <dd className="mt-1 font-semibold text-[var(--color-text)]">
                    Attempt #{activeView.attempt.attemptNumber} of{' '}
                    {activeView.candidatePreview.maxAttempts} max
                  </dd>
                </div>
                <div>
                  <dt className="text-[var(--color-text-muted)]">
                    Ranking Governance
                  </dt>
                  <dd className="mt-1 font-semibold text-[var(--color-text)]">
                    {activeView.candidatePreview.officialRankingFirstAttemptOnly
                      ? '1st eligible examination attempt only'
                      : 'All eligible attempts'}
                  </dd>
                </div>
              </dl>

              <div className="space-y-2">
                <p className="text-xs font-semibold text-[var(--color-text)]">
                  Section Breakdown
                </p>
                <div className="grid gap-2 sm:grid-cols-2">
                  {activeView.candidatePreview.sections.map((sec) => (
                    <div
                      key={sec.id}
                      className="flex items-center justify-between gap-2 rounded-[var(--radius-md)] border border-[var(--color-border)] bg-[var(--color-surface)] px-3 py-2 text-xs"
                    >
                      <span className="font-medium text-[var(--color-text)]">
                        {sec.order}. {sec.title}
                      </span>
                      <span className="font-mono text-[var(--color-text-muted)] tabular-nums">
                        {sec.questions.length} Qs
                        {sec.timeLimitMinutes ? ` · ${sec.timeLimitMinutes}m` : ''}
                      </span>
                    </div>
                  ))}
                </div>
              </div>

              <div
                role="note"
                className="flex items-start gap-2.5 rounded-[var(--radius-md)] border border-[var(--color-border)] bg-[var(--color-surface)] p-3 text-xs text-[var(--color-text-muted)]"
              >
                <ShieldCheck
                  className="mt-0.5 h-4 w-4 shrink-0 text-[var(--color-brand-primary-ink)]"
                  aria-hidden="true"
                />
                <span>
                  Pre-release protection active: answer keys, scoring rubrics,
                  and post-exam explanations remain withheld until authorized
                  release.
                </span>
              </div>

              <div className="flex flex-wrap items-center gap-3">
                <Button
                  variant="primary"
                  isLoading={isStartingAttempt}
                  loadingLabel="Starting attempt..."
                  onClick={() => void handleStartAttempt()}
                >
                  <Play className="h-4 w-4 shrink-0" aria-hidden="true" />
                  <span>Start Attempt Now</span>
                </Button>
                <Button
                  variant="secondary"
                  isLoading={isSyncingTimer}
                  loadingLabel="Refreshing..."
                  onClick={() =>
                    void handleLoadAttemptView(activeView.attempt.id)
                  }
                >
                  <RefreshCw className="h-4 w-4 shrink-0" aria-hidden="true" />
                  <span>Refresh Server Countdown</span>
                </Button>
              </div>
            </div>
          ) : null}

          {/* SUBMITTED OR AUTO-EXPIRED SUMMARY BANNER */}
          {activeView.attempt.status === 'submitted' ||
          activeView.attempt.status === 'auto_submitted_expired' ? (
            <div
              role="status"
              className="space-y-3 rounded-[var(--radius-lg)] border border-[var(--color-border)] bg-[var(--color-surface-raised)] p-5"
            >
              <div className="flex flex-wrap items-center gap-2">
                <CheckCircle2
                  className="h-5 w-5 text-[var(--color-success-ink)]"
                  aria-hidden="true"
                />
                <h3 className="text-base font-semibold text-[var(--color-text)]">
                  {activeView.attempt.status === 'submitted'
                    ? 'Attempt Finalized & Submitted'
                    : 'Attempt Auto-Submitted on Server Deadline Expiry'}
                </h3>
              </div>
              <p className="text-xs leading-5 text-[var(--color-text-muted)]">
                Submitted at{' '}
                <code className="font-mono text-[var(--color-text)]">
                  {activeView.attempt.submittedAt ??
                    activeView.attempt.updatedAt}
                </code>
                . Answered{' '}
                <strong className="font-semibold text-[var(--color-text)]">
                  {answeredCount} of{' '}
                  {activeView.candidatePreview.totalQuestions}
                </strong>{' '}
                questions against locked test version{' '}
                <code className="font-mono text-[var(--color-text)]">
                  {activeView.attempt.publishedSnapshotId}
                </code>
                .{' '}
                {activeView.resultReleaseAllowed
                  ? 'Result release policy permits post-submission review (Phase 11 Evaluation & Scorecards).'
                  : 'Detailed scorecards, answer keys, and rankings remain sealed until the configured result release policy window.'}
              </p>
            </div>
          ) : null}

          {/* ACTIVE RUNNER / QUESTION INSPECTOR */}
          {activeView.attempt.status !== 'waiting_lobby' ? (
            <div className="space-y-5">
              {/* Section Switcher */}
              <div className="space-y-2">
                <p className="text-xs font-semibold text-[var(--color-text-muted)]">
                  Sections &amp; Navigation Rules
                </p>
                <div className="flex flex-wrap gap-2">
                  {activeView.candidatePreview.sections.map((sec) => {
                    const runtime = activeView.attempt.sectionRuntimes.find(
                      (r) => r.sectionId === sec.id,
                    );
                    const status = runtime?.status ?? 'not_started';
                    const isActive =
                      activeSectionPreview?.id === sec.id;
                    const isLocked = status === 'locked';

                    return (
                      <button
                        key={sec.id}
                        type="button"
                        disabled={
                          isLocked ||
                          activeView.attempt.status !== 'in_progress' ||
                          isSwitchingSectionId === sec.id
                        }
                        onClick={() => void handleSwitchSection(sec.id)}
                        className={cn(
                          'inline-flex min-h-11 items-center gap-2 rounded-[var(--radius-md)] border px-3.5 py-2 text-xs font-medium transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--color-focus)] disabled:cursor-not-allowed disabled:opacity-65',
                          isActive
                            ? 'border-[var(--color-brand-primary)] bg-[var(--color-brand-primary-subtle)] text-[var(--color-brand-primary-ink)]'
                            : 'border-[var(--color-border)] bg-[var(--color-surface-raised)] text-[var(--color-text)] hover:bg-[var(--color-surface)]',
                        )}
                      >
                        {isLocked || sec.lockOnExit || !sec.allowRevisit ? (
                          <Lock className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                        ) : null}
                        <span>
                          {sec.order}. {sec.title}
                        </span>
                        <span className="rounded-[var(--radius-sm)] border border-[var(--color-border)] bg-[var(--color-surface)] px-1.5 py-0.5 font-mono text-[11px] text-[var(--color-text-muted)]">
                          {CLIENT_SECTION_RUNTIME_STATUS_LABELS[status]}
                          {sec.timeLimitMinutes
                            ? ` · ${sec.timeLimitMinutes}m`
                            : ''}
                          {sec.lockOnExit ? ' · Lock-on-Exit' : ''}
                          {!sec.allowRevisit ? ' · No-Revisit' : ''}
                        </span>
                      </button>
                    );
                  })}
                </div>
              </div>

              {activeSectionPreview ? (
                <div className="grid grid-cols-1 gap-5 lg:grid-cols-12">
                  {/* Active Question Canvas (8 cols on desktop) */}
                  <div className="space-y-4 lg:col-span-8">
                    {activeQuestionPreview ? (
                      <div className="space-y-5 rounded-[var(--radius-lg)] border border-[var(--color-border)] bg-[var(--color-surface)] p-5 sm:p-6">
                        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[var(--color-divider)] pb-3">
                          <div className="flex flex-wrap items-center gap-2">
                            <span className="rounded-[var(--radius-sm)] border border-[var(--color-border)] bg-[var(--color-brand-primary-subtle)] px-2.5 py-0.5 font-mono text-xs font-semibold text-[var(--color-brand-primary-ink)]">
                              Q{activeQuestionIndex + 1} / {activeSectionQuestions.length}
                            </span>
                            <span className="rounded-[var(--radius-sm)] border border-[var(--color-border)] bg-[var(--color-surface-raised)] px-2 py-0.5 font-mono text-xs font-semibold text-[var(--color-text)]">
                              {activeQuestionPreview.questionType}
                            </span>
                            <span className="rounded-[var(--radius-sm)] border border-[var(--color-border)] bg-[var(--color-surface-raised)] px-2 py-0.5 font-mono text-xs text-[var(--color-text-muted)]">
                              +{activeQuestionPreview.marks} marks / -
                              {activeQuestionPreview.negativeMarks} neg
                            </span>
                            {activeQuestionPreview.mandatory ? (
                              <span className="rounded-[var(--radius-sm)] border border-[var(--color-warning)] bg-[var(--color-warning-subtle)] px-2 py-0.5 text-xs font-semibold text-[var(--color-warning-ink)]">
                                Mandatory
                              </span>
                            ) : null}
                          </div>

                          <div className="flex flex-wrap items-center gap-2">
                            <Button
                              size="sm"
                              variant={
                                currentQuestionDraft.flaggedForReview
                                  ? 'primary'
                                  : 'secondary'
                              }
                              aria-pressed={Boolean(
                                currentQuestionDraft.flaggedForReview,
                              )}
                              disabled={
                                activeView.attempt.status !== 'in_progress'
                              }
                              onClick={() =>
                                updateCurrentQuestionDraft({
                                  flaggedForReview:
                                    !currentQuestionDraft.flaggedForReview,
                                })
                              }
                            >
                              <Flag className="h-3.5 w-3.5" aria-hidden="true" />
                              <span>
                                {currentQuestionDraft.flaggedForReview
                                  ? 'Flagged for Review'
                                  : 'Flag for Review'}
                              </span>
                            </Button>

                            <Button
                              size="sm"
                              variant={
                                currentQuestionDraft.bookmarked
                                  ? 'primary'
                                  : 'secondary'
                              }
                              aria-pressed={Boolean(
                                currentQuestionDraft.bookmarked,
                              )}
                              disabled={
                                activeView.attempt.status !== 'in_progress'
                              }
                              onClick={() =>
                                updateCurrentQuestionDraft({
                                  bookmarked: !currentQuestionDraft.bookmarked,
                                })
                              }
                            >
                              <Bookmark
                                className="h-3.5 w-3.5"
                                aria-hidden="true"
                              />
                              <span>
                                {currentQuestionDraft.bookmarked
                                  ? 'Bookmarked'
                                  : 'Bookmark'}
                              </span>
                            </Button>
                          </div>
                        </div>

                        {activeQuestionPreview.passageText ? (
                          <div className="max-w-3xl rounded-[var(--radius-md)] border border-[var(--color-border)] bg-[var(--color-surface-raised)] p-4 text-sm leading-6 text-[var(--color-text)]">
                            <p className="mb-1 text-xs font-semibold text-[var(--color-text-muted)]">
                              Case / Passage Context
                            </p>
                            <p>{activeQuestionPreview.passageText}</p>
                          </div>
                        ) : null}

                        <div className="max-w-3xl space-y-2">
                          <p className="text-base font-medium leading-7 text-[var(--color-text)]">
                            {activeQuestionPreview.stemRichText}
                          </p>
                        </div>

                        {/* Response Input Controls */}
                        {activeQuestionPreview.options.length > 0 ? (
                          <fieldset
                            disabled={activeView.attempt.status !== 'in_progress'}
                            className="max-w-3xl space-y-2.5"
                          >
                            <legend className="text-xs font-semibold text-[var(--color-text-muted)]">
                              {activeQuestionPreview.questionType ===
                              'multiple_choice_mcq'
                                ? 'Select all options that apply:'
                                : 'Select one option:'}
                            </legend>
                            {activeQuestionPreview.options.map((opt) => {
                              const selectedIds =
                                currentQuestionDraft.selectedOptionIds ?? [];
                              const isSelected = selectedIds.includes(opt.id);
                              const isMulti =
                                activeQuestionPreview.questionType ===
                                'multiple_choice_mcq';

                              return (
                                <label
                                  key={opt.id}
                                  className={cn(
                                    'flex min-h-11 cursor-pointer items-center gap-3 rounded-[var(--radius-md)] border p-3.5 text-sm transition-colors',
                                    isSelected
                                      ? 'border-[var(--color-brand-primary)] bg-[var(--color-brand-primary-subtle)] text-[var(--color-brand-primary-ink)]'
                                      : 'border-[var(--color-border)] bg-[var(--color-surface-raised)] text-[var(--color-text)] hover:bg-[var(--color-surface)]',
                                  )}
                                >
                                  <input
                                    type={isMulti ? 'checkbox' : 'radio'}
                                    name={`question-${activeQuestionPreview.snapshotId}`}
                                    checked={isSelected}
                                    onChange={() => {
                                      if (isMulti) {
                                        const nextIds = isSelected
                                          ? selectedIds.filter(
                                              (id) => id !== opt.id,
                                            )
                                          : [...selectedIds, opt.id];
                                        updateCurrentQuestionDraft({
                                          selectedOptionIds: nextIds,
                                        });
                                      } else {
                                        updateCurrentQuestionDraft({
                                          selectedOptionIds: [opt.id],
                                        });
                                      }
                                    }}
                                    className="h-4 w-4 accent-[var(--color-brand-primary)]"
                                  />
                                  <span className="font-mono text-xs font-bold">
                                    {opt.label}.
                                  </span>
                                  <span className="flex-1">{opt.text}</span>
                                </label>
                              );
                            })}
                          </fieldset>
                        ) : activeQuestionPreview.questionType === 'numerical' ? (
                          <div className="max-w-sm">
                            <Input
                              label="Numerical response"
                              type="number"
                              step="any"
                              disabled={activeView.attempt.status !== 'in_progress'}
                              value={
                                typeof currentQuestionDraft.numericAnswer ===
                                'number'
                                  ? String(currentQuestionDraft.numericAnswer)
                                  : ''
                              }
                              onChange={(event) => {
                                const raw = event.target.value.trim();
                                if (raw.length === 0) {
                                  updateCurrentQuestionDraft({
                                    numericAnswer: null,
                                  });
                                  return;
                                }
                                const parsed = Number.parseFloat(raw);
                                if (Number.isFinite(parsed)) {
                                  updateCurrentQuestionDraft({
                                    numericAnswer: parsed,
                                  });
                                }
                              }}
                              placeholder="Enter numeric value..."
                            />
                          </div>
                        ) : (
                          <div className="max-w-3xl">
                            <Textarea
                              label="Written / Descriptive response"
                              rows={5}
                              disabled={activeView.attempt.status !== 'in_progress'}
                              value={currentQuestionDraft.textAnswer ?? ''}
                              onChange={(event) =>
                                updateCurrentQuestionDraft({
                                  textAnswer: event.target.value,
                                })
                              }
                              placeholder="Write your derivation, explanation, or short answer here..."
                            />
                          </div>
                        )}

                        {/* Save Answer, Prev/Next & Practice Feedback Bar */}
                        <div className="flex flex-wrap items-center justify-between gap-3 border-t border-[var(--color-divider)] pt-4">
                          <div className="flex flex-wrap items-center gap-2">
                            <Button
                              size="sm"
                              variant="secondary"
                              disabled={!prevQuestionSnapshotId}
                              onClick={() => {
                                if (prevQuestionSnapshotId) {
                                  setActiveQuestionSnapshotId(
                                    prevQuestionSnapshotId,
                                  );
                                }
                              }}
                            >
                              <ChevronLeft
                                className="h-4 w-4 shrink-0"
                                aria-hidden="true"
                              />
                              <span>Previous</span>
                            </Button>

                            {activeView.attempt.status === 'in_progress' ? (
                              <Button
                                variant="primary"
                                isLoading={isSavingAnswer}
                                loadingLabel="Saving answer..."
                                onClick={() => void handleSaveAnswer()}
                              >
                                <span>Save Answer</span>
                              </Button>
                            ) : null}

                            <Button
                              size="sm"
                              variant="secondary"
                              disabled={!nextQuestionSnapshotId}
                              onClick={() => {
                                if (nextQuestionSnapshotId) {
                                  setActiveQuestionSnapshotId(
                                    nextQuestionSnapshotId,
                                  );
                                }
                              }}
                            >
                              <span>Next</span>
                              <ChevronRight
                                className="h-4 w-4 shrink-0"
                                aria-hidden="true"
                              />
                            </Button>

                            {activeView.attempt.mode === 'practice' ||
                            activeView.attempt.mode === 'revision' ? (
                              <Button
                                variant="secondary"
                                isLoading={isCheckingFeedback}
                                loadingLabel="Checking..."
                                onClick={() =>
                                  void handleCheckPracticeFeedback()
                                }
                              >
                                <Sparkles
                                  className="h-4 w-4 shrink-0"
                                  aria-hidden="true"
                                />
                                <span>Check Answer &amp; Explanation</span>
                              </Button>
                            ) : null}
                          </div>

                          <span className="font-mono text-xs text-[var(--color-text-muted)]">
                            {activeView.answersByQuestionSnapshotId[
                              activeQuestionPreview.snapshotId
                            ]
                              ? `Saved revision #${activeView.answersByQuestionSnapshotId[activeQuestionPreview.snapshotId]?.saveRevision}`
                              : 'Not yet saved to server'}
                          </span>
                        </div>

                        {/* Mode-Specific Feedback vs Examination Protection Notice */}
                        {activeView.attempt.mode === 'examination' ? (
                          <div
                            role="note"
                            className="flex items-start gap-2.5 rounded-[var(--radius-md)] border border-[var(--color-border)] bg-[var(--color-surface-raised)] p-3 text-xs text-[var(--color-text-muted)]"
                          >
                            <ShieldCheck
                              className="mt-0.5 h-4 w-4 shrink-0 text-[var(--color-brand-primary-ink)]"
                              aria-hidden="true"
                            />
                            <span>
                              <strong className="font-semibold text-[var(--color-text)]">
                                Examination Mode Protection:
                              </strong>{' '}
                              Answer keys, rubrics, and explanations are strictly
                              withheld on the server during official examination
                              attempts and before result release.
                            </span>
                          </div>
                        ) : practiceFeedbackByQuestionId[
                            activeQuestionPreview.snapshotId
                          ] ? (
                          <div
                            role="region"
                            aria-label="Immediate practice and revision feedback"
                            className="space-y-2 rounded-[var(--radius-md)] border border-[var(--color-brand-secondary)] bg-[var(--color-brand-secondary-subtle)] p-4 text-xs text-[var(--color-brand-secondary-ink)]"
                          >
                            <div className="flex flex-wrap items-center justify-between gap-2">
                              <span className="font-semibold">
                                {practiceFeedbackByQuestionId[
                                  activeQuestionPreview.snapshotId
                                ]?.isCorrect === true
                                  ? 'Result: Correct Response'
                                  : practiceFeedbackByQuestionId[
                                        activeQuestionPreview.snapshotId
                                      ]?.isCorrect === false
                                    ? 'Result: Needs Review'
                                    : 'Reference Rubric & Guided Solution'}
                              </span>
                              {practiceFeedbackByQuestionId[
                                activeQuestionPreview.snapshotId
                              ]?.sourceAttribution ? (
                                <span className="font-mono">
                                  Source:{' '}
                                  {
                                    practiceFeedbackByQuestionId[
                                      activeQuestionPreview.snapshotId
                                    ]?.sourceAttribution
                                  }
                                </span>
                              ) : null}
                            </div>
                            {practiceFeedbackByQuestionId[
                              activeQuestionPreview.snapshotId
                            ]!.acceptedAnswers.length > 0 ? (
                              <p className="font-mono">
                                Accepted Answer Key:{' '}
                                {practiceFeedbackByQuestionId[
                                  activeQuestionPreview.snapshotId
                                ]!.acceptedAnswers.join(' | ')}
                              </p>
                            ) : null}
                            <p className="leading-5">
                              {
                                practiceFeedbackByQuestionId[
                                  activeQuestionPreview.snapshotId
                                ]?.explanation
                              }
                            </p>
                          </div>
                        ) : null}
                      </div>
                    ) : null}

                    {/* Confirmation-Gated Submission Panel */}
                    {activeView.attempt.status === 'in_progress' ? (
                      <div className="rounded-[var(--radius-lg)] border border-[var(--color-border)] bg-[var(--color-surface-raised)] p-4">
                        {!showSubmitConfirm ? (
                          <div className="flex flex-wrap items-center justify-between gap-3">
                            <div className="text-xs text-[var(--color-text-muted)]">
                              <p className="font-semibold text-[var(--color-text)]">
                                Ready to finalize your attempt?
                              </p>
                              <p>
                                Answered {answeredCount} of{' '}
                                {activeView.candidatePreview.totalQuestions}{' '}
                                questions ({mandatoryUnansweredCount} mandatory
                                unanswered).
                              </p>
                            </div>
                            <Button
                              variant="primary"
                              onClick={() => setShowSubmitConfirm(true)}
                            >
                              <Send
                                className="h-4 w-4 shrink-0"
                                aria-hidden="true"
                              />
                              <span>Prepare to Submit Attempt</span>
                            </Button>
                          </div>
                        ) : (
                          <div
                            role="alertdialog"
                            aria-labelledby="confirm-submit-attempt-heading"
                            className="space-y-3"
                          >
                            <h3
                              id="confirm-submit-attempt-heading"
                              className="text-sm font-semibold text-[var(--color-text)]"
                            >
                              Confirm Final Attempt Submission
                            </h3>
                            <p className="text-xs text-[var(--color-text-muted)]">
                              Submitting locks all sections and records your
                              official submission timestamp. You have answered{' '}
                              <strong className="font-semibold text-[var(--color-text)]">
                                {answeredCount} of{' '}
                                {activeView.candidatePreview.totalQuestions}
                              </strong>{' '}
                              questions ({mandatoryUnansweredCount} mandatory
                              items currently blank).
                            </p>
                            <div className="flex flex-wrap items-center gap-2">
                              <Button
                                variant="primary"
                                isLoading={isSubmittingAttempt}
                                loadingLabel="Submitting..."
                                onClick={() => void handleConfirmSubmitAttempt()}
                              >
                                <CheckCircle2
                                  className="h-4 w-4 shrink-0"
                                  aria-hidden="true"
                                />
                                <span>Confirm &amp; Submit Attempt</span>
                              </Button>
                              <Button
                                variant="secondary"
                                disabled={isSubmittingAttempt}
                                onClick={() => setShowSubmitConfirm(false)}
                              >
                                Cancel &amp; Keep Working
                              </Button>
                            </div>
                          </div>
                        )}
                      </div>
                    ) : null}
                  </div>

                  {/* Question Navigator Palette (4 cols on desktop, collapsible on mobile) */}
                  <aside
                    aria-label="Section question palette"
                    className="space-y-3 lg:col-span-4"
                  >
                    <div className="lg:hidden">
                      <Button
                        type="button"
                        variant="secondary"
                        fullWidth
                        aria-expanded={isPaletteOpen}
                        onClick={() => setIsPaletteOpen((prev) => !prev)}
                      >
                        <LayoutGrid
                          className="h-4 w-4 shrink-0"
                          aria-hidden="true"
                        />
                        <span>
                          {isPaletteOpen
                            ? `Hide Question Palette (${answeredCount}/${activeView.candidatePreview.totalQuestions} answered)`
                            : `Question Palette (${answeredCount}/${activeView.candidatePreview.totalQuestions} answered)`}
                        </span>
                      </Button>
                    </div>

                    <div
                      className={cn(
                        'space-y-3 rounded-[var(--radius-lg)] border border-[var(--color-border)] bg-[var(--color-surface-raised)] p-4',
                        isPaletteOpen ? 'block' : 'hidden lg:block',
                      )}
                    >
                      <div className="space-y-0.5">
                        <h3 className="text-sm font-semibold text-[var(--color-text)]">
                          {activeSectionPreview.title}
                        </h3>
                        <p className="text-xs text-[var(--color-text-muted)]">
                          {activeSectionPreview.questions.length} items ·{' '}
                          {answeredCount} answered overall
                        </p>
                      </div>

                      <div className="grid grid-cols-2 gap-2 sm:grid-cols-3 lg:grid-cols-2">
                        {activeSectionPreview.questions.map((q, index) => {
                          const savedRec =
                            activeView.answersByQuestionSnapshotId[
                              q.snapshotId
                            ];
                          const draftVal =
                            draftAnswersByQuestionId[q.snapshotId] ??
                            savedRec?.value;
                          const isAnswered = hasAnswerContent(draftVal);
                          const isFlagged = Boolean(draftVal?.flaggedForReview);
                          const isBookmarked = Boolean(draftVal?.bookmarked);
                          const isCurrent =
                            activeQuestionPreview?.snapshotId === q.snapshotId;

                          return (
                            <button
                              key={q.snapshotId}
                              type="button"
                              onClick={() =>
                                setActiveQuestionSnapshotId(q.snapshotId)
                              }
                              aria-current={isCurrent ? 'step' : undefined}
                              className={cn(
                                'flex min-h-11 flex-col items-start justify-between rounded-[var(--radius-md)] border p-2 text-left text-xs transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--color-focus)]',
                                isCurrent
                                  ? 'border-[var(--color-brand-primary)] bg-[var(--color-brand-primary-subtle)] text-[var(--color-brand-primary-ink)]'
                                  : isAnswered
                                    ? 'border-[var(--color-success)] bg-[var(--color-surface)] text-[var(--color-text)] hover:bg-[var(--color-surface-raised)]'
                                    : 'border-[var(--color-border)] bg-[var(--color-surface)] text-[var(--color-text)] hover:bg-[var(--color-surface-raised)]',
                              )}
                            >
                              <span className="font-mono font-semibold">
                                Q{index + 1} {q.mandatory ? '*' : ''}
                              </span>
                              <span className="text-[11px] text-[var(--color-text-muted)]">
                                {isAnswered ? '[Answered]' : '[Blank]'}
                                {isFlagged ? ' [Flag]' : ''}
                                {isBookmarked ? ' [Save]' : ''}
                              </span>
                            </button>
                          );
                        })}
                      </div>
                    </div>
                  </aside>
                </div>
              ) : null}
            </div>
          ) : null}
        </section>
      ) : null}

      {/* Single-Row Directory & Attempt Filter Bar */}
      <section
        aria-label="Filter examinations and attempts"
        className="rounded-[var(--radius-lg)] border border-[var(--color-border)] bg-[var(--color-surface)] p-4 shadow-[var(--shadow-sm)]"
      >
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4 lg:items-end">
          <Input
            label="Search published tests"
            value={testSearchQuery}
            onChange={(event) => setTestSearchQuery(event.target.value)}
            placeholder="Search title or snapshot..."
          />
          <Select
            label="Filter by mode"
            value={modeFilter}
            onChange={(event) => setModeFilter(event.target.value)}
            options={[
              { value: 'all', label: 'All Modes' },
              { value: 'examination', label: 'Examination' },
              { value: 'practice', label: 'Practice' },
              { value: 'revision', label: 'Revision' },
            ]}
          />
          <Select
            label="Filter by status"
            value={statusFilter}
            onChange={(event) => setStatusFilter(event.target.value)}
            options={[
              { value: 'all', label: 'All Statuses' },
              { value: 'waiting_lobby', label: 'Waiting Lobby' },
              { value: 'in_progress', label: 'In Progress' },
              { value: 'submitted', label: 'Submitted' },
              {
                value: 'auto_submitted_expired',
                label: 'Auto-Submitted (Expired)',
              },
            ]}
          />
          <div className="flex items-center justify-between gap-2 lg:justify-end">
            <span className="font-mono text-xs text-[var(--color-text-muted)]">
              {filteredPublishedTests.length}/{publishedTests.length} tests
            </span>
            {hasDirectoryFilters ? (
              <Button
                size="sm"
                variant="ghost"
                onClick={() => {
                  setTestSearchQuery('');
                  setModeFilter('all');
                  setStatusFilter('all');
                }}
              >
                Reset filters
              </Button>
            ) : null}
          </div>
        </div>
      </section>

      {/* Accessible Published Tests Catalog */}
      <section
        aria-labelledby="published-tests-catalog-heading"
        data-tour="exams-directory"
        className="space-y-4 rounded-[var(--radius-lg)] border border-[var(--color-border)] bg-[var(--color-surface)] p-5 shadow-[var(--shadow-sm)] sm:p-6"
      >
        <div className="flex flex-wrap items-end justify-between gap-3">
          <div>
            <h2
              id="published-tests-catalog-heading"
              className="text-lg font-semibold text-[var(--color-text)]"
            >
              Accessible Published Tests
            </h2>
            <p className="text-xs text-[var(--color-text-muted)]">
              Choose Examination Mode for official timed attempts or
              Practice/Revision Mode for self-paced study with immediate
              explanations. Server time is authoritative and disconnects never
              silently extend deadlines.
            </p>
          </div>
          <span className="font-mono text-xs text-[var(--color-text-muted)]">
            {filteredPublishedTests.length} of {publishedTests.length}{' '}
            published snapshots available
          </span>
        </div>

        {publishedTests.length === 0 ? (
          <StateSurface
            variant="empty"
            badgeLabel="No published tests yet"
            title="No accessible published test snapshots found"
            description="Publish a test snapshot in Test Builder first. Published snapshots freeze question stems, options, timing rules, and marking schemes before candidate attempts begin. Server time is authoritative and disconnects do not silently extend deadlines."
            actionLabel="Open Test Builder"
            actionHref="/app/tests"
            secondaryActionLabel="Open Question Bank"
            secondaryActionHref="/app/question-bank"
          />
        ) : filteredPublishedTests.length === 0 ? (
          <StateSurface
            compact
            variant="empty"
            badgeLabel="No matching published tests"
            title="No published tests match your current search filter"
            description="Reset your search filter to view all accessible published test snapshots, or open Test Builder to publish a new assessment version."
            actionLabel="Reset filters"
            onAction={() => setTestSearchQuery('')}
            secondaryActionLabel="Open Test Builder"
            secondaryActionHref="/app/tests"
          />
        ) : (
          <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
            {filteredPublishedTests.map((summary) => {
              const preview = summary.candidatePreview;
              const selectedMode =
                selectedModeBySnapshotId[summary.snapshotId] ?? 'examination';

              return (
                <article
                  key={summary.snapshotId}
                  className="flex flex-col justify-between gap-4 rounded-[var(--radius-lg)] border border-[var(--color-border)] bg-[var(--color-surface-raised)] p-4 sm:p-5"
                >
                  <div className="space-y-2">
                    <div className="flex flex-wrap items-center gap-1.5 text-xs">
                      <span className="rounded-[var(--radius-sm)] border border-[var(--color-border)] bg-[var(--color-surface)] px-2 py-0.5 font-mono font-semibold text-[var(--color-brand-primary-ink)]">
                        Snapshot v{summary.versionNumber}
                      </span>
                      <span className="rounded-[var(--radius-sm)] border border-[var(--color-border)] bg-[var(--color-surface)] px-2 py-0.5 text-[var(--color-text-muted)]">
                        {CLIENT_TEST_TIMING_MODE_LABELS[preview.timingMode]}
                      </span>
                      <span className="rounded-[var(--radius-sm)] border border-[var(--color-border)] bg-[var(--color-surface)] px-2 py-0.5 font-mono text-[var(--color-text-muted)]">
                        {preview.overallDurationMinutes} min ·{' '}
                        {preview.totalQuestions} Qs · {preview.totalMarks} marks
                      </span>
                    </div>

                    <h3 className="text-base font-semibold text-[var(--color-text)]">
                      {preview.title}
                    </h3>
                    {preview.description ? (
                      <p className="text-xs leading-5 text-[var(--color-text-muted)]">
                        {preview.description}
                      </p>
                    ) : null}
                    <div className="flex flex-wrap items-center gap-2 text-xs text-[var(--color-text-muted)]">
                      {preview.officialRankingFirstAttemptOnly ? (
                        <span className="inline-flex items-center gap-1 rounded-[var(--radius-sm)] border border-[var(--color-success)] bg-[var(--color-success-subtle)] px-2 py-0.5 font-medium text-[var(--color-success-ink)]">
                          <ShieldCheck className="h-3 w-3" aria-hidden="true" />
                          <span>First Eligible Ranking Attempt</span>
                        </span>
                      ) : null}
                      <span>
                        Max attempts: {preview.maxAttempts} · Lobby:{' '}
                        {preview.preTestCountdownSeconds}s
                      </span>
                    </div>
                  </div>

                  <div className="space-y-3 border-t border-[var(--color-divider)] pt-3">
                    <Select
                      label="Delivery mode"
                      value={selectedMode}
                      onChange={(event) =>
                        setSelectedModeBySnapshotId((prev) => ({
                          ...prev,
                          [summary.snapshotId]: event.target
                            .value as ClientAttemptMode,
                        }))
                      }
                      options={[
                        {
                          value: 'examination',
                          label: CLIENT_ATTEMPT_MODE_LABELS.examination,
                        },
                        {
                          value: 'practice',
                          label: CLIENT_ATTEMPT_MODE_LABELS.practice,
                        },
                        {
                          value: 'revision',
                          label: CLIENT_ATTEMPT_MODE_LABELS.revision,
                        },
                      ]}
                    />

                    <Button
                      variant="primary"
                      isLoading={isEnteringLobbyId === summary.snapshotId}
                      loadingLabel="Entering lobby..."
                      onClick={() =>
                        void handleEnterWaitingLobby(summary.snapshotId)
                      }
                    >
                      <Play className="h-4 w-4 shrink-0" aria-hidden="true" />
                      <span>Enter Waiting Lobby</span>
                    </Button>
                  </div>
                </article>
              );
            })}
          </div>
        )}
      </section>

      {/* Learner Attempt History & Filter Recovery */}
      <section
        aria-labelledby="attempt-history-heading"
        className="space-y-4 rounded-[var(--radius-lg)] border border-[var(--color-border)] bg-[var(--color-surface)] p-5 shadow-[var(--shadow-sm)] sm:p-6"
      >
        <div>
          <h2
            id="attempt-history-heading"
            className="text-lg font-semibold text-[var(--color-text)]"
          >
            Your Attempt History &amp; Active Sessions
          </h2>
          <p className="text-xs text-[var(--color-text-muted)]">
            First eligible examination attempts are flagged for official
            rankings; later or practice/revision attempts remain private for
            personal mastery.
          </p>
        </div>

        {attempts.length === 0 ? (
          <StateSurface
            compact
            variant="empty"
            badgeLabel="No attempts yet"
            title="You have not started any examination, practice, or revision attempts yet"
            description="Select an accessible published test above and click Enter Waiting Lobby to begin."
          />
        ) : filteredAttempts.length === 0 ? (
          <StateSurface
            compact
            variant="empty"
            badgeLabel="No matching attempts"
            title="No attempts match your current mode or status filters"
            description="Reset the mode and status filters to view all of your recorded test attempts. Server time remains authoritative for all in-progress attempts."
            actionLabel="Reset filters"
            onAction={() => {
              setModeFilter('all');
              setStatusFilter('all');
            }}
            secondaryActionLabel="Open Test Builder"
            secondaryActionHref="/app/tests"
          />
        ) : (
          <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
            {filteredAttempts.map((att) => (
              <article
                key={att.id}
                className="flex flex-col justify-between gap-3 rounded-[var(--radius-md)] border border-[var(--color-border)] bg-[var(--color-surface-raised)] p-4"
              >
                <div className="space-y-2">
                  <div className="flex flex-wrap items-center gap-2 text-xs">
                    <span className="font-mono font-semibold text-[var(--color-text)]">
                      {att.id}
                    </span>
                    <span className="rounded-[var(--radius-sm)] border border-[var(--color-border)] bg-[var(--color-surface)] px-2 py-0.5 font-medium text-[var(--color-brand-primary-ink)]">
                      {CLIENT_ATTEMPT_MODE_LABELS[att.mode]}
                    </span>
                    <span className="rounded-[var(--radius-sm)] border border-[var(--color-border)] bg-[var(--color-surface)] px-2 py-0.5 font-medium text-[var(--color-text)]">
                      {CLIENT_ATTEMPT_STATUS_LABELS[att.status]}
                    </span>
                  </div>
                  <div className="flex flex-wrap items-center gap-2 text-xs">
                    <span className="font-mono text-[var(--color-text-muted)]">
                      Attempt #{att.attemptNumber} · Snapshot v
                      {att.snapshotVersionNumber}
                    </span>
                    {att.isFirstEligibleRankingAttempt ? (
                      <span className="rounded-[var(--radius-sm)] border border-[var(--color-success)] bg-[var(--color-success-subtle)] px-2 py-0.5 font-semibold text-[var(--color-success-ink)]">
                        1st Eligible Ranking Attempt
                      </span>
                    ) : null}
                  </div>
                  <p className="text-xs text-[var(--color-text-muted)]">
                    Answered {Object.keys(att.answersByQuestionSnapshotId).length}{' '}
                    items · Updated {att.updatedAt}
                  </p>
                </div>

                <div>
                  <Button
                    size="sm"
                    variant="secondary"
                    onClick={() => void handleLoadAttemptView(att.id)}
                  >
                    <span>
                      {att.status === 'waiting_lobby' ||
                      att.status === 'in_progress'
                        ? 'Resume Attempt'
                        : 'Inspect Attempt'}
                    </span>
                  </Button>
                </div>
              </article>
            ))}
          </div>
        )}
      </section>

      <Collapsible
        title="Exam Timer, Grace Window & Fair-Play Rules"
        description="How Study Buddy protects candidate fairness and assessment integrity."
      >
        <div className="grid gap-4 text-xs leading-5 text-[var(--color-text-muted)] sm:grid-cols-3">
          <div className="space-y-1">
            <p className="flex items-center gap-1.5 font-semibold text-[var(--color-text)]">
              <Clock className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Protected Exam Deadlines</span>
            </p>
            <p>
              Official and grace deadlines are tracked on the server as soon as
              you enter the test from the waiting lobby. Device clocks, reloads,
              or brief disconnects never alter the timer.
            </p>
          </div>
          <div className="space-y-1">
            <p className="flex items-center gap-1.5 font-semibold text-[var(--color-text)]">
              <ShieldCheck className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Answer Keys Stay Sealed</span>
            </p>
            <p>
              Exam papers never include answer keys, correctness flags, or
              explanations while a test is active. Practice and Revision modes
              provide guided explanations on demand.
            </p>
          </div>
          <div className="space-y-1">
            <p className="flex items-center gap-1.5 font-semibold text-[var(--color-text)]">
              <HelpCircle className="h-3.5 w-3.5" aria-hidden="true" />
              <span>First-Attempt Official Ranking</span>
            </p>
            <p>
              Only your first eligible Exam Mode attempt counts toward the
              official leaderboard. Retakes and practice attempts remain free to
              use for personal revision.
            </p>
          </div>
        </div>
      </Collapsible>
    </div>
  );
}
