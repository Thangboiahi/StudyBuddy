'use client';

import { useEffect, useMemo, useState, type FormEvent } from 'react';
import {
  AlertTriangle,
  BookOpen,
  CheckCircle2,
  Edit3,
  FileCode2,
  Filter,
  HelpCircle,
  Image as ImageIcon,
  Layers,
  Lock,
  Plus,
  RefreshCw,
  ShieldCheck,
  Sparkles,
  Tag,
} from 'lucide-react';
import { StateSurface } from '@/components/feedback/StateSurface';
import { SkeletonCard, SkeletonList } from '@/components/loading/Skeletons';
import {
  Button,
  Collapsible,
  Input,
  Select,
  Textarea,
  useToast,
} from '@/components/ui';
import {
  CLIENT_BANK_SCOPE_LABELS,
  CLIENT_DIFFICULTY_LABELS,
  CLIENT_EVALUATION_METHOD_LABELS,
  CLIENT_QUESTION_TYPE_OPTIONS,
  CLIENT_VERIFICATION_STATUS_LABELS,
  type ClientImmutableQuestionSnapshot,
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
    useState<ClientImmutableQuestionSnapshot | null>(null);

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
        snapshot?: ClientImmutableQuestionSnapshot;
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
      <div className="space-y-6">
        <StateSurface
          variant="error"
          badgeLabel="Persistence Not Configured (503)"
          title="Question Bank persistence is not configured"
          description="Question Bank storage is currently unavailable in this environment (fail-closed 503). Configure Firebase Admin credentials or use an active workspace repository to create banks, author questions, and stage Prompt Studio JSON drafts."
        />
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {/* Header Banner & Principle 15 / Snapshot Governance Strip */}
      <section
        aria-label="Question Bank & Extensible Question Engine Overview"
        className="rounded-2xl border border-border bg-surface p-5 shadow-sm"
      >
        <div className="flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
          <div className="space-y-1.5">
            <div className="flex flex-wrap items-center gap-2">
              <span className="inline-flex items-center gap-1.5 rounded-md bg-brand-primary/10 px-2.5 py-1 text-xs font-semibold text-brand-primary">
                <Layers className="h-3.5 w-3.5" aria-hidden="true" />
                Phase 8 · Reusable Question Bank &amp; Extensible Engine
              </span>
              <span className="inline-flex items-center gap-1 rounded-md bg-surface-elevated px-2.5 py-1 text-xs font-medium text-text-secondary">
                <ShieldCheck className="h-3.5 w-3.5 text-status-success" aria-hidden="true" />
                15 Question Types · 4 Scopes · Immutable Test Snapshots
              </span>
              <span className="inline-flex items-center gap-1 rounded-md bg-surface-elevated px-2.5 py-1 text-xs font-medium text-text-secondary">
                <Sparkles className="h-3.5 w-3.5 text-brand-secondary" aria-hidden="true" />
                0 AI Credits for Prompt Studio Draft Imports
              </span>
            </div>
            <h2 className="text-xl font-bold tracking-tight text-text-primary">
              Reusable Question Banks, Multi-Type Authoring &amp; Draft Staging
            </h2>
            <p className="max-w-3xl text-sm text-text-secondary">
              Organize personal, institutional, community, and verified banks.
              Author across 15 objective, descriptive, case-study, and media
              question types. Imported AI or community drafts never auto-claim
              official verification (Principle 15), and revising a question
              increments its version without altering previously published test
              snapshots.
            </p>
          </div>

          <div className="grid grid-cols-3 gap-2.5 sm:w-auto">
            <div className="rounded-xl border border-border bg-surface-elevated px-3.5 py-2.5 text-center">
              <p className="text-xs text-text-muted">Accessible Banks</p>
              <p className="text-lg font-bold text-text-primary">
                {banks.length}
              </p>
            </div>
            <div className="rounded-xl border border-border bg-surface-elevated px-3.5 py-2.5 text-center">
              <p className="text-xs text-text-muted">Questions in Bank</p>
              <p className="text-lg font-bold text-text-primary">
                {questions.length}
              </p>
            </div>
            <div className="rounded-xl border border-border bg-surface-elevated px-3.5 py-2.5 text-center">
              <p className="text-xs text-text-muted">Question Types</p>
              <p className="text-lg font-bold text-brand-primary">15</p>
            </div>
          </div>
        </div>
      </section>

      {isOffline && (
        <StateSurface
          variant="offline"
          title="You are currently offline"
          description="You can inspect loaded Question Banks and draft stems locally. Reconnect before saving new banks, revising questions, or importing Prompt Studio batches."
        />
      )}

      {errorBanner && (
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
      )}

      {/* Main 12-column responsive layout */}
      <div className="grid grid-cols-1 gap-6 xl:grid-cols-12">
        {/* Left Column (4 cols): Question Banks Directory & Create Bank Form */}
        <div className="space-y-6 xl:col-span-4">
          <section
            aria-label="Question Banks Directory"
            className="rounded-2xl border border-border bg-surface p-5 shadow-sm"
          >
            <div className="mb-4 flex items-center justify-between">
              <div>
                <h3 className="text-base font-semibold text-text-primary">
                  Question Banks
                </h3>
                <p className="text-xs text-text-secondary">
                  Select a bank to browse, author, or stage drafts
                </p>
              </div>
              <span className="rounded-md bg-surface-elevated px-2 py-0.5 text-xs font-medium text-text-secondary">
                {banks.length} total
              </span>
            </div>

            {banks.length === 0 ? (
              <StateSurface
                variant="empty"
                title="No Question Banks yet"
                description="Create your first Personal, Institutional, or Community Question Bank below to start authoring or importing questions."
                actionLabel="Create Question Bank"
                onAction={() => {
                  setNewBankTitle('Personal Exam Prep Question Bank');
                  setNewBankScope('personal');
                }}
              />
            ) : (
              <ul className="space-y-2.5" role="list">
                {banks.map((bank) => {
                  const isSelected = bank.id === selectedBankId;
                  const isOwned = bank.ownerUserId === userId;
                  return (
                    <li key={bank.id}>
                      <button
                        type="button"
                        onClick={() => void handleSelectBank(bank.id)}
                        className={`w-full rounded-xl border p-3.5 text-left transition ${
                          isSelected
                            ? 'border-brand-primary bg-brand-primary/5 shadow-xs'
                            : 'border-border bg-surface-elevated/50 hover:border-brand-primary/40 hover:bg-surface-elevated'
                        }`}
                        aria-current={isSelected ? 'true' : undefined}
                      >
                        <div className="flex items-start justify-between gap-2">
                          <span className="font-semibold text-text-primary">
                            {bank.title}
                          </span>
                          <span className="shrink-0 rounded-md border border-border bg-surface px-2 py-0.5 text-[11px] font-medium text-text-secondary">
                            {CLIENT_BANK_SCOPE_LABELS[bank.scope]}
                          </span>
                        </div>
                        {bank.description && (
                          <p className="mt-1 line-clamp-2 text-xs text-text-secondary">
                            {bank.description}
                          </p>
                        )}
                        <div className="mt-2 flex flex-wrap items-center gap-1.5 text-[11px] text-text-muted">
                          <span className="rounded bg-surface px-1.5 py-0.5">
                            {isOwned ? 'Owner (Read/Write)' : 'Shared Read'}
                          </span>
                          {bank.subjectId && (
                            <span className="rounded bg-surface px-1.5 py-0.5">
                              Subject: {bank.subjectId}
                            </span>
                          )}
                          {bank.syllabusId && (
                            <span className="rounded bg-surface px-1.5 py-0.5">
                              Syllabus: {bank.syllabusId}
                            </span>
                          )}
                          {bank.licenceNote && (
                            <span className="rounded bg-surface px-1.5 py-0.5">
                              Licence: {bank.licenceNote}
                            </span>
                          )}
                        </div>
                      </button>
                    </li>
                  );
                })}
              </ul>
            )}
          </section>

          {/* Create Question Bank Form */}
          <section
            aria-label="Create Question Bank"
            className="rounded-2xl border border-border bg-surface p-5 shadow-sm"
          >
            <div className="mb-3 flex items-center gap-2">
              <Plus className="h-4 w-4 text-brand-primary" aria-hidden="true" />
              <h3 className="text-base font-semibold text-text-primary">
                Create Question Bank
              </h3>
            </div>
            <form onSubmit={(e) => void handleCreateBank(e)} className="space-y-3.5">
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
              <Button
                type="submit"
                variant="primary"
                isLoading={isSubmittingBank}
                disabled={isOffline}
                className="w-full"
              >
                Create Question Bank
              </Button>
            </form>
          </section>
        </div>

        {/* Right Column (8 cols): Questions Browser, Multi-Type Author/Revise, & Prompt Studio Draft Import */}
        <div className="space-y-6 xl:col-span-8">
          {/* Questions & Filters Panel */}
          <section
            aria-label="Questions and Filters"
            className="rounded-2xl border border-border bg-surface p-5 shadow-sm"
          >
            <div className="mb-4 flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
              <div>
                <h3 className="text-base font-semibold text-text-primary">
                  {selectedBank
                    ? `Questions in "${selectedBank.title}"`
                    : 'Questions & Filters'}
                </h3>
                <p className="text-xs text-text-secondary">
                  Filter by question type, difficulty, verification status, or
                  keyword across stems, rubrics, and tags
                </p>
              </div>
              {hasActiveFilters && (
                <Button
                  type="button"
                  variant="ghost"
                  size="sm"
                  onClick={resetFilters}
                >
                  <RefreshCw className="mr-1.5 h-3.5 w-3.5" aria-hidden="true" />
                  Reset filters
                </Button>
              )}
            </div>

            {/* Filter controls */}
            <div className="mb-4 grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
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
                description="Select or create a Question Bank on the left to inspect or author questions."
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
                    : 'Use the Multi-Type Question Authoring form or Prompt Studio Draft Import panel below to add questions.'
                }
                actionLabel={
                  hasActiveFilters ? 'Reset filters' : 'Load sample draft'
                }
                onAction={
                  hasActiveFilters
                    ? resetFilters
                    : () => setImportJsonInput(SAMPLE_PROMPT_STUDIO_IMPORT_JSON)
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
                      className="rounded-xl border border-border bg-surface-elevated/40 p-4"
                    >
                      <div className="flex flex-wrap items-start justify-between gap-2">
                        <div className="flex flex-wrap items-center gap-1.5">
                          <span className="rounded-md bg-brand-primary/10 px-2 py-0.5 text-xs font-semibold text-brand-primary">
                            {typeMeta?.label ?? question.questionType}
                          </span>
                          <span className="rounded-md border border-border bg-surface px-2 py-0.5 text-xs font-medium text-text-secondary">
                            {CLIENT_DIFFICULTY_LABELS[question.difficulty]}
                          </span>
                          <span className="rounded-md border border-border bg-surface px-2 py-0.5 text-xs font-medium text-text-secondary">
                            +{question.marks} / -{question.negativeMarks} marks
                          </span>
                          <span
                            className={`rounded-md px-2 py-0.5 text-xs font-semibold ${
                              question.verificationStatus ===
                              'officially_verified'
                                ? 'bg-status-success/15 text-status-success'
                                : question.verificationStatus ===
                                    'imported_unverified'
                                  ? 'bg-status-warning/15 text-status-warning'
                                  : 'bg-surface text-text-secondary'
                            }`}
                          >
                            {
                              CLIENT_VERIFICATION_STATUS_LABELS[
                                question.verificationStatus
                              ]
                            }
                          </span>
                          <span className="rounded-md bg-surface px-2 py-0.5 font-mono text-[11px] font-semibold text-text-muted">
                            v{question.versionNumber}
                          </span>
                        </div>

                        {isOwnerOfSelectedBank && (
                          <Button
                            type="button"
                            variant="secondary"
                            size="sm"
                            onClick={() => handleStartEditQuestion(question)}
                          >
                            <Edit3
                              className="mr-1.5 h-3.5 w-3.5"
                              aria-hidden="true"
                            />
                            Revise (v{question.versionNumber + 1})
                          </Button>
                        )}
                      </div>

                      {question.passageText && (
                        <div className="mt-2.5 rounded-lg border border-border bg-surface p-3 text-xs text-text-secondary">
                          <p className="font-semibold text-text-primary">
                            Case Study / Passage Context:
                          </p>
                          <p className="mt-1 whitespace-pre-wrap">
                            {question.passageText}
                          </p>
                        </div>
                      )}

                      <p className="mt-2.5 text-sm font-medium text-text-primary">
                        {question.stemRichText}
                      </p>

                      {question.mediaAttachments.length > 0 && (
                        <div className="mt-2 flex flex-wrap items-center gap-2 text-xs text-text-secondary">
                          {question.mediaAttachments.map((media) => (
                            <span
                              key={media.id}
                              className="inline-flex items-center gap-1.5 rounded-md border border-border bg-surface px-2.5 py-1"
                            >
                              <ImageIcon
                                className="h-3.5 w-3.5 text-brand-secondary"
                                aria-hidden="true"
                              />
                              <span>
                                {media.mediaType.toUpperCase()}:{' '}
                                {media.filename}
                              </span>
                              {media.caption && (
                                <span className="text-text-muted">
                                  ({media.caption})
                                </span>
                              )}
                            </span>
                          ))}
                        </div>
                      )}

                      {question.options.length > 0 && (
                        <ul className="mt-2.5 grid grid-cols-1 gap-1.5 sm:grid-cols-2">
                          {question.options.map((opt) => (
                            <li
                              key={opt.id}
                              className={`flex items-center gap-2 rounded-lg border px-2.5 py-1.5 text-xs ${
                                opt.isCorrect
                                  ? 'border-status-success/40 bg-status-success/10 font-medium text-text-primary'
                                  : 'border-border bg-surface text-text-secondary'
                              }`}
                            >
                              <span className="font-bold">{opt.label}.</span>
                              <span>{opt.text}</span>
                              {opt.isCorrect && (
                                <CheckCircle2
                                  className="ml-auto h-3.5 w-3.5 shrink-0 text-status-success"
                                  aria-label="Correct option"
                                />
                              )}
                            </li>
                          ))}
                        </ul>
                      )}

                      <div className="mt-3 flex flex-wrap items-center justify-between gap-2 border-t border-border/60 pt-2.5 text-xs text-text-muted">
                        <div className="flex flex-wrap items-center gap-2">
                          <span>
                            Evaluation:{' '}
                            {
                              CLIENT_EVALUATION_METHOD_LABELS[
                                question.evaluationMethod
                              ]
                            }
                          </span>
                          {question.answerKeySummary && (
                            <span>
                              · Answer Key: {question.answerKeySummary}
                            </span>
                          )}
                          {question.topicId && (
                            <span>· Topic: {question.topicId}</span>
                          )}
                        </div>
                        <span>Source: {question.sourceAttribution}</span>
                      </div>

                      {question.tags.length > 0 && (
                        <div className="mt-2 flex flex-wrap items-center gap-1.5">
                          {question.tags.map((tag) => (
                            <span
                              key={tag}
                              className="inline-flex items-center gap-1 rounded bg-surface px-2 py-0.5 text-[11px] text-text-secondary"
                            >
                              <Tag className="h-3 w-3" aria-hidden="true" />
                              {tag}
                            </span>
                          ))}
                        </div>
                      )}
                    </li>
                  );
                })}
              </ul>
            )}
          </section>

          {/* Author & Revise Question Panel */}
          <section
            aria-label="Author and Revise Question"
            className="rounded-2xl border border-border bg-surface p-5 shadow-sm"
          >
            <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
              <div>
                <h3 className="text-base font-semibold text-text-primary">
                  {editingQuestionId
                    ? 'Revise Question (Snapshot-Safe Versioning)'
                    : 'Author New Question'}
                </h3>
                <p className="text-xs text-text-secondary">
                  Supports all 15 extensible question types across Objective,
                  Descriptive, Case-Study/Passage, and Media categories
                </p>
              </div>
              {editingQuestionId && (
                <Button
                  type="button"
                  variant="ghost"
                  size="sm"
                  onClick={resetQuestionForm}
                >
                  Cancel Revision
                </Button>
              )}
            </div>

            {lastCapturedSnapshot && (
              <div
                role="status"
                className="mb-4 rounded-xl border border-status-info/40 bg-status-info/10 p-3.5 text-xs text-text-primary"
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="font-semibold">
                    Immutable Snapshot Preview Captured:{' '}
                    <code>{lastCapturedSnapshot.snapshotId}</code> (Source v
                    {lastCapturedSnapshot.sourceVersionNumber})
                  </span>
                  <button
                    type="button"
                    onClick={() => setLastCapturedSnapshot(null)}
                    className="text-xs underline"
                  >
                    Hide
                  </button>
                </div>
                <p className="mt-1 text-text-secondary">
                  Future published tests freeze question snapshots at publish
                  time. Further edits to question{' '}
                  <code>{lastCapturedSnapshot.sourceQuestionId}</code> increment
                  its version number without mutating prior test snapshots.
                </p>
              </div>
            )}

            {questionActionError && (
              <div
                role="alert"
                className="mb-4 flex flex-wrap items-center justify-between gap-2 rounded-xl border border-status-danger/40 bg-status-danger/10 p-3.5 text-xs text-text-primary"
              >
                <div className="flex items-center gap-2">
                  <AlertTriangle
                    className="h-4 w-4 shrink-0 text-status-danger"
                    aria-hidden="true"
                  />
                  <span>
                    <strong>Authoring / revision error:</strong>{' '}
                    {questionActionError} (Your in-progress question draft is
                    preserved below.)
                  </span>
                </div>
                <Button
                  type="button"
                  variant="ghost"
                  size="sm"
                  onClick={() => setQuestionActionError(null)}
                >
                  Dismiss
                </Button>
              </div>
            )}

            <form
              onSubmit={(e) => void handleSubmitQuestion(e)}
              className="space-y-4"
            >
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
                <Select
                  label="Question Type (15 Extensible Types)"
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

              {(selectedTypeDescriptor.supportsPassageContext ||
                passageText.trim().length > 0) && (
                <Textarea
                  label="Case Study / Passage Context (Required for Case Study & Passage-Based Types)"
                  placeholder="Provide the reading passage, experimental data, or case study scenario shared by this question..."
                  rows={3}
                  value={passageText}
                  onChange={(e) => setPassageText(e.target.value)}
                />
              )}

              <Textarea
                label="Question Stem"
                placeholder="Write the clear question prompt, formula, or problem statement..."
                rows={3}
                value={stemRichText}
                onChange={(e) => setStemRichText(e.target.value)}
                required
              />

              {selectedTypeDescriptor.supportsOptions && (
                <div className="rounded-xl border border-border bg-surface-elevated/40 p-3.5 space-y-3">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <p className="text-xs font-semibold text-text-primary">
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
                        questionType === 'true_false'
                          ? 'True'
                          : 'First choice text'
                      }
                      value={optionAText}
                      onChange={(e) => setOptionAText(e.target.value)}
                    />
                    <Input
                      label="Option B"
                      placeholder={
                        questionType === 'true_false'
                          ? 'False'
                          : 'Second choice text'
                      }
                      value={optionBText}
                      onChange={(e) => setOptionBText(e.target.value)}
                    />
                    {questionType !== 'true_false' && (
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
                    )}
                  </div>
                </div>
              )}

              {(questionType === 'media_question' ||
                mediaFilename.trim().length > 0) && (
                <div className="rounded-xl border border-border bg-surface-elevated/40 p-3.5 space-y-3">
                  <p className="text-xs font-semibold text-text-primary">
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
                          e.target.value as
                            | 'image'
                            | 'diagram'
                            | 'audio'
                            | 'video',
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
              )}

              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                <Input
                  label="Answer Key Summary"
                  placeholder="e.g., A (11.2 km/s) or numerical range"
                  value={answerKeySummary}
                  onChange={(e) => setAnswerKeySummary(e.target.value)}
                />
                <Input
                  label="Marking Rubric / Grading Criteria"
                  placeholder="Step-wise marks breakdown for descriptive/hybrid grading"
                  value={rubricText}
                  onChange={(e) => setRubricText(e.target.value)}
                />
              </div>

              <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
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
                  placeholder="e.g., electrostatics, jee-main, pyq-style"
                  value={tagsInput}
                  onChange={(e) => setTagsInput(e.target.value)}
                />
                <Input
                  label="Source Attribution & Provenance"
                  placeholder="e.g., Author original or textbook exercises"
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

              <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-border bg-surface-elevated/50 px-3.5 py-2.5 text-xs text-text-secondary">
                <span>
                  <strong>Principle 15 Provenance Guard:</strong> User-created
                  or AI-imported questions cannot self-assert{' '}
                  <code>officially_verified</code> status without verified
                  curator evidence.
                </span>
                <Button
                  type="submit"
                  variant="primary"
                  isLoading={isSubmittingQuestion}
                  disabled={
                    isOffline || !selectedBankId || !isOwnerOfSelectedBank
                  }
                >
                  {editingQuestionId
                    ? 'Save Question Revision'
                    : 'Add Question to Bank'}
                </Button>
              </div>
            </form>
          </section>

          {/* Prompt Studio Draft Import Panel */}
          <section
            aria-label="Prompt Studio Draft Import"
            className="rounded-2xl border border-border bg-surface p-5 shadow-sm"
          >
            <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <FileCode2
                  className="h-4 w-4 text-brand-secondary"
                  aria-hidden="true"
                />
                <div>
                  <h3 className="text-base font-semibold text-text-primary">
                    Prompt Studio JSON Draft Import (0 AI Credits)
                  </h3>
                  <p className="text-xs text-text-secondary">
                    Stage external AI question batches as{' '}
                    <code>imported_unverified</code> drafts without
                    auto-publishing any test
                  </p>
                </div>
              </div>
              <Button
                type="button"
                variant="secondary"
                size="sm"
                onClick={() =>
                  setImportJsonInput(SAMPLE_PROMPT_STUDIO_IMPORT_JSON)
                }
              >
                Load Sample Prompt Studio JSON
              </Button>
            </div>

            {lastImportSummary && (
              <div
                role="status"
                className="mb-4 rounded-xl border border-status-success/40 bg-status-success/10 p-3.5 text-xs text-text-primary"
              >
                <p className="font-semibold">
                  Staged {lastImportSummary.stagedCount} draft question(s) ·{' '}
                  {lastImportSummary.creditsConsumed} Study Buddy AI credits
                  consumed · Auto-publish: Blocked (false)
                </p>
                {lastImportSummary.skippedCount > 0 && (
                  <p className="mt-1 text-text-secondary">
                    Skipped {lastImportSummary.skippedCount} duplicate or
                    malformed item(s).
                  </p>
                )}
                {lastImportSummary.warnings.length > 0 && (
                  <ul className="mt-1.5 list-disc pl-4 text-text-secondary">
                    {lastImportSummary.warnings.map((w, idx) => (
                      <li key={idx}>{w}</li>
                    ))}
                  </ul>
                )}
              </div>
            )}

            {importActionError && (
              <div
                role="alert"
                className="mb-4 flex flex-wrap items-center justify-between gap-2 rounded-xl border border-status-danger/40 bg-status-danger/10 p-3.5 text-xs text-text-primary"
              >
                <div className="flex items-center gap-2">
                  <AlertTriangle
                    className="h-4 w-4 shrink-0 text-status-danger"
                    aria-hidden="true"
                  />
                  <span>
                    <strong>Draft import error:</strong> {importActionError}{' '}
                    (Your pasted JSON payload is preserved below for editing.)
                  </span>
                </div>
                <div className="flex items-center gap-2">
                  <Button
                    type="button"
                    variant="secondary"
                    size="sm"
                    onClick={() => {
                      setImportJsonInput(SAMPLE_PROMPT_STUDIO_IMPORT_JSON);
                      setImportActionError(null);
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
            )}

            <form
              onSubmit={(e) => void handleImportDraftBatch(e)}
              className="space-y-3.5"
            >
              <Input
                label="Import Batch Source Attribution"
                placeholder="e.g., External Claude/Gemini Physics Prompt Batch #2"
                value={importSourceLabel}
                onChange={(e) => setImportSourceLabel(e.target.value)}
              />
              <Textarea
                label="Prompt Studio Question Batch JSON"
                placeholder='Paste {"questions": [...]} or a JSON array [...] generated from Prompt Studio...'
                rows={6}
                value={importJsonInput}
                onChange={(e) => setImportJsonInput(e.target.value)}
              />
              <div className="flex flex-wrap items-center justify-between gap-3">
                <span className="text-xs text-text-muted">
                  Imported questions always enter{' '}
                  <strong>Imported · Unverified</strong> status for human review
                  before inclusion in any Test Builder blueprint.
                </span>
                <Button
                  type="submit"
                  variant="secondary"
                  isLoading={isImportingDraft}
                  disabled={
                    isOffline || !selectedBankId || !isOwnerOfSelectedBank
                  }
                >
                  Stage Imported Draft Questions
                </Button>
              </div>
            </form>
          </section>
        </div>
      </div>
    </div>
  );
}
