'use client';

import { useMemo, useState, type FormEvent } from 'react';
import {
  AlertTriangle,
  CheckCircle2,
  Clock,
  Eye,
  Filter,
  Layers,
  Lock,
  Plus,
  ShieldCheck,
  Sparkles,
  Trash2,
} from 'lucide-react';
import { StateSurface } from '@/components/feedback/StateSurface';
import { WorkspaceIcon } from '@/components/layout/WorkspaceIcons';
import { SkeletonCard, SkeletonList } from '@/components/loading/Skeletons';
import {
  Button,
  Input,
  MetricStatTile,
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
  CLIENT_LATE_ENTRY_POLICY_LABELS,
  CLIENT_RANKING_VISIBILITY_LABELS,
  CLIENT_RESULT_RELEASE_POLICY_LABELS,
  CLIENT_TEST_EVALUATION_MODE_LABELS,
  CLIENT_TEST_MONETIZATION_LABELS,
  CLIENT_TEST_SCOPE_LABELS,
  CLIENT_TEST_STATUS_LABELS,
  CLIENT_TEST_TIMING_MODE_LABELS,
  CLIENT_TEST_VISIBILITY_LABELS,
  type ClientCandidateSafeTestPreview,
  type ClientLateEntryPolicy,
  type ClientPublishedTestVersion,
  type ClientQuestionBankRecord,
  type ClientQuestionRecord,
  type ClientRankingVisibility,
  type ClientResultReleasePolicy,
  type ClientTestDefinitionRecord,
  type ClientTestEvaluationMode,
  type ClientTestMonetizationKind,
  type ClientTestScope,
  type ClientTestSectionConfig,
  type ClientTestSectionQuestionRef,
  type ClientTestStatus,
  type ClientTestTimingMode,
  type ClientTestVisibility,
} from './testBuilderClientTypes';

export interface TestBuilderViewProps {
  readonly userId: string;
  readonly activeTenantId: string | null;
  readonly initialTests: ClientTestDefinitionRecord[];
  readonly initialSnapshotsByTestId: Readonly<
    Record<string, ClientPublishedTestVersion[]>
  >;
  readonly initialBanks: ClientQuestionBankRecord[];
  readonly initialQuestionsByBankId: Readonly<
    Record<string, ClientQuestionRecord[]>
  >;
  readonly initialPreview?: ClientCandidateSafeTestPreview | null;
  readonly initialPersistenceAvailable?: boolean;
  readonly initialError?: string | null;
  readonly initialCreateError?: string | null;
  readonly initialEditorError?: string | null;
  readonly initialPreviewError?: string | null;
  readonly initialSearchQuery?: string;
  readonly initialFilterStatus?: string;
  readonly initialFilterScope?: string;
}

export function TestBuilderView({
  userId,
  activeTenantId,
  initialTests,
  initialSnapshotsByTestId,
  initialBanks,
  initialQuestionsByBankId,
  initialPreview = null,
  initialPersistenceAvailable = true,
  initialError = null,
  initialCreateError = null,
  initialEditorError = null,
  initialPreviewError = null,
  initialSearchQuery = '',
  initialFilterStatus = 'all',
  initialFilterScope = 'all',
}: TestBuilderViewProps) {
  const { pushToast } = useToast();

  const [tests, setTests] =
    useState<ClientTestDefinitionRecord[]>(initialTests);
  const [snapshotsByTestId, setSnapshotsByTestId] = useState<
    Record<string, ClientPublishedTestVersion[]>
  >(() => ({ ...initialSnapshotsByTestId }));
  const [selectedTestId, setSelectedTestId] = useState<string>(
    initialTests[0]?.id ?? '',
  );

  const [availableBanks] = useState<ClientQuestionBankRecord[]>(initialBanks);
  const [questionsByBankId, setQuestionsByBankId] = useState<
    Record<string, ClientQuestionRecord[]>
  >(() => ({ ...initialQuestionsByBankId }));

  const [persistenceAvailable, setPersistenceAvailable] = useState<boolean>(
    initialPersistenceAvailable,
  );
  const [errorMessage, setErrorMessage] = useState<string | null>(initialError);
  const [isLoadingTests, setIsLoadingTests] = useState<boolean>(false);
  const [isCreatingTest, setIsCreatingTest] = useState<boolean>(false);
  const [isSavingDraft, setIsSavingDraft] = useState<boolean>(false);
  const [isPublishing, setIsPublishing] = useState<boolean>(false);
  const [isLoadingPreview, setIsLoadingPreview] = useState<boolean>(false);
  const [isCreateDrawerOpen, setIsCreateDrawerOpen] = useState<boolean>(false);
  const [showPublishConfirm, setShowPublishConfirm] = useState<boolean>(false);
  const [activeEditorTab, setActiveEditorTab] = useState<string>('sections');

  const [searchQuery, setSearchQuery] = useState<string>(initialSearchQuery);
  const [filterStatus, setFilterStatus] = useState<string>(initialFilterStatus);
  const [filterScope, setFilterScope] = useState<string>(initialFilterScope);

  // Create test form state
  const [newTitle, setNewTitle] = useState<string>('');
  const [newDescription, setNewDescription] = useState<string>('');
  const [newScope, setNewScope] = useState<ClientTestScope>('personal');
  const [newSubjectTag, setNewSubjectTag] = useState<string>('physics');
  const [newCategoryTag, setNewCategoryTag] = useState<string>('mock_exam');
  const [newTimingMode, setNewTimingMode] =
    useState<ClientTestTimingMode>('overall');
  const [newOverallDuration, setNewOverallDuration] = useState<string>('60');
  const [newVisibility, setNewVisibility] =
    useState<ClientTestVisibility>('private');
  const [newMonetizationKind, setNewMonetizationKind] =
    useState<ClientTestMonetizationKind>('free');
  const [newSectionTitle, setNewSectionTitle] = useState<string>(
    'Section A · Core Concept Questions',
  );
  const [newSectionTimeLimit, setNewSectionTimeLimit] = useState<string>('30');
  const [createActionError, setCreateActionError] = useState<string | null>(
    initialCreateError,
  );

  // Active editor state synchronized when selecting a test
  const selectedTest = useMemo(
    () => tests.find((t) => t.id === selectedTestId) ?? null,
    [tests, selectedTestId],
  );

  const [editTitle, setEditTitle] = useState<string>(
    initialTests[0]?.title ?? '',
  );
  const [editDescription, setEditDescription] = useState<string>(
    initialTests[0]?.description ?? '',
  );
  const [editSubjectTag, setEditSubjectTag] = useState<string>(
    initialTests[0]?.subjectTag ?? 'general',
  );
  const [editCategoryTag, setEditCategoryTag] = useState<string>(
    initialTests[0]?.categoryTag ?? 'general',
  );
  const [editInstructions, setEditInstructions] = useState<string>(
    initialTests[0]?.instructions ?? '',
  );
  const [editWaitingLobbyMessage, setEditWaitingLobbyMessage] =
    useState<string>(initialTests[0]?.waitingLobbyMessage ?? '');
  const [editPreTestCountdownSeconds, setEditPreTestCountdownSeconds] =
    useState<string>(String(initialTests[0]?.preTestCountdownSeconds ?? 30));
  const [editTimingMode, setEditTimingMode] = useState<ClientTestTimingMode>(
    initialTests[0]?.timingMode ?? 'overall',
  );
  const [editOverallDurationMinutes, setEditOverallDurationMinutes] =
    useState<string>(String(initialTests[0]?.overallDurationMinutes ?? 60));
  const [editLateEntryPolicy, setEditLateEntryPolicy] =
    useState<ClientLateEntryPolicy>(
      initialTests[0]?.lateEntryPolicy ?? 'disallow',
    );
  const [editGraceWindowMinutes, setEditGraceWindowMinutes] = useState<string>(
    String(initialTests[0]?.graceWindowMinutes ?? 0),
  );
  const [editMaxAttempts, setEditMaxAttempts] = useState<string>(
    String(initialTests[0]?.maxAttempts ?? 1),
  );
  const [
    editOfficialRankingFirstAttemptOnly,
    setEditOfficialRankingFirstAttemptOnly,
  ] = useState<boolean>(
    initialTests[0]?.officialRankingFirstAttemptOnly ?? true,
  );
  const [editVisibility, setEditVisibility] = useState<ClientTestVisibility>(
    initialTests[0]?.visibility ?? 'private',
  );
  const [editMonetizationKind, setEditMonetizationKind] =
    useState<ClientTestMonetizationKind>(
      initialTests[0]?.monetizationKind ?? 'free',
    );
  const [editEvaluationMode, setEditEvaluationMode] =
    useState<ClientTestEvaluationMode>(
      initialTests[0]?.evaluationMode ?? 'deterministic_auto',
    );
  const [editResultReleasePolicy, setEditResultReleasePolicy] =
    useState<ClientResultReleasePolicy>(
      initialTests[0]?.resultReleasePolicy ?? 'immediate_after_submission',
    );
  const [editRankingVisibility, setEditRankingVisibility] =
    useState<ClientRankingVisibility>(
      initialTests[0]?.rankingVisibility ?? 'public',
    );
  const [editSections, setEditSections] = useState<ClientTestSectionConfig[]>(
    initialTests[0]?.sections ?? [],
  );

  // Picker helper state per section
  const [pickerBankId, setPickerBankId] = useState<string>(
    initialBanks[0]?.id ?? '',
  );
  const [pickerQuestionId, setPickerQuestionId] = useState<string>(() => {
    const firstBankId = initialBanks[0]?.id;
    if (!firstBankId) return '';
    return initialQuestionsByBankId[firstBankId]?.[0]?.id ?? '';
  });
  const [pickerMarksOverride, setPickerMarksOverride] = useState<string>('');
  const [pickerNegativeOverride, setPickerNegativeOverride] =
    useState<string>('');

  const [editorActionError, setEditorActionError] = useState<string | null>(
    initialEditorError,
  );
  const [activePreview, setActivePreview] =
    useState<ClientCandidateSafeTestPreview | null>(initialPreview);
  const [previewError, setPreviewError] = useState<string | null>(
    initialPreviewError,
  );
  const [lastPreviewSnapshotId, setLastPreviewSnapshotId] = useState<string>(
    initialPreview?.snapshotId ??
      initialSnapshotsByTestId[initialTests[0]?.id ?? '']?.[0]?.id ??
      '',
  );

  function hydrateEditorFromTest(test: ClientTestDefinitionRecord) {
    setEditTitle(test.title);
    setEditDescription(test.description);
    setEditSubjectTag(test.subjectTag);
    setEditCategoryTag(test.categoryTag);
    setEditInstructions(test.instructions);
    setEditWaitingLobbyMessage(test.waitingLobbyMessage);
    setEditPreTestCountdownSeconds(String(test.preTestCountdownSeconds));
    setEditTimingMode(test.timingMode);
    setEditOverallDurationMinutes(String(test.overallDurationMinutes));
    setEditLateEntryPolicy(test.lateEntryPolicy);
    setEditGraceWindowMinutes(String(test.graceWindowMinutes));
    setEditMaxAttempts(String(test.maxAttempts));
    setEditOfficialRankingFirstAttemptOnly(
      test.officialRankingFirstAttemptOnly,
    );
    setEditVisibility(test.visibility);
    setEditMonetizationKind(test.monetizationKind);
    setEditEvaluationMode(test.evaluationMode);
    setEditResultReleasePolicy(test.resultReleasePolicy);
    setEditRankingVisibility(test.rankingVisibility);
    setEditSections(test.sections);
    setEditorActionError(null);
  }

  function handleSelectTest(test: ClientTestDefinitionRecord) {
    setSelectedTestId(test.id);
    setShowPublishConfirm(false);
    hydrateEditorFromTest(test);
  }

  const filteredTests = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return tests.filter((test) => {
      if (filterStatus !== 'all' && test.status !== filterStatus) {
        return false;
      }
      if (filterScope !== 'all' && test.workspaceScope !== filterScope) {
        return false;
      }
      if (q.length > 0) {
        const hay =
          `${test.title} ${test.description} ${test.subjectTag} ${test.categoryTag}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [tests, searchQuery, filterStatus, filterScope]);

  const snapshotsForSelectedTest = useMemo(() => {
    if (!selectedTestId) return [];
    return snapshotsByTestId[selectedTestId] ?? [];
  }, [snapshotsByTestId, selectedTestId]);

  const allQuestionsMap = useMemo(() => {
    const map = new Map<string, ClientQuestionRecord>();
    for (const list of Object.values(questionsByBankId)) {
      for (const q of list) {
        map.set(q.id, q);
      }
    }
    return map;
  }, [questionsByBankId]);

  function handleResetFilters() {
    setSearchQuery('');
    setFilterStatus('all');
    setFilterScope('all');
  }

  async function handleReloadWorkspace() {
    setIsLoadingTests(true);
    setErrorMessage(null);
    try {
      const response = await fetch('/api/workspace/assessments/tests', {
        method: 'GET',
        headers: { Accept: 'application/json' },
      });
      if (response.status === 503) {
        setPersistenceAvailable(false);
        return;
      }
      const data = (await response.json()) as {
        tests?: ClientTestDefinitionRecord[];
        snapshotsByTestId?: Record<string, ClientPublishedTestVersion[]>;
        error?: { message?: string };
      };
      if (!response.ok || !data.tests) {
        setErrorMessage(
          data.error?.message ?? 'Unable to load tests right now.',
        );
        return;
      }
      setPersistenceAvailable(true);
      setTests(data.tests);
      if (data.snapshotsByTestId) {
        setSnapshotsByTestId(data.snapshotsByTestId);
      }
      const stillExists = data.tests.some((t) => t.id === selectedTestId);
      if (!stillExists) {
        const first = data.tests[0];
        if (first) {
          setSelectedTestId(first.id);
          hydrateEditorFromTest(first);
        }
      }
    } catch {
      setErrorMessage('Network error while reloading Test Builder workspace.');
    } finally {
      setIsLoadingTests(false);
    }
  }

  async function handleBankSelectionChange(bankId: string) {
    setPickerBankId(bankId);
    const existingList = questionsByBankId[bankId];
    if (existingList) {
      setPickerQuestionId(existingList[0]?.id ?? '');
      return;
    }
    try {
      const response = await fetch(
        `/api/workspace/question-bank/questions?bankId=${encodeURIComponent(bankId)}`,
        {
          method: 'GET',
          headers: { Accept: 'application/json' },
        },
      );
      if (!response.ok) return;
      const data = (await response.json()) as {
        questions?: ClientQuestionRecord[];
      };
      const loaded = data.questions ?? [];
      setQuestionsByBankId((prev) => ({
        ...prev,
        [bankId]: loaded,
      }));
      setPickerQuestionId(loaded[0]?.id ?? '');
    } catch {
      // Ignore transient question list load error in picker
    }
  }

  async function handleCreateTestDraft(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setCreateActionError(null);

    const trimmedTitle = newTitle.trim();
    if (!trimmedTitle) {
      setCreateActionError('Test title is required.');
      return;
    }

    const overallDuration = Number.parseInt(newOverallDuration, 10);
    if (!Number.isFinite(overallDuration) || overallDuration <= 0) {
      setCreateActionError('Overall duration must be a positive integer.');
      return;
    }

    const sectionTimeLimit =
      newTimingMode === 'sectional' || newTimingMode === 'combined'
        ? Number.parseInt(newSectionTimeLimit, 10)
        : null;

    if (
      (newTimingMode === 'sectional' || newTimingMode === 'combined') &&
      (!sectionTimeLimit ||
        !Number.isFinite(sectionTimeLimit) ||
        sectionTimeLimit <= 0)
    ) {
      setCreateActionError(
        `Timing mode "${newTimingMode}" requires a positive sectional time limit in minutes.`,
      );
      return;
    }

    // Include initial question if available in the selected bank
    const initialQuestionRefs: ClientTestSectionQuestionRef[] = [];
    if (pickerBankId && pickerQuestionId) {
      initialQuestionRefs.push({
        bankId: pickerBankId,
        questionId: pickerQuestionId,
        mandatory: true,
      });
    }

    setIsCreatingTest(true);
    try {
      const response = await fetch('/api/workspace/assessments/tests', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          action: 'create',
          workspaceScope: newScope,
          tenantId: newScope === 'institution' ? activeTenantId : null,
          title: trimmedTitle,
          description: newDescription.trim(),
          subjectTag: newSubjectTag.trim() || 'general',
          categoryTag: newCategoryTag.trim() || 'general',
          timingMode: newTimingMode,
          overallDurationMinutes: overallDuration,
          visibility: newVisibility,
          monetizationKind: newMonetizationKind,
          sections: [
            {
              id: 'sec-1',
              title: newSectionTitle.trim() || 'Section 1',
              instructions:
                'Answer all mandatory questions carefully within the configured time limit.',
              order: 1,
              timeLimitMinutes: sectionTimeLimit,
              marksPerQuestionDefault: 4,
              negativeMarksDefault: 1,
              shuffleQuestions: false,
              shuffleOptions: false,
              allowRevisit: true,
              lockOnExit: false,
              questionRefs: initialQuestionRefs,
            },
          ],
        }),
      });

      const data = (await response.json()) as {
        test?: ClientTestDefinitionRecord;
        error?: { message?: string };
      };

      if (!response.ok || !data.test) {
        setCreateActionError(
          data.error?.message ?? 'Could not create test draft.',
        );
        return;
      }

      const createdTest = data.test;
      setTests((prev) => [createdTest, ...prev]);
      setSnapshotsByTestId((prev) => ({
        ...prev,
        [createdTest.id]: [],
      }));
      setSelectedTestId(createdTest.id);
      hydrateEditorFromTest(createdTest);
      setNewTitle('');
      setNewDescription('');
      setIsCreateDrawerOpen(false);
      pushToast({
        title: 'Test draft created',
        description: `"${createdTest.title}" is ready for section & question configuration.`,
        variant: 'success',
      });
    } catch {
      setCreateActionError('Network error while creating test draft.');
    } finally {
      setIsCreatingTest(false);
    }
  }

  function handleAddSection() {
    const nextIndex = editSections.length + 1;
    const defaultTimer =
      editTimingMode === 'sectional' || editTimingMode === 'combined'
        ? 20
        : null;
    const newSec: ClientTestSectionConfig = {
      id: `sec-${Date.now()}-${nextIndex}`,
      title: `Section ${nextIndex}`,
      instructions: 'Complete the questions in this section.',
      order: nextIndex,
      questionRefs: [],
      timeLimitMinutes: defaultTimer,
      marksPerQuestionDefault: 4,
      negativeMarksDefault: 1,
      shuffleQuestions: false,
      shuffleOptions: false,
      allowRevisit: true,
      lockOnExit: false,
    };
    setEditSections((prev) => [...prev, newSec]);
  }

  function handleRemoveSection(sectionId: string) {
    if (editSections.length <= 1) {
      setEditorActionError('A test must contain at least one section.');
      return;
    }
    setEditSections((prev) =>
      prev
        .filter((s) => s.id !== sectionId)
        .map((s, idx) => ({ ...s, order: idx + 1 })),
    );
  }

  function handleUpdateSectionField(
    sectionId: string,
    patch: Partial<ClientTestSectionConfig>,
  ) {
    setEditSections((prev) =>
      prev.map((sec) => (sec.id === sectionId ? { ...sec, ...patch } : sec)),
    );
  }

  function handleAddQuestionToSection(sectionId: string) {
    if (!pickerBankId || !pickerQuestionId) {
      setEditorActionError(
        'Select a Question Bank and question item before adding to a section.',
      );
      return;
    }

    const parsedMarks =
      pickerMarksOverride.trim().length > 0
        ? Number.parseFloat(pickerMarksOverride)
        : null;
    const parsedNeg =
      pickerNegativeOverride.trim().length > 0
        ? Number.parseFloat(pickerNegativeOverride)
        : null;

    setEditSections((prev) =>
      prev.map((sec) => {
        if (sec.id !== sectionId) return sec;
        const alreadyExists = sec.questionRefs.some(
          (r) =>
            r.bankId === pickerBankId && r.questionId === pickerQuestionId,
        );
        if (alreadyExists) return sec;
        const nextRef: ClientTestSectionQuestionRef = {
          bankId: pickerBankId,
          questionId: pickerQuestionId,
          mandatory: true,
          ...(parsedMarks !== null && Number.isFinite(parsedMarks)
            ? { marksOverride: parsedMarks }
            : {}),
          ...(parsedNeg !== null && Number.isFinite(parsedNeg)
            ? { negativeMarksOverride: parsedNeg }
            : {}),
        };
        return {
          ...sec,
          questionRefs: [...sec.questionRefs, nextRef],
        };
      }),
    );
    setPickerMarksOverride('');
    setPickerNegativeOverride('');
    setEditorActionError(null);
  }

  function handleRemoveQuestionFromSection(
    sectionId: string,
    questionId: string,
  ) {
    setEditSections((prev) =>
      prev.map((sec) =>
        sec.id === sectionId
          ? {
              ...sec,
              questionRefs: sec.questionRefs.filter(
                (q) => q.questionId !== questionId,
              ),
            }
          : sec,
      ),
    );
  }

  async function handleSaveDraftConfiguration() {
    if (!selectedTest) return;
    setEditorActionError(null);

    const parsedDuration = Number.parseInt(editOverallDurationMinutes, 10);
    if (!Number.isFinite(parsedDuration) || parsedDuration <= 0) {
      setEditorActionError(
        'Overall duration minutes must be a positive integer.',
      );
      return;
    }

    setIsSavingDraft(true);
    try {
      const response = await fetch('/api/workspace/assessments/tests', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          action: 'update',
          testId: selectedTest.id,
          title: editTitle.trim(),
          description: editDescription.trim(),
          subjectTag: editSubjectTag.trim(),
          categoryTag: editCategoryTag.trim(),
          instructions: editInstructions.trim(),
          waitingLobbyMessage: editWaitingLobbyMessage.trim(),
          preTestCountdownSeconds:
            Number.parseInt(editPreTestCountdownSeconds, 10) || 0,
          timingMode: editTimingMode,
          overallDurationMinutes: parsedDuration,
          lateEntryPolicy: editLateEntryPolicy,
          graceWindowMinutes:
            Number.parseInt(editGraceWindowMinutes, 10) || 0,
          maxAttempts: Math.max(1, Number.parseInt(editMaxAttempts, 10) || 1),
          officialRankingFirstAttemptOnly: editOfficialRankingFirstAttemptOnly,
          visibility: editVisibility,
          monetizationKind: editMonetizationKind,
          evaluationMode: editEvaluationMode,
          resultReleasePolicy: editResultReleasePolicy,
          rankingVisibility: editRankingVisibility,
          sections: editSections,
        }),
      });

      const data = (await response.json()) as {
        test?: ClientTestDefinitionRecord;
        error?: { message?: string };
      };

      if (!response.ok || !data.test) {
        setEditorActionError(
          data.error?.message ?? 'Could not save test draft changes.',
        );
        return;
      }

      const updatedTest = data.test;
      setTests((prev) =>
        prev.map((t) => (t.id === updatedTest.id ? updatedTest : t)),
      );
      hydrateEditorFromTest(updatedTest);
      pushToast({
        title: 'Test draft saved',
        description:
          'Draft configuration updated. Previously published snapshots remain immutable.',
        variant: 'success',
      });
    } catch {
      setEditorActionError('Network error while saving test draft.');
    } finally {
      setIsSavingDraft(false);
    }
  }

  async function handlePublishSnapshot() {
    if (!selectedTest) return;
    setEditorActionError(null);
    setIsPublishing(true);

    try {
      const response = await fetch('/api/workspace/assessments/tests', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          action: 'publish',
          testId: selectedTest.id,
        }),
      });

      const data = (await response.json()) as {
        snapshot?: ClientPublishedTestVersion;
        test?: ClientTestDefinitionRecord;
        error?: { message?: string };
      };

      if (!response.ok || !data.snapshot) {
        setEditorActionError(
          data.error?.message ??
            'Unable to publish immutable snapshot. Ensure at least one valid question is assigned.',
        );
        return;
      }

      const publishedSnapshot = data.snapshot;
      const updatedTest = data.test;
      if (updatedTest) {
        setTests((prev) =>
          prev.map((t) => (t.id === updatedTest.id ? updatedTest : t)),
        );
        hydrateEditorFromTest(updatedTest);
      }
      setSnapshotsByTestId((prev) => {
        const currentList = prev[selectedTest.id] ?? [];
        return {
          ...prev,
          [selectedTest.id]: [publishedSnapshot, ...currentList],
        };
      });

      setShowPublishConfirm(false);
      pushToast({
        title: `Published Snapshot v${publishedSnapshot.versionNumber}`,
        description: `Frozen ${publishedSnapshot.totalQuestions} question(s) (${publishedSnapshot.totalMarks} marks) in ${publishedSnapshot.id}.`,
        variant: 'success',
      });

      setActiveEditorTab('preview');
      await handleLoadCandidateSafePreview(publishedSnapshot.id);
    } catch {
      setEditorActionError('Network error while publishing test snapshot.');
    } finally {
      setIsPublishing(false);
    }
  }

  async function handleLoadCandidateSafePreview(snapshotId: string) {
    if (snapshotId) {
      setLastPreviewSnapshotId(snapshotId);
    }
    setPreviewError(null);
    setIsLoadingPreview(true);
    try {
      const response = await fetch(
        `/api/workspace/assessments/preview?snapshotId=${encodeURIComponent(snapshotId)}`,
        {
          method: 'GET',
          headers: { Accept: 'application/json' },
        },
      );

      const data = (await response.json()) as {
        preview?: ClientCandidateSafeTestPreview;
        error?: { message?: string; reasonCode?: string };
      };

      if (!response.ok || !data.preview) {
        setPreviewError(
          data.error?.message ??
            'Could not load candidate-safe preview for this snapshot.',
        );
        return;
      }

      setActivePreview(data.preview);
    } catch {
      setPreviewError('Network error while loading candidate-safe preview.');
    } finally {
      setIsLoadingPreview(false);
    }
  }

  if (!persistenceAvailable) {
    return (
      <div className="mx-auto w-full max-w-6xl space-y-6 px-4 py-6 sm:px-6 sm:py-8">
        <StateSurface
          variant="error"
          title="Assessment persistence is not configured"
          description="Test Builder & Immutable Snapshot storage is unavailable in this environment. Configure Firestore or test memory repositories to author and publish tests."
          actionLabel="Retry connection"
          onAction={() => void handleReloadWorkspace()}
        />
      </div>
    );
  }

  const publishedTestsCount = tests.filter(
    (t) => t.status === 'published',
  ).length;
  const totalSnapshotsCount = Object.values(snapshotsByTestId).reduce(
    (sum, list) => sum + list.length,
    0,
  );

  const editorTabs: TabItem[] = selectedTest
    ? [
        {
          id: 'sections',
          label: `Sections & Rules (${editSections.length})`,
          content: (
            <div className="space-y-6">
              {/* Core Metadata & Timing Policy Grid */}
              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
                <Input
                  label="Test Title"
                  value={editTitle}
                  onChange={(e) => setEditTitle(e.target.value)}
                />
                <Select
                  label="Timing Mode"
                  value={editTimingMode}
                  onChange={(e) =>
                    setEditTimingMode(e.target.value as ClientTestTimingMode)
                  }
                  options={Object.entries(CLIENT_TEST_TIMING_MODE_LABELS).map(
                    ([value, label]) => ({ value, label }),
                  )}
                />
                <Input
                  label="Overall Duration (Minutes)"
                  type="number"
                  min={1}
                  max={720}
                  value={editOverallDurationMinutes}
                  onChange={(e) =>
                    setEditOverallDurationMinutes(e.target.value)
                  }
                />
                <Select
                  label="Discoverability (Visibility)"
                  value={editVisibility}
                  onChange={(e) =>
                    setEditVisibility(e.target.value as ClientTestVisibility)
                  }
                  options={Object.entries(CLIENT_TEST_VISIBILITY_LABELS).map(
                    ([value, label]) => ({ value, label }),
                  )}
                />
                <Select
                  label="Access Monetisation"
                  value={editMonetizationKind}
                  onChange={(e) =>
                    setEditMonetizationKind(
                      e.target.value as ClientTestMonetizationKind,
                    )
                  }
                  options={Object.entries(CLIENT_TEST_MONETIZATION_LABELS).map(
                    ([value, label]) => ({ value, label }),
                  )}
                />
                <Select
                  label="Evaluation Mode"
                  value={editEvaluationMode}
                  onChange={(e) =>
                    setEditEvaluationMode(
                      e.target.value as ClientTestEvaluationMode,
                    )
                  }
                  options={Object.entries(
                    CLIENT_TEST_EVALUATION_MODE_LABELS,
                  ).map(([value, label]) => ({ value, label }))}
                />
                <Select
                  label="Result Release Policy"
                  value={editResultReleasePolicy}
                  onChange={(e) =>
                    setEditResultReleasePolicy(
                      e.target.value as ClientResultReleasePolicy,
                    )
                  }
                  options={Object.entries(
                    CLIENT_RESULT_RELEASE_POLICY_LABELS,
                  ).map(([value, label]) => ({ value, label }))}
                />
                <Select
                  label="Ranking Visibility"
                  value={editRankingVisibility}
                  onChange={(e) =>
                    setEditRankingVisibility(
                      e.target.value as ClientRankingVisibility,
                    )
                  }
                  options={Object.entries(
                    CLIENT_RANKING_VISIBILITY_LABELS,
                  ).map(([value, label]) => ({ value, label }))}
                />
                <Select
                  label="Late Entry Policy"
                  value={editLateEntryPolicy}
                  onChange={(e) =>
                    setEditLateEntryPolicy(
                      e.target.value as ClientLateEntryPolicy,
                    )
                  }
                  options={Object.entries(CLIENT_LATE_ENTRY_POLICY_LABELS).map(
                    ([value, label]) => ({ value, label }),
                  )}
                />
                <Input
                  label="Pre-Test Lobby Countdown (Sec)"
                  type="number"
                  min={0}
                  max={3600}
                  value={editPreTestCountdownSeconds}
                  onChange={(e) =>
                    setEditPreTestCountdownSeconds(e.target.value)
                  }
                />
                <Input
                  label="Max Attempts Allowed"
                  type="number"
                  min={1}
                  max={100}
                  value={editMaxAttempts}
                  onChange={(e) => setEditMaxAttempts(e.target.value)}
                />
                <Input
                  label="Grace Window (Minutes)"
                  type="number"
                  min={0}
                  max={180}
                  value={editGraceWindowMinutes}
                  onChange={(e) => setEditGraceWindowMinutes(e.target.value)}
                />
              </div>

              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                <Textarea
                  label="Candidate Instructions"
                  rows={2}
                  value={editInstructions}
                  onChange={(e) => setEditInstructions(e.target.value)}
                  placeholder="Instructions displayed in the pre-test lobby and during the attempt."
                />
                <Textarea
                  label="Waiting Lobby Message"
                  rows={2}
                  value={editWaitingLobbyMessage}
                  onChange={(e) => setEditWaitingLobbyMessage(e.target.value)}
                  placeholder="Message displayed while candidates wait for the countdown to complete."
                />
              </div>

              <div className="flex items-center gap-2.5 rounded-[var(--radius-md)] border border-[var(--color-border)] bg-[var(--color-surface-raised)] p-3">
                <input
                  id="official-ranking-first-attempt-checkbox"
                  type="checkbox"
                  checked={editOfficialRankingFirstAttemptOnly}
                  onChange={(e) =>
                    setEditOfficialRankingFirstAttemptOnly(e.target.checked)
                  }
                  className="h-4 w-4 rounded border-[var(--color-border)] accent-[var(--color-brand-primary)]"
                />
                <label
                  htmlFor="official-ranking-first-attempt-checkbox"
                  className="text-xs font-medium text-[var(--color-text)]"
                >
                  First eligible attempt governs official rankings; later
                  attempts remain available for personal practice (Master
                  Blueprint §4 / §14)
                </label>
              </div>

              {/* Configurable Sections Editor */}
              <div className="space-y-4 border-t border-[var(--color-divider)] pt-4">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <h3 className="text-base font-semibold text-[var(--color-text)]">
                      Configurable Test Sections ({editSections.length})
                    </h3>
                    <p className="text-xs text-[var(--color-text-muted)]">
                      Configure sectional time limits, shuffle rules, revisit
                      locks, and Question Bank references with optional scoring
                      overrides.
                    </p>
                  </div>
                  <Button
                    variant="secondary"
                    size="sm"
                    onClick={handleAddSection}
                  >
                    <Plus className="h-4 w-4 shrink-0" aria-hidden="true" />
                    <span>Add Section</span>
                  </Button>
                </div>

                {/* Question Picker Bar */}
                <div className="space-y-3 rounded-[var(--radius-md)] border border-[var(--color-border)] bg-[var(--color-surface-raised)] p-3.5">
                  <div className="text-xs font-semibold text-[var(--color-text)]">
                    Question Bank Picker (Select an item below, then click
                    &ldquo;Add Selected Question&rdquo; on any section)
                  </div>
                  {availableBanks.length === 0 ? (
                    <div className="space-y-2">
                      <StateSurface
                        variant="empty"
                        title="No accessible Question Banks available"
                        description="Create or import reusable questions in the Question Bank workspace before assigning questions to test sections."
                      />
                      <div className="flex items-center justify-end">
                        <a
                          href="/app/question-bank"
                          className="inline-flex min-h-11 items-center rounded-[var(--radius-md)] border border-[var(--color-border)] bg-[var(--color-brand-primary-subtle)] px-3.5 py-2 text-xs font-semibold text-[var(--color-brand-primary-ink)] transition-colors hover:bg-[var(--color-surface)]"
                        >
                          Open Question Bank (/app/question-bank)
                        </a>
                      </div>
                    </div>
                  ) : (
                    <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
                      <Select
                        label="Question Bank"
                        value={pickerBankId}
                        onChange={(e) =>
                          void handleBankSelectionChange(e.target.value)
                        }
                        options={availableBanks.map((bank) => ({
                          value: bank.id,
                          label: `${bank.title} (${bank.scope})`,
                        }))}
                      />
                      <Select
                        label="Question Item"
                        value={pickerQuestionId}
                        onChange={(e) => setPickerQuestionId(e.target.value)}
                        options={
                          (questionsByBankId[pickerBankId] ?? []).length > 0
                            ? (questionsByBankId[pickerBankId] ?? []).map(
                                (q) => ({
                                  value: q.id,
                                  label: `[v${q.versionNumber} · ${q.marks}m] ${q.stemRichText.slice(0, 55)}`,
                                }),
                              )
                            : [
                                {
                                  value: '',
                                  label: 'No questions in this bank',
                                },
                              ]
                        }
                      />
                      <Input
                        label="Marks Override (Optional)"
                        type="number"
                        min={0.5}
                        step="0.5"
                        value={pickerMarksOverride}
                        onChange={(e) =>
                          setPickerMarksOverride(e.target.value)
                        }
                        placeholder="Default from question"
                      />
                      <Input
                        label="Negative Marks Override"
                        type="number"
                        min={0}
                        step="0.25"
                        value={pickerNegativeOverride}
                        onChange={(e) =>
                          setPickerNegativeOverride(e.target.value)
                        }
                        placeholder="Default from question"
                      />
                    </div>
                  )}
                </div>

                {/* Section Cards */}
                <div className="space-y-4">
                  {editSections.map((section, idx) => (
                    <div
                      key={section.id}
                      className="space-y-4 rounded-[var(--radius-md)] border border-[var(--color-border)] bg-[var(--color-surface-raised)] p-4"
                    >
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="rounded-[var(--radius-sm)] bg-[var(--color-brand-primary-subtle)] px-2 py-0.5 text-xs font-bold text-[var(--color-brand-primary-ink)]">
                            Section {idx + 1}
                          </span>
                          <span className="text-sm font-semibold text-[var(--color-text)]">
                            {section.title}
                          </span>
                          <span className="text-xs text-[var(--color-text-muted)]">
                            ({section.questionRefs.length} question
                            {section.questionRefs.length === 1 ? '' : 's'})
                          </span>
                        </div>
                        <div className="flex flex-wrap items-center gap-2">
                          <Button
                            variant="secondary"
                            size="sm"
                            onClick={() =>
                              handleAddQuestionToSection(section.id)
                            }
                            disabled={!pickerBankId || !pickerQuestionId}
                          >
                            <Plus className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                            <span>Add Selected Question</span>
                          </Button>
                          {editSections.length > 1 ? (
                            <Button
                              variant="ghost"
                              size="sm"
                              onClick={() => handleRemoveSection(section.id)}
                            >
                              <Trash2
                                className="h-3.5 w-3.5 shrink-0"
                                aria-hidden="true"
                              />
                              <span>Remove Section</span>
                            </Button>
                          ) : null}
                        </div>
                      </div>

                      <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
                        <Input
                          label="Section Title"
                          value={section.title}
                          onChange={(e) =>
                            handleUpdateSectionField(section.id, {
                              title: e.target.value,
                            })
                          }
                        />
                        <Input
                          label={
                            editTimingMode === 'sectional' ||
                            editTimingMode === 'combined'
                              ? 'Section Time Limit (Min · Required)'
                              : 'Section Time Limit (Min · Optional)'
                          }
                          type="number"
                          min={1}
                          max={600}
                          value={
                            section.timeLimitMinutes !== null
                              ? String(section.timeLimitMinutes)
                              : ''
                          }
                          onChange={(e) => {
                            const raw = e.target.value.trim();
                            handleUpdateSectionField(section.id, {
                              timeLimitMinutes:
                                raw.length > 0
                                  ? Number.parseInt(raw, 10) || null
                                  : null,
                            });
                          }}
                          placeholder="No section timer"
                        />
                        <Input
                          label="Section Instructions"
                          value={section.instructions}
                          onChange={(e) =>
                            handleUpdateSectionField(section.id, {
                              instructions: e.target.value,
                            })
                          }
                        />
                      </div>

                      {/* Section Behavior Toggles */}
                      <div className="flex flex-wrap items-center gap-4 text-xs text-[var(--color-text-muted)]">
                        <label className="inline-flex min-h-9 items-center gap-1.5">
                          <input
                            type="checkbox"
                            checked={section.shuffleQuestions}
                            onChange={(e) =>
                              handleUpdateSectionField(section.id, {
                                shuffleQuestions: e.target.checked,
                              })
                            }
                            className="h-4 w-4 accent-[var(--color-brand-primary)]"
                          />
                          <span>Shuffle Questions</span>
                        </label>
                        <label className="inline-flex min-h-9 items-center gap-1.5">
                          <input
                            type="checkbox"
                            checked={section.shuffleOptions}
                            onChange={(e) =>
                              handleUpdateSectionField(section.id, {
                                shuffleOptions: e.target.checked,
                              })
                            }
                            className="h-4 w-4 accent-[var(--color-brand-primary)]"
                          />
                          <span>Shuffle Options</span>
                        </label>
                        <label className="inline-flex min-h-9 items-center gap-1.5">
                          <input
                            type="checkbox"
                            checked={section.allowRevisit}
                            onChange={(e) =>
                              handleUpdateSectionField(section.id, {
                                allowRevisit: e.target.checked,
                              })
                            }
                            className="h-4 w-4 accent-[var(--color-brand-primary)]"
                          />
                          <span>Allow Revisit</span>
                        </label>
                        <label className="inline-flex min-h-9 items-center gap-1.5">
                          <input
                            type="checkbox"
                            checked={section.lockOnExit}
                            onChange={(e) =>
                              handleUpdateSectionField(section.id, {
                                lockOnExit: e.target.checked,
                              })
                            }
                            className="h-4 w-4 accent-[var(--color-brand-primary)]"
                          />
                          <span>Lock Section on Exit</span>
                        </label>
                      </div>

                      {/* Referenced Questions List */}
                      {section.questionRefs.length === 0 ? (
                        <div className="rounded-[var(--radius-md)] border border-dashed border-[var(--color-border)] p-3 text-xs text-[var(--color-text-muted)]">
                          No questions assigned to this section yet. Select a
                          question in the picker above and click &ldquo;Add
                          Selected Question&rdquo;.
                        </div>
                      ) : (
                        <ul className="divide-y divide-[var(--color-divider)] rounded-[var(--radius-md)] border border-[var(--color-border)] bg-[var(--color-surface)]">
                          {section.questionRefs.map((qRef, qIdx) => {
                            const resolvedQ = allQuestionsMap.get(
                              qRef.questionId,
                            );
                            return (
                              <li
                                key={`${qRef.bankId}-${qRef.questionId}`}
                                className="flex flex-wrap items-center justify-between gap-2 p-3 text-xs"
                              >
                                <div className="space-y-0.5">
                                  <div className="font-medium text-[var(--color-text)]">
                                    Q{qIdx + 1}:{' '}
                                    {resolvedQ
                                      ? resolvedQ.stemRichText
                                      : `Question ID: ${qRef.questionId} (Bank: ${qRef.bankId})`}
                                  </div>
                                  <div className="flex flex-wrap items-center gap-2 text-[var(--color-text-muted)]">
                                    <span>
                                      Source Version:{' '}
                                      {resolvedQ
                                        ? `v${resolvedQ.versionNumber}`
                                        : 'latest'}
                                    </span>
                                    <span>·</span>
                                    <span>
                                      Marks:{' '}
                                      {qRef.marksOverride ??
                                        resolvedQ?.marks ??
                                        section.marksPerQuestionDefault}
                                    </span>
                                    <span>·</span>
                                    <span>
                                      Negative:{' '}
                                      {qRef.negativeMarksOverride ??
                                        resolvedQ?.negativeMarks ??
                                        section.negativeMarksDefault}
                                    </span>
                                    <span>·</span>
                                    <span>
                                      {qRef.mandatory
                                        ? 'Mandatory'
                                        : 'Optional'}
                                    </span>
                                  </div>
                                </div>
                                <Button
                                  variant="ghost"
                                  size="sm"
                                  onClick={() =>
                                    handleRemoveQuestionFromSection(
                                      section.id,
                                      qRef.questionId,
                                    )
                                  }
                                >
                                  Remove
                                </Button>
                              </li>
                            );
                          })}
                        </ul>
                      )}
                    </div>
                  ))}
                </div>
              </div>
            </div>
          ),
        },
        {
          id: 'snapshots',
          label: `Immutable Snapshot History (${snapshotsForSelectedTest.length})`,
          content: (
            <div className="space-y-4">
              <p className="text-xs text-[var(--color-text-muted)]">
                Each published version freezes an append-only locked test version
                containing deep-frozen question stems, options, answer keys,
                rubrics, and timing configuration.
              </p>

              {snapshotsForSelectedTest.length === 0 ? (
                <StateSurface
                  variant="empty"
                  title="No published snapshots yet"
                  description="Assign at least one question to a section, save your draft, and click Publish Immutable Snapshot to freeze v1."
                />
              ) : (
                <ul
                  className="space-y-3"
                  aria-label="Published test snapshots"
                >
                  {snapshotsForSelectedTest.map((snap) => (
                    <li
                      key={snap.id}
                      className="space-y-2 rounded-[var(--radius-md)] border border-[var(--color-border)] bg-[var(--color-surface-raised)] p-4"
                    >
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="inline-flex items-center gap-1 rounded-[var(--radius-sm)] border border-[var(--color-border)] bg-[var(--color-brand-primary-subtle)] px-2.5 py-0.5 text-xs font-bold text-[var(--color-brand-primary-ink)]">
                            <CheckCircle2
                              className="h-3.5 w-3.5"
                              aria-hidden="true"
                            />
                            <span>
                              Snapshot v{snap.versionNumber} ({snap.id})
                            </span>
                          </span>
                          <span className="text-xs font-semibold text-[var(--color-text)]">
                            {snap.title}
                          </span>
                        </div>
                        <Button
                          variant="secondary"
                          size="sm"
                          onClick={() => {
                            setActiveEditorTab('preview');
                            void handleLoadCandidateSafePreview(snap.id);
                          }}
                          disabled={isLoadingPreview}
                        >
                          <Eye
                            className="h-3.5 w-3.5 shrink-0"
                            aria-hidden="true"
                          />
                          <span>Load Candidate-Safe Preview</span>
                        </Button>
                      </div>

                      <div className="flex flex-wrap items-center gap-3 text-xs text-[var(--color-text-muted)]">
                        <span>
                          Questions: <strong className="text-[var(--color-text)]">{snap.totalQuestions}</strong>
                        </span>
                        <span>·</span>
                        <span>
                          Total Marks: <strong className="text-[var(--color-text)]">{snap.totalMarks}</strong>
                        </span>
                        <span>·</span>
                        <span>
                          Timing:{' '}
                          <strong className="text-[var(--color-text)]">
                            {CLIENT_TEST_TIMING_MODE_LABELS[snap.timingMode]} (
                            {snap.overallDurationMinutes} min)
                          </strong>
                        </span>
                        <span>·</span>
                        <span>
                          Published:{' '}
                          {Number.isNaN(new Date(snap.publishedAt).getTime())
                            ? snap.publishedAt
                            : `${new Date(snap.publishedAt).toISOString().slice(0, 16).replace('T', ' ')} UTC`}
                        </span>
                      </div>
                    </li>
                  ))}
                </ul>
              )}
            </div>
          ),
        },
        {
          id: 'preview',
          label: 'Candidate-Safe Preview',
          content: (
            <div className="space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[var(--color-divider)] pb-3">
                <div>
                  <span className="inline-flex items-center gap-1 rounded-[var(--radius-sm)] border border-[var(--color-success)] bg-[var(--color-success-subtle)] px-2.5 py-0.5 text-xs font-semibold text-[var(--color-success-ink)]">
                    <ShieldCheck
                      className="h-3.5 w-3.5 shrink-0"
                      aria-hidden="true"
                    />
                    <span>
                      Candidate-Safe Preview · Answer Keys, Rubrics &amp;
                      Explanations Stripped Pre-Release
                    </span>
                  </span>
                  <h3 className="mt-2 text-base font-bold text-[var(--color-text)]">
                    Pre-Release Candidate Lobby &amp; Section Preview
                  </h3>
                </div>
              </div>

              {previewError ? (
                <StateSurface
                  variant="error"
                  title="Candidate-Safe Preview Unavailable"
                  description={previewError}
                  actionLabel="Retry preview"
                  onAction={() =>
                    void handleLoadCandidateSafePreview(
                      lastPreviewSnapshotId ||
                        snapshotsForSelectedTest[0]?.id ||
                        '',
                    )
                  }
                />
              ) : isLoadingPreview ? (
                <SkeletonCard />
              ) : !activePreview ? (
                <StateSurface
                  variant="empty"
                  title="No snapshot loaded in Candidate-Safe Preview"
                  description="Publish a snapshot or click Load Candidate-Safe Preview in Immutable Snapshot History to inspect the sanitized candidate view."
                />
              ) : (
                <div className="space-y-4">
                  <div className="space-y-2 rounded-[var(--radius-md)] border border-[var(--color-border)] bg-[var(--color-surface-raised)] p-4">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <h4 className="text-base font-bold text-[var(--color-text)]">
                        {activePreview.title} (v{activePreview.versionNumber})
                      </h4>
                      <span className="inline-flex items-center gap-1 text-xs font-semibold text-[var(--color-text-muted)]">
                        <Clock className="h-3.5 w-3.5" aria-hidden="true" />
                        <span>
                          {activePreview.overallDurationMinutes} min ·{' '}
                          {activePreview.totalMarks} marks ·{' '}
                          {activePreview.totalQuestions} question(s)
                        </span>
                      </span>
                    </div>
                    {activePreview.waitingLobbyMessage ? (
                      <p className="text-xs text-[var(--color-text-muted)]">
                        <strong className="text-[var(--color-text)]">
                          Waiting Lobby:
                        </strong>{' '}
                        {activePreview.waitingLobbyMessage} (Countdown:{' '}
                        {activePreview.preTestCountdownSeconds}s)
                      </p>
                    ) : null}
                    {activePreview.instructions ? (
                      <p className="text-xs text-[var(--color-text-muted)]">
                        <strong className="text-[var(--color-text)]">
                          Instructions:
                        </strong>{' '}
                        {activePreview.instructions}
                      </p>
                    ) : null}
                    <p className="text-xs text-[var(--color-text-muted)]">
                      Official Ranking Policy:{' '}
                      {activePreview.officialRankingFirstAttemptOnly
                        ? 'First eligible attempt governs official leaderboard rankings; subsequent attempts up to maxAttempts remain available for personal practice.'
                        : 'Best attempt governs rankings.'}{' '}
                      · Max Attempts: {activePreview.maxAttempts}
                    </p>
                  </div>

                  {activePreview.sections.map((sec) => (
                    <div
                      key={sec.id}
                      className="space-y-3 rounded-[var(--radius-md)] border border-[var(--color-border)] bg-[var(--color-surface)] p-4"
                    >
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <h4 className="text-sm font-bold text-[var(--color-text)]">
                          Section {sec.order}: {sec.title}
                        </h4>
                        <span className="text-xs text-[var(--color-text-muted)]">
                          {sec.timeLimitMinutes
                            ? `Section Timer: ${sec.timeLimitMinutes} min`
                            : 'Uses Overall Test Timer'}
                        </span>
                      </div>
                      {sec.instructions ? (
                        <p className="text-xs text-[var(--color-text-muted)]">
                          {sec.instructions}
                        </p>
                      ) : null}

                      <ol className="space-y-3">
                        {sec.questions.map((q, qIdx) => (
                          <li
                            key={q.snapshotId}
                            className="space-y-2 rounded-[var(--radius-md)] border border-[var(--color-border)] bg-[var(--color-surface-raised)] p-3"
                          >
                            <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                              <span className="font-semibold text-[var(--color-text)]">
                                Question {qIdx + 1} (Source v
                                {q.sourceVersionNumber})
                              </span>
                              <span className="text-[var(--color-text-muted)]">
                                +{q.marks} / -{q.negativeMarks} marks ·{' '}
                                {q.mandatory ? 'Mandatory' : 'Optional'}
                              </span>
                            </div>
                            {q.passageText ? (
                              <blockquote className="rounded-[var(--radius-sm)] border-l-2 border-[var(--color-brand-primary)] bg-[var(--color-surface)] p-2 text-xs text-[var(--color-text-muted)]">
                                {q.passageText}
                              </blockquote>
                            ) : null}
                            <p className="text-sm text-[var(--color-text)]">
                              {q.stemRichText}
                            </p>
                            {q.options.length > 0 ? (
                              <ul className="grid grid-cols-1 gap-1.5 sm:grid-cols-2">
                                {q.options.map((opt) => (
                                  <li
                                    key={opt.id}
                                    className="rounded-[var(--radius-sm)] border border-[var(--color-border)] bg-[var(--color-surface)] px-2.5 py-1.5 text-xs text-[var(--color-text)]"
                                  >
                                    <strong>{opt.label}.</strong> {opt.text}
                                    {opt.matchTarget
                                      ? ` → ${opt.matchTarget}`
                                      : ''}
                                  </li>
                                ))}
                              </ul>
                            ) : null}
                          </li>
                        ))}
                      </ol>
                    </div>
                  ))}
                </div>
              )}
            </div>
          ),
        },
      ]
    : [];

  return (
    <div className="mx-auto w-full max-w-6xl space-y-6 px-4 py-6 sm:px-6 sm:py-8">
      <WorkspacePageHeader
        groupLabel="Assessments & Mastery"
        title="Test Builder & Immutable Snapshots"
        subtitle="Assemble personal, institutional, or public assessments from Question Banks. Publishing locks questions, timers, and grading rules for each test version while keeping answer keys sealed until release."
        infoPopover={{
          label: 'Published versions stay locked',
          title: 'How published test versions work',
          children:
            'Publishing a test creates a locked version of all questions, timers, and rubrics so ongoing exams are never affected by later draft edits. Answer keys remain sealed from candidates until results are released.',
        }}
        badges={
          <>
            <span className="inline-flex items-center gap-1 rounded-[var(--radius-sm)] border border-[var(--color-border)] bg-[var(--color-surface-raised)] px-2.5 py-0.5 text-xs font-medium text-[var(--color-text)]">
              <Lock className="h-3 w-3 shrink-0" aria-hidden="true" />
              <span>Version-Locked Exam Papers</span>
            </span>
            <span className="inline-flex items-center gap-1 rounded-[var(--radius-sm)] border border-[var(--color-border)] bg-[var(--color-success-subtle)] px-2.5 py-0.5 text-xs font-medium text-[var(--color-success-ink)]">
              <ShieldCheck className="h-3 w-3 shrink-0" aria-hidden="true" />
              <span>Keys Stripped Pre-Release</span>
            </span>
          </>
        }
        actions={
          <Button
            variant="primary"
            size="sm"
            onClick={() => setIsCreateDrawerOpen(true)}
          >
            <Plus className="h-4 w-4 shrink-0" aria-hidden="true" />
            <span>New Test Draft</span>
          </Button>
        }
        secondaryActions={[
          {
            id: 'refresh-tests',
            label: isLoadingTests ? 'Refreshing…' : 'Refresh Tests',
            onSelect: () => void handleReloadWorkspace(),
          },
          {
            id: 'open-question-bank',
            label: 'Question Bank',
            href: '/app/question-bank',
          },
          {
            id: 'open-exams',
            label: 'Exams & Practice',
            href: '/app/exams',
          },
        ]}
      />

      {/* Crisp KPI Strip */}
      <section
        aria-label="Test builder overview"
        className="grid grid-cols-1 gap-4 sm:grid-cols-3"
      >
        <MetricStatTile
          label="Authored Tests"
          value={tests.length}
          caption="Draft, published & archived definitions"
          icon={<WorkspaceIcon id="sliders" />}
          tone="primary"
        />
        <MetricStatTile
          label="Published Tests"
          value={publishedTestsCount}
          caption="Active tests accepting lobby entry"
          icon={<WorkspaceIcon id="timer" />}
          tone="success"
        />
        <MetricStatTile
          label="Frozen Snapshots"
          value={totalSnapshotsCount}
          caption="Immutable write-once test versions"
          icon={<WorkspaceIcon id="shield" />}
          tone="secondary"
        />
      </section>

      {errorMessage ? (
        <StateSurface
          variant="error"
          title="Unable to load Test Builder workspace"
          description={errorMessage}
          actionLabel="Retry refresh"
          onAction={() => void handleReloadWorkspace()}
        />
      ) : null}

      {createActionError ? (
        <div
          role="alert"
          className="flex flex-wrap items-center justify-between gap-3 rounded-[var(--radius-md)] border border-[var(--color-danger)] bg-[var(--color-danger-subtle)] p-3.5 text-xs text-[var(--color-danger-ink)]"
        >
          <div className="flex items-start gap-2">
            <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
            <span>{createActionError}</span>
          </div>
          <div className="flex items-center gap-2">
            <Button
              type="button"
              size="sm"
              variant="secondary"
              onClick={() => setIsCreateDrawerOpen(true)}
            >
              Open Draft Drawer
            </Button>
            <Button
              type="button"
              size="sm"
              variant="ghost"
              onClick={() => setCreateActionError(null)}
            >
              Dismiss
            </Button>
          </div>
        </div>
      ) : null}

      {/* Main Split Workspace: Left 4 cols Directory, Right 8 cols Tabbed Configurator */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        {/* Left Column: Owned Tests Directory */}
        <aside
          aria-label="Test definitions directory"
          className="space-y-4 lg:col-span-4"
        >
          <div className="space-y-4 rounded-[var(--radius-lg)] border border-[var(--color-border)] bg-[var(--color-surface)] p-4 shadow-[var(--shadow-sm)]">
            <div className="flex items-center justify-between gap-2">
              <h2 className="flex items-center gap-2 text-base font-semibold text-[var(--color-text)]">
                <Layers
                  className="h-4 w-4 text-[var(--color-brand-primary-ink)]"
                  aria-hidden="true"
                />
                <span>Your Tests ({tests.length})</span>
              </h2>
              <span className="font-mono text-xs text-[var(--color-text-muted)]">
                {userId}
              </span>
            </div>

            {/* Filter Controls */}
            <div className="space-y-3 rounded-[var(--radius-md)] border border-[var(--color-border)] bg-[var(--color-surface-raised)] p-3">
              <div className="flex items-center justify-between gap-2 text-xs font-semibold text-[var(--color-text-muted)]">
                <span className="inline-flex items-center gap-1.5">
                  <Filter className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>Filter Tests</span>
                </span>
                {searchQuery || filterStatus !== 'all' || filterScope !== 'all' ? (
                  <Button
                    type="button"
                    size="sm"
                    variant="ghost"
                    onClick={handleResetFilters}
                  >
                    Reset filters
                  </Button>
                ) : null}
              </div>
              <Input
                label="Search by title or subject"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Filter tests…"
              />
              <div className="grid grid-cols-2 gap-2">
                <Select
                  label="Status"
                  value={filterStatus}
                  onChange={(e) => setFilterStatus(e.target.value)}
                  options={[
                    { value: 'all', label: 'All Statuses' },
                    { value: 'draft', label: CLIENT_TEST_STATUS_LABELS.draft },
                    {
                      value: 'published',
                      label: CLIENT_TEST_STATUS_LABELS.published,
                    },
                    {
                      value: 'archived',
                      label: CLIENT_TEST_STATUS_LABELS.archived,
                    },
                  ]}
                />
                <Select
                  label="Scope"
                  value={filterScope}
                  onChange={(e) => setFilterScope(e.target.value)}
                  options={[
                    { value: 'all', label: 'All Scopes' },
                    {
                      value: 'personal',
                      label: CLIENT_TEST_SCOPE_LABELS.personal,
                    },
                    {
                      value: 'institution',
                      label: CLIENT_TEST_SCOPE_LABELS.institution,
                    },
                    { value: 'public', label: CLIENT_TEST_SCOPE_LABELS.public },
                  ]}
                />
              </div>
            </div>

            {isLoadingTests ? (
              <SkeletonList rows={3} />
            ) : tests.length === 0 ? (
              <StateSurface
                variant="empty"
                title="No test drafts created yet"
                description="Create your first personal, institutional, or public assessment draft to configure sections and publish snapshots."
                actionLabel="Create Test Draft"
                onAction={() => {
                  setNewTitle((prev) => prev || 'Practice Assessment Draft 1');
                  setIsCreateDrawerOpen(true);
                }}
              />
            ) : filteredTests.length === 0 ? (
              <StateSurface
                variant="empty"
                title="No tests match your current filters"
                description="Clear or adjust the status, scope, or keyword filter to view your tests."
                actionLabel="Reset filters"
                onAction={handleResetFilters}
              />
            ) : (
              <ul className="space-y-2.5" aria-label="Owned test definitions">
                {filteredTests.map((test) => {
                  const isSelected = test.id === selectedTestId;
                  const testSnapshots = snapshotsByTestId[test.id] ?? [];
                  return (
                    <li key={test.id}>
                      <button
                        type="button"
                        onClick={() => handleSelectTest(test)}
                        aria-current={isSelected ? 'true' : undefined}
                        className={`w-full rounded-[var(--radius-md)] border p-3.5 text-left transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--color-focus)] ${
                          isSelected
                            ? 'border-[var(--color-brand-primary)] bg-[var(--color-brand-primary-subtle)]'
                            : 'border-[var(--color-border)] bg-[var(--color-surface)] hover:bg-[var(--color-surface-raised)]'
                        }`}
                      >
                        <div className="flex items-start justify-between gap-2">
                          <span className="text-sm font-semibold text-[var(--color-text)]">
                            {test.title}
                          </span>
                          <span className="shrink-0 rounded-[var(--radius-sm)] border border-[var(--color-border)] bg-[var(--color-surface-raised)] px-2 py-0.5 text-xs font-semibold text-[var(--color-text-muted)]">
                            {CLIENT_TEST_STATUS_LABELS[test.status]} · v
                            {test.currentVersionNumber}
                          </span>
                        </div>
                        {test.description ? (
                          <p className="mt-1 line-clamp-2 text-xs text-[var(--color-text-muted)]">
                            {test.description}
                          </p>
                        ) : null}
                        <div className="mt-2.5 flex flex-wrap items-center gap-1.5 text-xs text-[var(--color-text-muted)]">
                          <span className="rounded-[var(--radius-sm)] border border-[var(--color-border)] bg-[var(--color-surface)] px-1.5 py-0.5">
                            Scope: {CLIENT_TEST_SCOPE_LABELS[test.workspaceScope]}
                          </span>
                          <span className="rounded-[var(--radius-sm)] border border-[var(--color-border)] bg-[var(--color-surface)] px-1.5 py-0.5">
                            Discoverability:{' '}
                            {CLIENT_TEST_VISIBILITY_LABELS[test.visibility]}
                          </span>
                          <span className="rounded-[var(--radius-sm)] border border-[var(--color-border)] bg-[var(--color-surface)] px-1.5 py-0.5">
                            Monetisation:{' '}
                            {
                              CLIENT_TEST_MONETIZATION_LABELS[
                                test.monetizationKind
                              ]
                            }
                          </span>
                          <span className="rounded-[var(--radius-sm)] border border-[var(--color-border)] bg-[var(--color-surface)] px-1.5 py-0.5">
                            {test.sections.length} section(s) ·{' '}
                            {testSnapshots.length} snapshot(s)
                          </span>
                        </div>
                      </button>
                    </li>
                  );
                })}
              </ul>
            )}
          </div>
        </aside>

        {/* Right Column: Focused Configuration Tabs */}
        <div className="space-y-6 lg:col-span-8">
          {!selectedTest ? (
            <div className="rounded-[var(--radius-lg)] border border-[var(--color-border)] bg-[var(--color-surface)] p-6">
              <StateSurface
                variant="empty"
                title="Select or create a test to configure sections and publish snapshots"
                description="Choose a test from the left directory or click New Test Draft to create one."
                actionLabel="New Test Draft"
                onAction={() => setIsCreateDrawerOpen(true)}
              />
            </div>
          ) : (
            <section
              aria-labelledby="selected-test-editor-heading"
              className="space-y-5 rounded-[var(--radius-lg)] border border-[var(--color-border)] bg-[var(--color-surface)] p-5 shadow-[var(--shadow-sm)] sm:p-6"
            >
              <div className="flex flex-col gap-3 border-b border-[var(--color-divider)] pb-4 sm:flex-row sm:items-center sm:justify-between">
                <div>
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="rounded-[var(--radius-sm)] border border-[var(--color-border)] bg-[var(--color-brand-primary-subtle)] px-2 py-0.5 text-xs font-semibold text-[var(--color-brand-primary-ink)]">
                      {CLIENT_TEST_STATUS_LABELS[selectedTest.status]}
                    </span>
                    <span className="rounded-[var(--radius-sm)] border border-[var(--color-border)] bg-[var(--color-surface-raised)] px-2 py-0.5 text-xs font-medium text-[var(--color-text-muted)]">
                      Published Version: v{selectedTest.currentVersionNumber}
                    </span>
                    <span className="rounded-[var(--radius-sm)] border border-[var(--color-border)] bg-[var(--color-surface-raised)] px-2 py-0.5 text-xs font-medium text-[var(--color-text-muted)]">
                      {CLIENT_TEST_SCOPE_LABELS[selectedTest.workspaceScope]}
                    </span>
                  </div>
                  <h2
                    id="selected-test-editor-heading"
                    className="mt-1.5 text-lg font-bold text-[var(--color-text)]"
                  >
                    {selectedTest.title}
                  </h2>
                </div>

                <div className="flex flex-wrap items-center gap-2">
                  <Button
                    variant="secondary"
                    size="sm"
                    onClick={() => void handleSaveDraftConfiguration()}
                    disabled={isSavingDraft}
                  >
                    {isSavingDraft
                      ? 'Saving Draft…'
                      : 'Save Draft Configuration'}
                  </Button>
                  <Button
                    variant="primary"
                    size="sm"
                    onClick={() => setShowPublishConfirm(true)}
                    disabled={isPublishing}
                  >
                    <Sparkles className="h-4 w-4 shrink-0" aria-hidden="true" />
                    <span>
                      Publish Immutable Snapshot (v
                      {selectedTest.currentVersionNumber + 1})
                    </span>
                  </Button>
                </div>
              </div>

              {showPublishConfirm ? (
                <div
                  role="alertdialog"
                  aria-labelledby="confirm-publish-snapshot-heading"
                  className="space-y-3 rounded-[var(--radius-md)] border border-[var(--color-brand-primary)] bg-[var(--color-brand-primary-subtle)] p-4 text-xs"
                >
                  <h3
                    id="confirm-publish-snapshot-heading"
                    className="text-sm font-semibold text-[var(--color-brand-primary-ink)]"
                  >
                    Confirm Immutable Snapshot Publish (v
                    {selectedTest.currentVersionNumber + 1})
                  </h3>
                  <p className="text-[var(--color-text)]">
                    Publishing freezes an append-only, write-once locked version
                    of all sections, timers, marking overrides, and rubrics.
                    Prior published versions and active attempts remain
                    protected.
                  </p>
                  <div className="flex flex-wrap items-center gap-2">
                    <Button
                      size="sm"
                      variant="primary"
                      isLoading={isPublishing}
                      loadingLabel="Publishing Snapshot…"
                      onClick={() => void handlePublishSnapshot()}
                    >
                      Confirm &amp; Publish Snapshot
                    </Button>
                    <Button
                      size="sm"
                      variant="secondary"
                      disabled={isPublishing}
                      onClick={() => setShowPublishConfirm(false)}
                    >
                      Cancel
                    </Button>
                  </div>
                </div>
              ) : null}

              {editorActionError ? (
                <div
                  role="alert"
                  className="flex items-start justify-between gap-2 rounded-[var(--radius-md)] border border-[var(--color-danger)] bg-[var(--color-danger-subtle)] p-3 text-xs text-[var(--color-danger-ink)]"
                >
                  <div className="flex items-start gap-2">
                    <AlertTriangle
                      className="mt-0.5 h-4 w-4 shrink-0"
                      aria-hidden="true"
                    />
                    <span>{editorActionError}</span>
                  </div>
                  <button
                    type="button"
                    onClick={() => setEditorActionError(null)}
                    className="shrink-0 font-semibold underline hover:no-underline"
                  >
                    Dismiss
                  </button>
                </div>
              ) : null}

              <Tabs
                ariaLabel="Test configuration, snapshot history, and candidate preview"
                value={activeEditorTab}
                onValueChange={setActiveEditorTab}
                items={editorTabs}
              />
            </section>
          )}
        </div>
      </div>

      {/* Progressive-Disclosure New Test Draft Drawer */}
      <ActionDrawerForm
        open={isCreateDrawerOpen}
        onClose={() => setIsCreateDrawerOpen(false)}
        title="Create New Test Draft"
        description="Configure scope, timing mode (overall / sectional / combined), discoverability vs. monetisation, and initial section."
        submitLabel="Create Test Draft"
        isSubmitting={isCreatingTest}
        onSubmit={(e) => void handleCreateTestDraft(e)}
        className="sm:max-w-xl"
      >
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <Input
            label="Test Title"
            value={newTitle}
            onChange={(e) => setNewTitle(e.target.value)}
            placeholder="e.g., JEE Advanced Electromagnetism Mock Test 1"
            required
          />
          <Select
            label="Test Workspace Scope"
            value={newScope}
            onChange={(e) => setNewScope(e.target.value as ClientTestScope)}
            options={[
              { value: 'personal', label: CLIENT_TEST_SCOPE_LABELS.personal },
              {
                value: 'institution',
                label: activeTenantId
                  ? `${CLIENT_TEST_SCOPE_LABELS.institution} (${activeTenantId})`
                  : `${CLIENT_TEST_SCOPE_LABELS.institution} (Requires Active Membership)`,
              },
              { value: 'public', label: CLIENT_TEST_SCOPE_LABELS.public },
            ]}
          />
          <Select
            label="Timing Mode"
            value={newTimingMode}
            onChange={(e) =>
              setNewTimingMode(e.target.value as ClientTestTimingMode)
            }
            options={Object.entries(CLIENT_TEST_TIMING_MODE_LABELS).map(
              ([value, label]) => ({ value, label }),
            )}
          />
          <Input
            label="Overall Duration (Minutes)"
            type="number"
            min={1}
            max={720}
            value={newOverallDuration}
            onChange={(e) => setNewOverallDuration(e.target.value)}
            required
          />
          <Select
            label="Discoverability / Visibility"
            value={newVisibility}
            onChange={(e) =>
              setNewVisibility(e.target.value as ClientTestVisibility)
            }
            options={Object.entries(CLIENT_TEST_VISIBILITY_LABELS).map(
              ([value, label]) => ({ value, label }),
            )}
          />
          <Select
            label="Access Monetisation"
            value={newMonetizationKind}
            onChange={(e) =>
              setNewMonetizationKind(
                e.target.value as ClientTestMonetizationKind,
              )
            }
            options={Object.entries(CLIENT_TEST_MONETIZATION_LABELS).map(
              ([value, label]) => ({ value, label }),
            )}
          />
          <Input
            label="Subject Tag"
            value={newSubjectTag}
            onChange={(e) => setNewSubjectTag(e.target.value)}
            placeholder="e.g., physics"
          />
          <Input
            label="Category Tag"
            value={newCategoryTag}
            onChange={(e) => setNewCategoryTag(e.target.value)}
            placeholder="e.g., mock_exam"
          />
          <Input
            label="Initial Section Title"
            value={newSectionTitle}
            onChange={(e) => setNewSectionTitle(e.target.value)}
            required
          />
          {newTimingMode === 'sectional' || newTimingMode === 'combined' ? (
            <Input
              label="Initial Section Time Limit (Minutes)"
              type="number"
              min={1}
              max={600}
              value={newSectionTimeLimit}
              onChange={(e) => setNewSectionTimeLimit(e.target.value)}
              required
            />
          ) : null}
        </div>

        <Textarea
          label="Test Description"
          rows={2}
          value={newDescription}
          onChange={(e) => setNewDescription(e.target.value)}
          placeholder="Describe syllabus coverage, candidate prerequisites, and evaluation rules."
        />
      </ActionDrawerForm>
    </div>
  );
}
