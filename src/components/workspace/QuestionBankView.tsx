'use client';

import { useEffect, useMemo, useState, type FormEvent } from 'react';
import {
  AlertTriangle,
  CheckCircle2,
  Edit3,
  Image as ImageIcon,
  Lock,
  Plus,
  RefreshCw,
  ShieldCheck,
  Sparkles,
  Tag,
} from 'lucide-react';
import { StateSurface } from '@/components/feedback/StateSurface';
import { WorkspaceIcon } from '@/components/layout/WorkspaceIcons';
import { SkeletonCard, SkeletonList } from '@/components/loading/Skeletons';
import {
  Button,
  Input,
  MetricStatTile,
  Select,
  Textarea,
  useToast,
} from '@/components/ui';
import {
  ActionDrawerForm,
  WorkspacePageHeader,
} from '@/components/workspace/WorkspaceChrome';
import {
  CLIENT_BANK_SCOPE_LABELS,
  CLIENT_DIFFICULTY_LABELS,
  CLIENT_EVALUATION_METHOD_LABELS,
  CLIENT_QUESTION_TYPE_OPTIONS,
  CLIENT_VERIFICATION_STATUS_LABELS,
  type ClientLockedQuestionVersion,
  type ClientQuestionBankRecord,
  type ClientQuestionBankScope,
  type ClientQuestionDifficulty,
  type ClientQuestionEvaluationMethod,
  type ClientQuestionMediaAttachment,
  type ClientQuestionOptionItem,
  type ClientQuestionRecord,
  type ClientQuestionTypeKind,
  type ClientQuestionVerificationStatus,
} from './questionBankClientTypes';

export interface QuestionBankViewProps {
  readonly userId: string;
  readonly activeTenantId: string | null;
  readonly initialBanks: ClientQuestionBankRecord[];
  readonly initialQuestions: ClientQuestionRecord[];
  readonly initialPersistenceAvailable?: boolean;
  readonly initialError?: string | null;
  readonly initialSearchQuery?: string;
  readonly initialFilterType?: string;
  readonly initialFilterDifficulty?: string;
  readonly initialFilterStatus?: string;
  readonly initialQuestionActionError?: string | null;
  readonly initialImportActionError?: string | null;
}

const SAMPLE_PROMPT_STUDIO_IMPORT_JSON = JSON.stringify(
  {
    schema_version: '1.0.0',
    source_attribution: 'Prompt Studio External LLM Batch',
    questions: [
      {
        question_type: 'single_choice_mcq',
        stem_rich_text:
          'Which physical law states that the line integral of magnetic field around a closed loop is proportional to enclosed current?',
        options: [
          { id: 'opt-a', label: 'A', text: "Ampere's Circuital Law", isCorrect: true },
          { id: 'opt-b', label: 'B', text: "Faraday's Law of Induction", isCorrect: false },
          { id: 'opt-c', label: 'C', text: "Gauss's Law for Magnetism", isCorrect: false },
          { id: 'opt-d', label: 'D', text: 'Coulomb Electrostatic Law', isCorrect: false },
        ],
        answer_key_summary: "A (Ampere's Circuital Law)",
        explanation_rich_text:
          "Ampere's Circuital Law relates the integrated magnetic field around a closed loop to the electric current passing through the loop.",
        marks: 4,
        negative_marks: 1,
        difficulty: 'medium',
        tags: ['electromagnetism', 'ampere-law'],
      },
      {
        question_type: 'short_answer',
        stem_rich_text:
          'State two conditions necessary for total internal reflection of light.',
        rubric_text:
          '1 mark: light travels from optically denser to rarer medium; 1 mark: angle of incidence exceeds critical angle.',
        marks: 2,
        difficulty: 'easy',
        tags: ['optics', 'reflection'],
      },
    ],
  },
  null,
  2,
);

export function QuestionBankView({
  userId,
  activeTenantId,
  initialBanks,
  initialQuestions,
  initialPersistenceAvailable = true,
  initialError = null,
  initialSearchQuery = '',
  initialFilterType = 'all',
  initialFilterDifficulty = 'all',
  initialFilterStatus = 'all',
  initialQuestionActionError = null,
  initialImportActionError = null,
}: QuestionBankViewProps) {
  const { pushToast } = useToast();

  const [banks, setBanks] = useState<ClientQuestionBankRecord[]>(initialBanks);
  const [selectedBankId, setSelectedBankId] = useState<string>(
    initialBanks[0]?.id ?? '',
  );
  const [questions, setQuestions] =
    useState<ClientQuestionRecord[]>(initialQuestions);
  const [persistenceAvailable, setPersistenceAvailable] = useState<boolean>(
    initialPersistenceAvailable,
  );
  const [errorBanner, setErrorBanner] = useState<string | null>(initialError);
  const [questionActionError, setQuestionActionError] = useState<string | null>(
    initialQuestionActionError,
  );
  const [importActionError, setImportActionError] = useState<string | null>(
    initialImportActionError,
  );
  const [isOffline, setIsOffline] = useState<boolean>(false);
  const [isLoadingQuestions, setIsLoadingQuestions] = useState<boolean>(false);
  const [isSubmittingBank, setIsSubmittingBank] = useState<boolean>(false);
  const [isSubmittingQuestion, setIsSubmittingQuestion] =
    useState<boolean>(false);
  const [isImportingDraft, setIsImportingDraft] = useState<boolean>(false);

  // Filter states
  const [searchQuery, setSearchQuery] = useState<string>(initialSearchQuery);
  const [filterType, setFilterType] = useState<string>(initialFilterType);
  const [filterDifficulty, setFilterDifficulty] = useState<string>(
    initialFilterDifficulty,
  );
  const [filterStatus, setFilterStatus] = useState<string>(initialFilterStatus);

  // Create Bank form state
  const [newBankTitle, setNewBankTitle] = useState<string>('');
  const [newBankDescription, setNewBankDescription] = useState<string>('');
  const [newBankScope, setNewBankScope] =
    useState<ClientQuestionBankScope>('personal');
  const [newBankSubjectId, setNewBankSubjectId] = useState<string>('');
  const [newBankSyllabusId, setNewBankSyllabusId] = useState<string>('');
  const [newBankLicenceNote, setNewBankLicenceNote] = useState<string>('');

  // Author & Revise Question form state
  const [editingQuestionId, setEditingQuestionId] = useState<string | null>(
    null,
  );
  const [questionType, setQuestionType] =
    useState<ClientQuestionTypeKind>('single_choice_mcq');
  const [stemRichText, setStemRichText] = useState<string>('');
  const [passageText, setPassageText] = useState<string>('');
  const [optionAText, setOptionAText] = useState<string>('');
  const [optionBText, setOptionBText] = useState<string>('');
  const [optionCText, setOptionCText] = useState<string>('');
  const [optionDText, setOptionDText] = useState<string>('');
  const [correctOptionLabel, setCorrectOptionLabel] = useState<string>('A');
  const [answerKeySummary, setAnswerKeySummary] = useState<string>('');
  const [rubricText, setRubricText] = useState<string>('');
  const [explanationRichText, setExplanationRichText] = useState<string>('');
  const [marks, setMarks] = useState<string>('4');
  const [negativeMarks, setNegativeMarks] = useState<string>('1');
  const [difficulty, setDifficulty] =
    useState<ClientQuestionDifficulty>('medium');
  const [evaluationMethod, setEvaluationMethod] =
    useState<ClientQuestionEvaluationMethod>('deterministic_auto');
  const [topicId, setTopicId] = useState<string>('');
  const [tagsInput, setTagsInput] = useState<string>('');
  const [sourceAttribution, setSourceAttribution] = useState<string>(
    'Author created in Study Buddy Question Bank',
  );
  const [verificationStatus, setVerificationStatus] =
    useState<ClientQuestionVerificationStatus>('draft');
  const [mediaFilename, setMediaFilename] = useState<string>('');
  const [mediaType, setMediaType] = useState<
    'image' | 'diagram' | 'audio' | 'video'
  >('diagram');
  const [mediaCaption, setMediaCaption] = useState<string>('');
  const [mediaAltText, setMediaAltText] = useState<string>('');
  const [lastCapturedSnapshot, setLastCapturedSnapshot] =
    useState<ClientLockedQuestionVersion | null>(null);

  // Progressive-disclosure drawers
  const [isBankDrawerOpen, setIsBankDrawerOpen] = useState(false);
  const [isQuestionDrawerOpen, setIsQuestionDrawerOpen] = useState(false);
  const [isImportDrawerOpen, setIsImportDrawerOpen] = useState(false);

  // Prompt Studio Draft Import state
  const [importJsonInput, setImportJsonInput] = useState<string>('');
  const [importSourceLabel, setImportSourceLabel] = useState<string>(
    'Prompt Studio External JSON Batch',
  );
  const [lastImportSummary, setLastImportSummary] = useState<{
    readonly stagedCount: number;
    readonly warnings: string[];
    readonly skippedCount: number;
    readonly creditsConsumed: number;
  } | null>(null);

  useEffect(() => {
    if (typeof window === 'undefined') return;
    const syncOnlineStatus = () => {
      setIsOffline(!window.navigator.onLine);
    };
    syncOnlineStatus();
    window.addEventListener('online', syncOnlineStatus);
    window.addEventListener('offline', syncOnlineStatus);
    return () => {
      window.removeEventListener('online', syncOnlineStatus);
      window.removeEventListener('offline', syncOnlineStatus);
    };
  }, []);

  const selectedBank = useMemo(
    () => banks.find((b) => b.id === selectedBankId) ?? null,
    [banks, selectedBankId],
  );

  const selectedTypeDescriptor = useMemo(
    () =>
      CLIENT_QUESTION_TYPE_OPTIONS.find((opt) => opt.kind === questionType) ??
      CLIENT_QUESTION_TYPE_OPTIONS[0]!,
    [questionType],
  );

  const isOwnerOfSelectedBank =
    selectedBank !== null && selectedBank.ownerUserId === userId;

  const filteredQuestions = useMemo(() => {
    return questions.filter((q) => {
      if (filterType !== 'all' && q.questionType !== filterType) {
        return false;
      }
      if (filterDifficulty !== 'all' && q.difficulty !== filterDifficulty) {
        return false;
      }
      if (filterStatus !== 'all' && q.verificationStatus !== filterStatus) {
        return false;
      }
      if (searchQuery.trim().length > 0) {
        const needle = searchQuery.trim().toLowerCase();
        const hay = [
          q.stemRichText,
          q.passageText ?? '',
          q.answerKeySummary ?? '',
          q.rubricText ?? '',
          q.explanationRichText ?? '',
          q.topicId ?? '',
          ...q.tags,
        ]
          .join(' ')
          .toLowerCase();
        if (!hay.includes(needle)) {
          return false;
        }
      }
      return true;
    });
  }, [questions, filterType, filterDifficulty, filterStatus, searchQuery]);

  const hasActiveFilters =
    searchQuery.trim().length > 0 ||
    filterType !== 'all' ||
    filterDifficulty !== 'all' ||
    filterStatus !== 'all';

  function resetFilters() {
    setSearchQuery('');
    setFilterType('all');
    setFilterDifficulty('all');
    setFilterStatus('all');
  }

  function resetQuestionForm() {
    setEditingQuestionId(null);
    setQuestionType('single_choice_mcq');
    setStemRichText('');
    setPassageText('');
    setOptionAText('');
    setOptionBText('');
    setOptionCText('');
    setOptionDText('');
    setCorrectOptionLabel('A');
    setAnswerKeySummary('');
    setRubricText('');
    setExplanationRichText('');
    setMarks('4');
    setNegativeMarks('1');
    setDifficulty('medium');
    setEvaluationMethod('deterministic_auto');
    setTopicId('');
    setTagsInput('');
    setSourceAttribution('Author created in Study Buddy Question Bank');
    setVerificationStatus('draft');
    setMediaFilename('');
    setMediaType('diagram');
    setMediaCaption('');
    setMediaAltText('');
  }

  function handleStartEditQuestion(question: ClientQuestionRecord) {
    setEditingQuestionId(question.id);
    setQuestionType(question.questionType);
    setStemRichText(question.stemRichText);
    setPassageText(question.passageText ?? '');
    const optA = question.options[0];
    const optB = question.options[1];
    const optC = question.options[2];
    const optD = question.options[3];
    setOptionAText(optA?.text ?? '');
    setOptionBText(optB?.text ?? '');
    setOptionCText(optC?.text ?? '');
    setOptionDText(optD?.text ?? '');
    const correctOpt = question.options.find((o) => o.isCorrect);
    setCorrectOptionLabel(correctOpt?.label ?? 'A');
    setAnswerKeySummary(question.answerKeySummary ?? '');
    setRubricText(question.rubricText ?? '');
    setExplanationRichText(question.explanationRichText ?? '');
    setMarks(String(question.marks));
    setNegativeMarks(String(question.negativeMarks));
    setDifficulty(question.difficulty);
    setEvaluationMethod(question.evaluationMethod);
    setTopicId(question.topicId ?? '');
    setTagsInput(question.tags.join(', '));
    setSourceAttribution(question.sourceAttribution);
    setVerificationStatus(question.verificationStatus);
    const firstMedia = question.mediaAttachments[0];
    setMediaFilename(firstMedia?.filename ?? '');
    setMediaType(firstMedia?.mediaType ?? 'diagram');
    setMediaCaption(firstMedia?.caption ?? '');
    setMediaAltText(firstMedia?.altText ?? '');
  }

  async function handleSelectBank(bankId: string) {
    setSelectedBankId(bankId);
    setEditingQuestionId(null);
    setErrorBanner(null);
    setIsLoadingQuestions(true);

    try {
      const response = await fetch(
        `/api/workspace/question-bank/questions?bankId=${encodeURIComponent(bankId)}`,
        {
          method: 'GET',
          headers: { Accept: 'application/json' },
          cache: 'no-store',
        },
      );
      if (response.status === 503) {
        setPersistenceAvailable(false);
        return;
      }
      const payload = (await response.json()) as {
        questions?: ClientQuestionRecord[];
        error?: { message?: string };
      };
      if (!response.ok) {
        setErrorBanner(
          payload.error?.message ??
            'Could not load questions for the selected bank.',
        );
        return;
      }
      setQuestions(payload.questions ?? []);
    } catch {
      setErrorBanner(
        'Network error while loading questions for the selected bank.',
      );
    } finally {
      setIsLoadingQuestions(false);
    }
  }

  async function handleCreateBank(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!newBankTitle.trim()) {
      pushToast({
        title: 'Title required',
        description: 'Enter a descriptive title for your Question Bank.',
        variant: 'warning',
      });
      return;
    }

    setIsSubmittingBank(true);
    setErrorBanner(null);

    try {
      const response = await fetch('/api/workspace/question-bank/banks', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          title: newBankTitle.trim(),
          description: newBankDescription.trim() || undefined,
          scope: newBankScope,
          tenantId:
            newBankScope === 'institution' ? activeTenantId : undefined,
          subjectId: newBankSubjectId.trim() || null,
          syllabusId: newBankSyllabusId.trim() || null,
          licenceNote: newBankLicenceNote.trim() || null,
        }),
      });

      if (response.status === 503) {
        setPersistenceAvailable(false);
        return;
      }

      const payload = (await response.json()) as {
        bank?: ClientQuestionBankRecord;
        error?: { message?: string };
      };

      if (!response.ok || !payload.bank) {
        const msg =
          payload.error?.message ?? 'Failed to create Question Bank.';
        setErrorBanner(msg);
        pushToast({
          title: 'Could not create Question Bank',
          description: msg,
          variant: 'danger',
        });
        return;
      }

      const createdBank = payload.bank;
      setBanks((prev) => [createdBank, ...prev]);
      setSelectedBankId(createdBank.id);
      setQuestions([]);
      setNewBankTitle('');
      setNewBankDescription('');
      setNewBankSubjectId('');
      setNewBankSyllabusId('');
      setNewBankLicenceNote('');
      setIsBankDrawerOpen(false);
      pushToast({
        title: 'Question Bank created',
        description: `"${createdBank.title}" (${CLIENT_BANK_SCOPE_LABELS[createdBank.scope]}) is ready for authoring.`,
        variant: 'success',
      });
    } catch {
      setErrorBanner('Network error while creating Question Bank.');
    } finally {
      setIsSubmittingBank(false);
    }
  }

  async function handleSubmitQuestion(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!selectedBankId) {
      pushToast({
        title: 'Select a Question Bank first',
        description: 'Choose or create a Question Bank before authoring questions.',
        variant: 'warning',
      });
      return;
    }

    if (!stemRichText.trim()) {
      pushToast({
        title: 'Question stem required',
        description: 'Provide the main question stem text.',
        variant: 'warning',
      });
      return;
    }

    const parsedMarks = Number(marks);
    const parsedNegative = Number(negativeMarks || '0');
    if (!Number.isFinite(parsedMarks) || parsedMarks <= 0) {
      pushToast({
        title: 'Invalid marks',
        description: 'Question marks must be a positive number.',
        variant: 'warning',
      });
      return;
    }

    const builtOptions: ClientQuestionOptionItem[] = [];
    if (selectedTypeDescriptor.supportsOptions) {
      if (questionType === 'true_false') {
        builtOptions.push(
          {
            id: 'opt-true',
            label: 'A',
            text: optionAText.trim() || 'True',
            isCorrect: correctOptionLabel === 'A',
          },
          {
            id: 'opt-false',
            label: 'B',
            text: optionBText.trim() || 'False',
            isCorrect: correctOptionLabel === 'B',
          },
        );
      } else {
        const candidates: Array<{ label: string; text: string }> = [
          { label: 'A', text: optionAText.trim() },
          { label: 'B', text: optionBText.trim() },
          { label: 'C', text: optionCText.trim() },
          { label: 'D', text: optionDText.trim() },
        ].filter((c) => c.text.length > 0);

        for (let i = 0; i < candidates.length; i++) {
          const item = candidates[i]!;
          builtOptions.push({
            id: `opt-${item.label.toLowerCase()}`,
            label: item.label,
            text: item.text,
            isCorrect: item.label === correctOptionLabel,
            orderIndex: questionType === 'ordering' ? i : null,
          });
        }
      }
    }

    const builtMedia: ClientQuestionMediaAttachment[] = [];
    if (
      mediaFilename.trim().length > 0 ||
      questionType === 'media_question'
    ) {
      const safeName =
        mediaFilename.trim() || 'diagram_attachment.svg';
      builtMedia.push({
        id: 'media-1',
        filename: safeName,
        mediaType,
        caption: mediaCaption.trim() || null,
        altText: mediaAltText.trim() || 'Question diagram or media attachment',
        targetSlot: 'stem',
        optionId: null,
      });
    }

    const parsedTags = tagsInput
      .split(',')
      .map((t) => t.trim())
      .filter((t) => t.length > 0);

    setIsSubmittingQuestion(true);
    setErrorBanner(null);
    setQuestionActionError(null);

    try {
      const requestBody = editingQuestionId
        ? {
            action: 'revise' as const,
            questionId: editingQuestionId,
            questionType,
            stemRichText: stemRichText.trim(),
            passageText: passageText.trim() || null,
            options:
              builtOptions.length > 0 ? builtOptions : undefined,
            mediaAttachments:
              builtMedia.length > 0 ? builtMedia : undefined,
            answerKeySummary: answerKeySummary.trim() || null,
            rubricText: rubricText.trim() || null,
            explanationRichText: explanationRichText.trim() || null,
            marks: parsedMarks,
            negativeMarks: parsedNegative >= 0 ? parsedNegative : 0,
            difficulty,
            evaluationMethod,
            topicId: topicId.trim() || null,
            tags: parsedTags,
            sourceAttribution: sourceAttribution.trim() || undefined,
            verificationStatus,
          }
        : {
            action: 'create' as const,
            bankId: selectedBankId,
            questionType,
            stemRichText: stemRichText.trim(),
            passageText: passageText.trim() || null,
            options:
              builtOptions.length > 0 ? builtOptions : undefined,
            mediaAttachments:
              builtMedia.length > 0 ? builtMedia : undefined,
            answerKeySummary: answerKeySummary.trim() || null,
            rubricText: rubricText.trim() || null,
            explanationRichText: explanationRichText.trim() || null,
            marks: parsedMarks,
            negativeMarks: parsedNegative >= 0 ? parsedNegative : 0,
            difficulty,
            evaluationMethod,
            topicId: topicId.trim() || null,
            tags: parsedTags,
            sourceAttribution: sourceAttribution.trim() || undefined,
            verificationStatus,
          };

      const response = await fetch(
        '/api/workspace/question-bank/questions',
        {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(requestBody),
        },
      );

      if (response.status === 503) {
        setPersistenceAvailable(false);
        return;
      }

      const payload = (await response.json()) as {
        question?: ClientQuestionRecord;
        snapshot?: ClientLockedQuestionVersion;
        error?: { message?: string };
      };

      if (!response.ok || !payload.question) {
        const msg =
          payload.error?.message ?? 'Could not save question entry.';
        setErrorBanner(msg);
        setQuestionActionError(msg);
        pushToast({
          title: 'Question save failed',
          description: msg,
          variant: 'danger',
        });
        return;
      }

      const savedQuestion = payload.question;
      if (editingQuestionId) {
        setQuestions((prev) =>
          prev.map((q) => (q.id === savedQuestion.id ? savedQuestion : q)),
        );
        if (payload.snapshot) {
          setLastCapturedSnapshot(payload.snapshot);
        }
        pushToast({
          title: `Question revised to v${savedQuestion.versionNumber}`,
          description:
            'Source question updated while prior published-test snapshots remain immutable.',
          variant: 'success',
        });
      } else {
        setQuestions((prev) => [savedQuestion, ...prev]);
        pushToast({
          title: 'Question added to bank',
          description: `Saved v${savedQuestion.versionNumber} (${CLIENT_VERIFICATION_STATUS_LABELS[savedQuestion.verificationStatus]}).`,
          variant: 'success',
        });
      }
      resetQuestionForm();
      setIsQuestionDrawerOpen(false);
    } catch {
      const netMsg = 'Network error while saving question.';
      setErrorBanner(netMsg);
      setQuestionActionError(netMsg);
    } finally {
      setIsSubmittingQuestion(false);
    }
  }

  async function handleImportDraftBatch(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!selectedBankId) {
      pushToast({
        title: 'Select a target Question Bank',
        description: 'Choose an owned Question Bank to stage imported drafts.',
        variant: 'warning',
      });
      return;
    }

    if (!importJsonInput.trim()) {
      pushToast({
        title: 'JSON payload required',
        description:
          'Paste a Prompt Studio JSON question batch or load the sample JSON.',
        variant: 'warning',
      });
      return;
    }

    setIsImportingDraft(true);
    setErrorBanner(null);
    setImportActionError(null);

    try {
      const response = await fetch(
        '/api/workspace/question-bank/questions',
        {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            action: 'import_draft',
            bankId: selectedBankId,
            rawPayload: importJsonInput.trim(),
            sourceLabel:
              importSourceLabel.trim() ||
              'Prompt Studio External JSON Batch',
          }),
        },
      );

      if (response.status === 503) {
        setPersistenceAvailable(false);
        return;
      }

      const payload = (await response.json()) as {
        questions?: ClientQuestionRecord[];
        stagedCount?: number;
        autoPublished?: boolean;
        warnings?: string[];
        skippedItems?: Array<{ index: number; reason: string }>;
        creditsConsumed?: number;
        error?: { message?: string };
      };

      if (!response.ok || !payload.questions) {
        const msg =
          payload.error?.message ??
          'Could not stage Prompt Studio question draft batch.';
        setErrorBanner(msg);
        setImportActionError(msg);
        pushToast({
          title: 'Draft import rejected',
          description: msg,
          variant: 'danger',
        });
        return;
      }

      const staged = payload.questions;
      setQuestions((prev) => [...staged, ...prev]);
      setLastImportSummary({
        stagedCount: payload.stagedCount ?? staged.length,
        warnings: payload.warnings ?? [],
        skippedCount: payload.skippedItems?.length ?? 0,
        creditsConsumed: payload.creditsConsumed ?? 0,
      });
      setImportJsonInput('');
      setIsImportDrawerOpen(false);
      pushToast({
        title: `Staged ${staged.length} imported draft question(s)`,
        description:
          'All imported questions are marked Imported · Unverified (0 AI credits consumed, no test auto-published).',
        variant: 'success',
      });
    } catch {
      const netMsg = 'Network error while importing Prompt Studio drafts.';
      setErrorBanner(netMsg);
      setImportActionError(netMsg);
    } finally {
      setIsImportingDraft(false);
    }
  }

  if (!persistenceAvailable) {
    return (
      <div className="mx-auto w-full max-w-6xl space-y-6 px-4 py-6 sm:px-6 sm:py-8">
        <StateSurface
          variant="error"
          badgeLabel="Persistence Not Configured (503)"
          title="Question Bank persistence is not configured"
          description="Question Bank storage is currently unavailable in this environment. Configure Firebase Admin credentials or use an active workspace repository to create banks, author questions, and stage Prompt Studio JSON drafts."
        />
      </div>
    );
  }

  return (
    <div className="mx-auto w-full max-w-6xl space-y-6 px-4 py-6 sm:px-6 sm:py-8">
      <WorkspacePageHeader
        groupLabel="Assessments & Mastery"
        title="Question Bank & Authoring"
        subtitle="Organize personal, institutional, community, and verified banks across 15 question types. Import external AI JSON drafts using 0 Study Buddy AI credits, with automatic version tracking that keeps active tests unchanged."
        infoPopover={{
          label: 'Edits never change active tests · 0-credit JSON import',
          title: 'How Question Bank versions & imports work',
          children:
            'Updating a question saves a new version while published tests keep their locked question copy. Importing external AI JSON drafts into your bank uses 0 Study Buddy AI credits.',
        }}
        badges={
          <>
            <span className="inline-flex items-center gap-1 rounded-[var(--radius-sm)] border border-[var(--color-border)] bg-[var(--color-surface-raised)] px-2.5 py-0.5 text-xs font-medium text-[var(--color-text)]">
              <ShieldCheck
                className="h-3.5 w-3.5 text-[var(--color-success-ink)]"
                aria-hidden="true"
              />
              <span>15 Question Types · Version-Protected</span>
            </span>
            <span className="inline-flex items-center gap-1 rounded-[var(--radius-sm)] border border-[var(--color-border)] bg-[var(--color-brand-secondary-subtle)] px-2.5 py-0.5 text-xs font-medium text-[var(--color-brand-secondary-ink)]">
              <Sparkles className="h-3.5 w-3.5" aria-hidden="true" />
              <span>0 AI Credits for Prompt Studio Drafts</span>
            </span>
          </>
        }
        actions={
          <Button
            size="sm"
            variant="primary"
            onClick={() => {
              resetQuestionForm();
              setIsQuestionDrawerOpen(true);
            }}
          >
            <Plus className="h-4 w-4 shrink-0" aria-hidden="true" />
            <span>New Question</span>
          </Button>
        }
        secondaryActions={[
          {
            id: 'new-bank',
            label: 'New Bank',
            onSelect: () => setIsBankDrawerOpen(true),
          },
          {
            id: 'import-json-draft',
            label: 'Import JSON Draft (0 Credits)',
            onSelect: () => setIsImportDrawerOpen(true),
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
        aria-label="Question bank metrics"
        className="grid grid-cols-1 gap-4 sm:grid-cols-3"
      >
        <MetricStatTile
          label="Accessible Banks"
          value={banks.length}
          caption="Personal, institutional, community & verified banks"
          icon={<WorkspaceIcon id="database" />}
          tone="primary"
        />
        <MetricStatTile
          label="Questions in Bank"
          value={questions.length}
          caption={
            selectedBank
              ? `Active bank: ${selectedBank.title}`
              : 'Select a bank below to inspect questions'
          }
          icon={<WorkspaceIcon id="layers" />}
          tone="secondary"
        />
        <MetricStatTile
          label="Supported Question Types"
          value={15}
          caption="Objective, descriptive, case-study & media"
          icon={<WorkspaceIcon id="sliders" />}
          tone="accent"
        />
      </section>

      {isOffline ? (
        <StateSurface
          variant="offline"
          title="You are currently offline"
          description="You can inspect loaded Question Banks and draft stems locally. Reconnect before saving new banks, revising questions, or importing Prompt Studio batches."
        />
      ) : null}

      {errorBanner ? (
        <StateSurface
          variant="error"
          title="Question Bank action could not be completed"
          description={errorBanner}
          actionLabel={selectedBankId ? 'Retry loading questions' : 'Dismiss'}
          onAction={() => {
            if (selectedBankId) {
              void handleSelectBank(selectedBankId);
            } else {
              setErrorBanner(null);
            }
          }}
        />
      ) : null}

      {questionActionError ? (
        <div
          role="alert"
          className="flex flex-wrap items-center justify-between gap-3 rounded-[var(--radius-md)] border border-[var(--color-danger)] bg-[var(--color-danger-subtle)] p-3.5 text-xs text-[var(--color-danger-ink)]"
        >
          <div className="flex items-start gap-2">
            <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
            <span>
              <strong>Authoring / revision error:</strong> {questionActionError}{' '}
              (Your in-progress question draft is preserved below.)
            </span>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <Button
              type="button"
              variant="secondary"
              size="sm"
              onClick={() => setIsQuestionDrawerOpen(true)}
            >
              Open Question Editor
            </Button>
            <Button
              type="button"
              variant="ghost"
              size="sm"
              onClick={() => setQuestionActionError(null)}
            >
              Dismiss
            </Button>
          </div>
        </div>
      ) : null}

      {importActionError ? (
        <div
          role="alert"
          className="flex flex-wrap items-center justify-between gap-3 rounded-[var(--radius-md)] border border-[var(--color-danger)] bg-[var(--color-danger-subtle)] p-3.5 text-xs text-[var(--color-danger-ink)]"
        >
          <div className="flex items-start gap-2">
            <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
            <span>
              <strong>Draft import error:</strong> {importActionError} (Your
              pasted JSON payload is preserved below for editing.)
            </span>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <Button
              type="button"
              variant="secondary"
              size="sm"
              onClick={() => {
                setImportJsonInput(SAMPLE_PROMPT_STUDIO_IMPORT_JSON);
                setImportActionError(null);
                setIsImportDrawerOpen(true);
              }}
            >
              Load sample draft
            </Button>
            <Button
              type="button"
              variant="ghost"
              size="sm"
              onClick={() => setImportActionError(null)}
            >
              Dismiss
            </Button>
          </div>
        </div>
      ) : null}

      {lastCapturedSnapshot ? (
        <div
          role="status"
          className="rounded-[var(--radius-md)] border border-[var(--color-info)] bg-[var(--color-info-subtle)] p-3.5 text-xs text-[var(--color-info-ink)]"
        >
          <div className="flex items-center justify-between gap-2">
            <span className="font-semibold">
              Locked Question Version Captured:{' '}
              <code className="font-mono">{lastCapturedSnapshot.snapshotId}</code>{' '}
              (Source v{lastCapturedSnapshot.sourceVersionNumber})
            </span>
            <Button
              type="button"
              size="sm"
              variant="ghost"
              onClick={() => setLastCapturedSnapshot(null)}
            >
              Hide
            </Button>
          </div>
          <p className="mt-1">
            Future published tests freeze question snapshots at publish time.
            Further edits to question{' '}
            <code className="font-mono">{lastCapturedSnapshot.sourceQuestionId}</code>{' '}
            increment its version number without mutating prior test snapshots.
          </p>
        </div>
      ) : null}

      {/* Bank Selector Pills Strip */}
      <section
        aria-label="Question Banks Directory"
        className="space-y-3 rounded-[var(--radius-lg)] border border-[var(--color-border)] bg-[var(--color-surface)] p-5 shadow-[var(--shadow-sm)]"
      >
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h2 className="text-base font-semibold text-[var(--color-text)]">
              Question Banks ({banks.length})
            </h2>
            <p className="text-xs text-[var(--color-text-muted)]">
              Select a bank to browse questions, stage Prompt Studio imports, or
              author snapshot-safe revisions.
            </p>
          </div>
        </div>

        {banks.length === 0 ? (
          <StateSurface
            variant="empty"
            title="No Question Banks yet"
            description="Create your first Personal, Institutional, or Community Question Bank to start authoring or importing questions."
            actionLabel="Create Question Bank"
            onAction={() => {
              setNewBankTitle('Personal Exam Prep Question Bank');
              setNewBankScope('personal');
              setIsBankDrawerOpen(true);
            }}
          />
        ) : (
          <div className="flex flex-wrap gap-2.5" role="list">
            {banks.map((bank) => {
              const isSelected = bank.id === selectedBankId;
              const isOwned = bank.ownerUserId === userId;
              return (
                <button
                  key={bank.id}
                  type="button"
                  onClick={() => void handleSelectBank(bank.id)}
                  aria-current={isSelected ? 'true' : undefined}
                  className={`flex min-h-11 flex-col items-start gap-1 rounded-[var(--radius-md)] border px-3.5 py-2.5 text-left transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--color-focus)] ${
                    isSelected
                      ? 'border-[var(--color-brand-primary)] bg-[var(--color-brand-primary-subtle)] text-[var(--color-brand-primary-ink)]'
                      : 'border-[var(--color-border)] bg-[var(--color-surface-raised)] text-[var(--color-text)] hover:bg-[var(--color-surface)]'
                  }`}
                >
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="text-sm font-semibold">{bank.title}</span>
                    <span className="rounded-[var(--radius-sm)] border border-[var(--color-border)] bg-[var(--color-surface)] px-2 py-0.5 text-[11px] font-medium text-[var(--color-text-muted)]">
                      {CLIENT_BANK_SCOPE_LABELS[bank.scope]}
                    </span>
                  </div>
                  <span className="text-[11px] text-[var(--color-text-muted)]">
                    {isOwned ? 'Owner (Read/Write)' : 'Shared Read'}
                    {bank.subjectId ? ` · ${bank.subjectId}` : ''}
                    {bank.syllabusId ? ` · ${bank.syllabusId}` : ''}
                  </span>
                </button>
              );
            })}
          </div>
        )}
      </section>

      {/* Filterable Question Catalogue */}
      <section
        aria-label="Questions and Filters"
        className="space-y-4 rounded-[var(--radius-lg)] border border-[var(--color-border)] bg-[var(--color-surface)] p-5 shadow-[var(--shadow-sm)]"
      >
        <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <h2 className="text-base font-semibold text-[var(--color-text)]">
              {selectedBank
                ? `Questions in "${selectedBank.title}"`
                : 'Questions & Filters'}
            </h2>
            <p className="text-xs text-[var(--color-text-muted)]">
              Filter by question type, difficulty, verification status, or
              keyword across stems, rubrics, and tags.
            </p>
          </div>
          {hasActiveFilters ? (
            <Button
              type="button"
              variant="ghost"
              size="sm"
              onClick={resetFilters}
            >
              <RefreshCw className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
              <span>Reset filters</span>
            </Button>
          ) : null}
        </div>

        {/* Single-Row Filter Bar */}
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
          <Input
            label="Search Questions"
            placeholder="Search stem, tag, topic..."
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
          />
          <Select
            label="Question Type"
            value={filterType}
            onChange={(e) => setFilterType(e.target.value)}
            options={[
              { value: 'all', label: 'All 15 Question Types' },
              ...CLIENT_QUESTION_TYPE_OPTIONS.map((t) => ({
                value: t.kind,
                label: t.label,
              })),
            ]}
          />
          <Select
            label="Difficulty"
            value={filterDifficulty}
            onChange={(e) => setFilterDifficulty(e.target.value)}
            options={[
              { value: 'all', label: 'All Difficulties' },
              { value: 'easy', label: 'Easy' },
              { value: 'medium', label: 'Medium' },
              { value: 'hard', label: 'Hard' },
              {
                value: 'olympiad_advanced',
                label: 'Olympiad / Advanced',
              },
            ]}
          />
          <Select
            label="Verification Status"
            value={filterStatus}
            onChange={(e) => setFilterStatus(e.target.value)}
            options={[
              { value: 'all', label: 'All Verification Statuses' },
              { value: 'draft', label: 'Draft' },
              {
                value: 'imported_unverified',
                label: 'Imported · Unverified',
              },
              { value: 'user_reviewed', label: 'User Reviewed' },
              {
                value: 'community_reviewed',
                label: 'Community Reviewed',
              },
              {
                value: 'officially_verified',
                label: 'Officially Verified',
              },
            ]}
          />
        </div>

        {isLoadingQuestions ? (
          <div className="space-y-3" aria-busy="true">
            <SkeletonCard />
            <SkeletonList rows={2} />
          </div>
        ) : !selectedBank ? (
          <StateSurface
            variant="empty"
            title="No Question Bank selected"
            description="Select or create a Question Bank above to inspect or author questions."
          />
        ) : filteredQuestions.length === 0 ? (
          <StateSurface
            variant="empty"
            title={
              hasActiveFilters
                ? 'No questions match the current filters'
                : 'This Question Bank has no questions yet'
            }
            description={
              hasActiveFilters
                ? 'Clear or adjust your search, type, difficulty, or verification filters to display all questions in this bank.'
                : 'Create a question using New Question or stage Prompt Studio JSON drafts without consuming AI credits.'
            }
            actionLabel={
              hasActiveFilters ? 'Reset filters' : 'Load sample draft'
            }
            onAction={
              hasActiveFilters
                ? resetFilters
                : () => {
                    setImportJsonInput(SAMPLE_PROMPT_STUDIO_IMPORT_JSON);
                    setIsImportDrawerOpen(true);
                  }
            }
          />
        ) : (
          <ul className="space-y-3" role="list">
            {filteredQuestions.map((question) => {
              const typeMeta = CLIENT_QUESTION_TYPE_OPTIONS.find(
                (opt) => opt.kind === question.questionType,
              );
              return (
                <li
                  key={question.id}
                  className="rounded-[var(--radius-lg)] border border-[var(--color-border)] bg-[var(--color-surface-raised)] p-4 sm:p-5"
                >
                  <div className="flex flex-wrap items-start justify-between gap-2">
                    <div className="flex flex-wrap items-center gap-1.5">
                      <span className="rounded-[var(--radius-sm)] bg-[var(--color-brand-primary-subtle)] px-2 py-0.5 text-xs font-semibold text-[var(--color-brand-primary-ink)]">
                        {typeMeta?.label ?? question.questionType}
                      </span>
                      <span className="rounded-[var(--radius-sm)] border border-[var(--color-border)] bg-[var(--color-surface)] px-2 py-0.5 text-xs font-medium text-[var(--color-text-muted)]">
                        {CLIENT_DIFFICULTY_LABELS[question.difficulty]}
                      </span>
                      <span className="rounded-[var(--radius-sm)] border border-[var(--color-border)] bg-[var(--color-surface)] px-2 py-0.5 font-mono text-xs font-medium text-[var(--color-text-muted)] tabular-nums">
                        +{question.marks} / -{question.negativeMarks} marks
                      </span>
                      <span
                        className={`inline-flex items-center gap-1 rounded-[var(--radius-sm)] px-2 py-0.5 text-xs font-semibold ${
                          question.verificationStatus === 'officially_verified'
                            ? 'bg-[var(--color-success-subtle)] text-[var(--color-success-ink)]'
                            : question.verificationStatus ===
                                'imported_unverified'
                              ? 'bg-[var(--color-warning-subtle)] text-[var(--color-warning-ink)]'
                              : 'border border-[var(--color-border)] bg-[var(--color-surface)] text-[var(--color-text-muted)]'
                        }`}
                      >
                        <ShieldCheck className="h-3 w-3 shrink-0" aria-hidden="true" />
                        <span>
                          {
                            CLIENT_VERIFICATION_STATUS_LABELS[
                              question.verificationStatus
                            ]
                          }
                        </span>
                      </span>
                      <span className="rounded-[var(--radius-sm)] border border-[var(--color-border)] bg-[var(--color-surface)] px-2 py-0.5 font-mono text-[11px] font-semibold text-[var(--color-text-muted)]">
                        v{question.versionNumber}
                      </span>
                    </div>

                    {isOwnerOfSelectedBank ? (
                      <Button
                        type="button"
                        variant="secondary"
                        size="sm"
                        onClick={() => {
                          handleStartEditQuestion(question);
                          setIsQuestionDrawerOpen(true);
                        }}
                      >
                        <Edit3 className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                        <span>Revise / Snapshot History (v{question.versionNumber + 1})</span>
                      </Button>
                    ) : null}
                  </div>

                  {question.passageText ? (
                    <div className="mt-3 rounded-[var(--radius-md)] border border-[var(--color-border)] bg-[var(--color-surface)] p-3 text-xs text-[var(--color-text-muted)]">
                      <p className="font-semibold text-[var(--color-text)]">
                        Case Study / Passage Context:
                      </p>
                      <p className="mt-1 whitespace-pre-wrap">
                        {question.passageText}
                      </p>
                    </div>
                  ) : null}

                  <p className="mt-3 text-sm font-medium leading-6 text-[var(--color-text)]">
                    {question.stemRichText}
                  </p>

                  {question.mediaAttachments.length > 0 ? (
                    <div className="mt-2.5 flex flex-wrap items-center gap-2 text-xs text-[var(--color-text-muted)]">
                      {question.mediaAttachments.map((media) => (
                        <span
                          key={media.id}
                          className="inline-flex items-center gap-1.5 rounded-[var(--radius-sm)] border border-[var(--color-border)] bg-[var(--color-surface)] px-2.5 py-1"
                        >
                          <ImageIcon
                            className="h-3.5 w-3.5 text-[var(--color-brand-secondary-ink)]"
                            aria-hidden="true"
                          />
                          <span>
                            {media.mediaType.toUpperCase()}: {media.filename}
                          </span>
                          {media.caption ? <span>({media.caption})</span> : null}
                        </span>
                      ))}
                    </div>
                  ) : null}

                  {question.options.length > 0 ? (
                    <ul className="mt-3 grid grid-cols-1 gap-2 sm:grid-cols-2">
                      {question.options.map((opt) => (
                        <li
                          key={opt.id}
                          className={`flex items-center gap-2 rounded-[var(--radius-md)] border px-3 py-2 text-xs ${
                            opt.isCorrect
                              ? 'border-[var(--color-success)] bg-[var(--color-success-subtle)] font-medium text-[var(--color-success-ink)]'
                              : 'border-[var(--color-border)] bg-[var(--color-surface)] text-[var(--color-text-muted)]'
                          }`}
                        >
                          <span className="font-bold">{opt.label}.</span>
                          <span>{opt.text}</span>
                          {opt.isCorrect ? (
                            <CheckCircle2
                              className="ml-auto h-3.5 w-3.5 shrink-0"
                              aria-label="Correct option"
                            />
                          ) : null}
                        </li>
                      ))}
                    </ul>
                  ) : null}

                  <div className="mt-3 flex flex-wrap items-center justify-between gap-2 border-t border-[var(--color-divider)] pt-2.5 text-xs text-[var(--color-text-muted)]">
                    <div className="flex flex-wrap items-center gap-2">
                      <span>
                        Evaluation:{' '}
                        {
                          CLIENT_EVALUATION_METHOD_LABELS[
                            question.evaluationMethod
                          ]
                        }
                      </span>
                      {question.answerKeySummary ? (
                        <span>· Answer Key: {question.answerKeySummary}</span>
                      ) : null}
                      {question.topicId ? (
                        <span>· Topic: {question.topicId}</span>
                      ) : null}
                    </div>
                    <span>Source: {question.sourceAttribution}</span>
                  </div>

                  {question.tags.length > 0 ? (
                    <div className="mt-2.5 flex flex-wrap items-center gap-1.5">
                      {question.tags.map((tag) => (
                        <span
                          key={tag}
                          className="inline-flex items-center gap-1 rounded-[var(--radius-sm)] border border-[var(--color-border)] bg-[var(--color-surface)] px-2 py-0.5 text-[11px] text-[var(--color-text-muted)]"
                        >
                          <Tag className="h-3 w-3" aria-hidden="true" />
                          {tag}
                        </span>
                      ))}
                    </div>
                  ) : null}
                </li>
              );
            })}
          </ul>
        )}
      </section>

      {/* Drawer 1: New Question Bank */}
      <ActionDrawerForm
        open={isBankDrawerOpen}
        onClose={() => setIsBankDrawerOpen(false)}
        title="Create Question Bank"
        description="Organize questions into Personal, Institutional, Community, or Verified banks."
        submitLabel="Create Question Bank"
        isSubmitting={isSubmittingBank}
        submitDisabled={isOffline}
        onSubmit={(e) => void handleCreateBank(e)}
      >
        <Input
          label="Bank Title"
          placeholder="e.g., JEE Electrostatics & Gauss Law Bank"
          value={newBankTitle}
          onChange={(e) => setNewBankTitle(e.target.value)}
          required
        />
        <Select
          label="Bank Scope"
          value={newBankScope}
          onChange={(e) =>
            setNewBankScope(e.target.value as ClientQuestionBankScope)
          }
          options={[
            { value: 'personal', label: 'Personal Bank (Private)' },
            {
              value: 'institution',
              label: activeTenantId
                ? `Institutional Bank (Tenant: ${activeTenantId})`
                : 'Institutional Bank (Requires Active Tenant)',
            },
            {
              value: 'community',
              label: 'Community Bank (Public Free)',
            },
            {
              value: 'verified',
              label: 'Verified Archive (Curated Public)',
            },
          ]}
        />
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          <Input
            label="Subject Tag / ID (Optional)"
            placeholder="e.g., physics-12"
            value={newBankSubjectId}
            onChange={(e) => setNewBankSubjectId(e.target.value)}
          />
          <Input
            label="Syllabus ID (Optional)"
            placeholder="e.g., syl-cbse-12"
            value={newBankSyllabusId}
            onChange={(e) => setNewBankSyllabusId(e.target.value)}
          />
        </div>
        <Input
          label="Attribution / Licence Note (Optional)"
          placeholder="e.g., CC-BY-4.0 or Personal Study Notes"
          value={newBankLicenceNote}
          onChange={(e) => setNewBankLicenceNote(e.target.value)}
        />
        <Textarea
          label="Description (Optional)"
          placeholder="Scope, target exam, or chapter coverage notes..."
          rows={2}
          value={newBankDescription}
          onChange={(e) => setNewBankDescription(e.target.value)}
        />
      </ActionDrawerForm>

      {/* Drawer 2: Author / Revise Question & Snapshot History */}
      <ActionDrawerForm
        open={isQuestionDrawerOpen}
        onClose={() => setIsQuestionDrawerOpen(false)}
        title={
          editingQuestionId
            ? 'Revise Question (Snapshot-Safe Versioning)'
            : 'Author New Question'
        }
        description="Supports all 15 extensible question types across Objective, Descriptive, Case-Study/Passage, and Media categories."
        submitLabel={
          editingQuestionId ? 'Save Question Revision' : 'Add Question to Bank'
        }
        isSubmitting={isSubmittingQuestion}
        submitDisabled={isOffline || !selectedBankId || !isOwnerOfSelectedBank}
        onSubmit={(e) => void handleSubmitQuestion(e)}
        className="sm:max-w-xl"
      >
        {editingQuestionId ? (
          <div className="rounded-[var(--radius-md)] border border-[var(--color-border)] bg-[var(--color-surface-raised)] p-3 text-xs text-[var(--color-text-muted)]">
            <p className="flex items-center gap-1.5 font-semibold text-[var(--color-text)]">
              <Lock className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
              <span>Snapshot History &amp; Immutability</span>
            </p>
            <p className="mt-1">
              Revising this question increments its version without changing any
              locked question copy already frozen inside published tests.
            </p>
          </div>
        ) : null}

        <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
          <Select
            label="Question Type (15 Types)"
            value={questionType}
            onChange={(e) => {
              const nextType = e.target.value as ClientQuestionTypeKind;
              setQuestionType(nextType);
              const desc = CLIENT_QUESTION_TYPE_OPTIONS.find(
                (o) => o.kind === nextType,
              );
              if (desc) {
                setEvaluationMethod(desc.defaultEvaluationMethod);
              }
            }}
            options={CLIENT_QUESTION_TYPE_OPTIONS.map((t) => ({
              value: t.kind,
              label: `${t.label} (${t.category})`,
            }))}
          />
          <Select
            label="Difficulty"
            value={difficulty}
            onChange={(e) =>
              setDifficulty(e.target.value as ClientQuestionDifficulty)
            }
            options={[
              { value: 'easy', label: 'Easy' },
              { value: 'medium', label: 'Medium' },
              { value: 'hard', label: 'Hard' },
              {
                value: 'olympiad_advanced',
                label: 'Olympiad / Advanced',
              },
            ]}
          />
          <Select
            label="Evaluation Method"
            value={evaluationMethod}
            onChange={(e) =>
              setEvaluationMethod(
                e.target.value as ClientQuestionEvaluationMethod,
              )
            }
            options={[
              {
                value: 'deterministic_auto',
                label: 'Deterministic Auto-Grading',
              },
              {
                value: 'ai_assisted_rubric',
                label: 'AI-Assisted Rubric',
              },
              {
                value: 'manual_teacher',
                label: 'Manual Teacher Grading',
              },
              {
                value: 'hybrid',
                label: 'Hybrid (Auto + Manual/AI Review)',
              },
            ]}
          />
        </div>

        {selectedTypeDescriptor.supportsPassageContext ||
        passageText.trim().length > 0 ? (
          <Textarea
            label="Case Study / Passage Context"
            placeholder="Provide the reading passage, experimental data, or case study scenario..."
            rows={3}
            value={passageText}
            onChange={(e) => setPassageText(e.target.value)}
          />
        ) : null}

        <Textarea
          label="Question Stem"
          placeholder="Write the clear question prompt, formula, or problem statement..."
          rows={3}
          value={stemRichText}
          onChange={(e) => setStemRichText(e.target.value)}
          required
        />

        {selectedTypeDescriptor.supportsOptions ? (
          <div className="space-y-3 rounded-[var(--radius-md)] border border-[var(--color-border)] bg-[var(--color-surface-raised)] p-3.5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <p className="text-xs font-semibold text-[var(--color-text)]">
                Structured Options / Choices
              </p>
              <Select
                label="Correct Option"
                value={correctOptionLabel}
                onChange={(e) => setCorrectOptionLabel(e.target.value)}
                options={
                  questionType === 'true_false'
                    ? [
                        { value: 'A', label: 'Option A (True)' },
                        { value: 'B', label: 'Option B (False)' },
                      ]
                    : [
                        { value: 'A', label: 'Option A' },
                        { value: 'B', label: 'Option B' },
                        { value: 'C', label: 'Option C' },
                        { value: 'D', label: 'Option D' },
                      ]
                }
              />
            </div>
            <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
              <Input
                label="Option A"
                placeholder={
                  questionType === 'true_false' ? 'True' : 'First choice text'
                }
                value={optionAText}
                onChange={(e) => setOptionAText(e.target.value)}
              />
              <Input
                label="Option B"
                placeholder={
                  questionType === 'true_false' ? 'False' : 'Second choice text'
                }
                value={optionBText}
                onChange={(e) => setOptionBText(e.target.value)}
              />
              {questionType !== 'true_false' ? (
                <>
                  <Input
                    label="Option C (Optional)"
                    placeholder="Third choice text"
                    value={optionCText}
                    onChange={(e) => setOptionCText(e.target.value)}
                  />
                  <Input
                    label="Option D (Optional)"
                    placeholder="Fourth choice text"
                    value={optionDText}
                    onChange={(e) => setOptionDText(e.target.value)}
                  />
                </>
              ) : null}
            </div>
          </div>
        ) : null}

        {questionType === 'media_question' || mediaFilename.trim().length > 0 ? (
          <div className="space-y-3 rounded-[var(--radius-md)] border border-[var(--color-border)] bg-[var(--color-surface-raised)] p-3.5">
            <p className="text-xs font-semibold text-[var(--color-text)]">
              Media / Diagram Attachment Metadata
            </p>
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <Input
                label="Attachment Filename"
                placeholder="e.g., circuit_diagram.svg"
                value={mediaFilename}
                onChange={(e) => setMediaFilename(e.target.value)}
              />
              <Select
                label="Media Type"
                value={mediaType}
                onChange={(e) =>
                  setMediaType(
                    e.target.value as 'image' | 'diagram' | 'audio' | 'video',
                  )
                }
                options={[
                  { value: 'diagram', label: 'Diagram / Schematic' },
                  { value: 'image', label: 'Image / Figure' },
                  { value: 'audio', label: 'Audio Clip' },
                  { value: 'video', label: 'Video Clip' },
                ]}
              />
              <Input
                label="Caption (Optional)"
                placeholder="e.g., Figure 2.1: Wheatstone Bridge"
                value={mediaCaption}
                onChange={(e) => setMediaCaption(e.target.value)}
              />
              <Input
                label="Accessible Alt Text"
                placeholder="Describe diagram for screen readers"
                value={mediaAltText}
                onChange={(e) => setMediaAltText(e.target.value)}
              />
            </div>
          </div>
        ) : null}

        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          <Input
            label="Answer Key Summary"
            placeholder="e.g., A (11.2 km/s) or numerical range"
            value={answerKeySummary}
            onChange={(e) => setAnswerKeySummary(e.target.value)}
          />
          <Input
            label="Marking Rubric / Grading Criteria"
            placeholder="Step-wise marks breakdown"
            value={rubricText}
            onChange={(e) => setRubricText(e.target.value)}
          />
        </div>

        <div className="grid grid-cols-2 gap-3">
          <Input
            label="Positive Marks"
            type="number"
            step="0.5"
            min="0.5"
            value={marks}
            onChange={(e) => setMarks(e.target.value)}
            required
          />
          <Input
            label="Negative Marks"
            type="number"
            step="0.25"
            min="0"
            value={negativeMarks}
            onChange={(e) => setNegativeMarks(e.target.value)}
          />
          <Input
            label="Topic ID (Optional)"
            placeholder="e.g., topic-gauss-law"
            value={topicId}
            onChange={(e) => setTopicId(e.target.value)}
          />
          <Select
            label="Verification Status"
            value={verificationStatus}
            onChange={(e) =>
              setVerificationStatus(
                e.target.value as ClientQuestionVerificationStatus,
              )
            }
            options={[
              { value: 'draft', label: 'Draft' },
              { value: 'user_reviewed', label: 'User Reviewed' },
              {
                value: 'community_reviewed',
                label: 'Community Reviewed',
              },
              {
                value: 'imported_unverified',
                label: 'Imported · Unverified',
              },
            ]}
          />
        </div>

        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          <Input
            label="Tags (Comma-separated)"
            placeholder="e.g., electrostatics, jee-main"
            value={tagsInput}
            onChange={(e) => setTagsInput(e.target.value)}
          />
          <Input
            label="Source Attribution & Provenance"
            placeholder="e.g., Author original or textbook"
            value={sourceAttribution}
            onChange={(e) => setSourceAttribution(e.target.value)}
          />
        </div>

        <Textarea
          label="Detailed Explanation / Solution Walkthrough (Optional)"
          placeholder="Explain why the correct answer holds and common misconceptions..."
          rows={2}
          value={explanationRichText}
          onChange={(e) => setExplanationRichText(e.target.value)}
        />

        <p className="rounded-[var(--radius-md)] border border-[var(--color-border)] bg-[var(--color-surface-raised)] px-3 py-2 text-xs text-[var(--color-text-muted)]">
          <strong>Source Verification Guard:</strong> User-created or
          AI-imported questions cannot self-assert{' '}
          <code className="font-mono">officially_verified</code> status without
          verified curator evidence.
        </p>
      </ActionDrawerForm>

      {/* Drawer 3: Prompt Studio JSON Draft Import (0 AI Credits) */}
      <ActionDrawerForm
        open={isImportDrawerOpen}
        onClose={() => setIsImportDrawerOpen(false)}
        title="Prompt Studio JSON Draft Import (0 AI Credits)"
        description="Stage external AI question batches as imported_unverified drafts without auto-publishing any test."
        submitLabel="Stage Imported Draft Questions"
        isSubmitting={isImportingDraft}
        submitDisabled={isOffline || !selectedBankId || !isOwnerOfSelectedBank}
        onSubmit={(e) => void handleImportDraftBatch(e)}
        className="sm:max-w-xl"
      >
        <div className="flex flex-wrap items-center justify-between gap-2">
          <span className="text-xs text-[var(--color-text-muted)]">
            Zero Study Buddy AI credits consumed.
          </span>
          <Button
            type="button"
            variant="secondary"
            size="sm"
            onClick={() => setImportJsonInput(SAMPLE_PROMPT_STUDIO_IMPORT_JSON)}
          >
            Load Sample Prompt Studio JSON
          </Button>
        </div>

        {lastImportSummary ? (
          <div
            role="status"
            className="rounded-[var(--radius-md)] border border-[var(--color-success)] bg-[var(--color-success-subtle)] p-3 text-xs text-[var(--color-success-ink)]"
          >
            <p className="font-semibold">
              Staged {lastImportSummary.stagedCount} draft question(s) ·{' '}
              {lastImportSummary.creditsConsumed} Study Buddy AI credits
              consumed · Auto-publish: Blocked (false)
            </p>
          </div>
        ) : null}

        <Input
          label="Import Batch Source Attribution"
          placeholder="e.g., External Claude/Gemini Physics Prompt Batch #2"
          value={importSourceLabel}
          onChange={(e) => setImportSourceLabel(e.target.value)}
        />
        <Textarea
          label="Prompt Studio Question Batch JSON"
          placeholder='Paste {"questions": [...]} or a JSON array [...] generated from Prompt Studio...'
          rows={7}
          value={importJsonInput}
          onChange={(e) => setImportJsonInput(e.target.value)}
        />
        <p className="text-xs text-[var(--color-text-muted)]">
          Imported questions always enter <strong>Imported · Unverified</strong>{' '}
          status for human review before inclusion in any Test Builder blueprint.
        </p>
      </ActionDrawerForm>
    </div>
  );
}
