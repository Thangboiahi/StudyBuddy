'use client';

import { useEffect, useState, type FormEvent } from 'react';
import Link from 'next/link';
import {
  ArrowRight,
  BookOpen,
  Check,
  Copy,
  Download,
  Printer,
  ShieldCheck,
  Sparkles,
} from 'lucide-react';
import { StateSurface } from '@/components/feedback/StateSurface';
import { SkeletonCard, SkeletonList } from '@/components/loading/Skeletons';
import {
  Button,
  Collapsible,
  Input,
  Select,
  Tabs,
  Textarea,
  useToast,
  type TabItem,
} from '@/components/ui';
import {
  PROMPT_STUDIO_GUIDANCE_LIBRARY,
  PROMPT_STUDIO_TASK_OPTIONS,
  type GuidanceGuide,
  type PromptSpecView,
  type PromptTaskKindView,
} from './promptStudioClientTypes';

const CSRF_HEADER_NAME = 'x-studybuddy-csrf';
const CSRF_HEADER_VALUE = '1';

export interface PromptStudioViewProps {
  readonly initialPromptSpec: PromptSpecView | null;
  readonly guidanceGuides?: readonly GuidanceGuide[];
  readonly initialError?: string | null;
}

interface ApiErrorPayload {
  readonly error?: {
    readonly code?: string;
    readonly message?: string;
  };
}

function downloadTextBlob(
  content: string,
  filename: string,
  mimeType: string,
): void {
  if (typeof window === 'undefined' || typeof document === 'undefined') {
    return;
  }
  const blob = new Blob([content], { type: mimeType });
  const url = window.URL.createObjectURL(blob);
  const anchor = document.createElement('a');
  anchor.href = url;
  anchor.download = filename;
  document.body.appendChild(anchor);
  anchor.click();
  document.body.removeChild(anchor);
  window.URL.revokeObjectURL(url);
}

export function PromptStudioView({
  initialPromptSpec,
  guidanceGuides = PROMPT_STUDIO_GUIDANCE_LIBRARY,
  initialError = null,
}: PromptStudioViewProps) {
  const { pushToast } = useToast();

  const [activeTab, setActiveTab] = useState('generator');
  const [promptSpec, setPromptSpec] = useState<PromptSpecView | null>(
    initialPromptSpec,
  );
  const [guides, setGuides] = useState<readonly GuidanceGuide[]>(guidanceGuides);
  const [isGenerating, setIsGenerating] = useState(false);
  const [loadError, setLoadError] = useState<string | null>(initialError);
  const [isOffline, setIsOffline] = useState(false);
  const [copiedPrompt, setCopiedPrompt] = useState(false);

  const [taskKind, setTaskKind] = useState<PromptTaskKindView>(
    initialPromptSpec?.taskKind ?? 'syllabus_extraction',
  );
  const [subject, setSubject] = useState('');
  const [examination, setExamination] = useState('');
  const [syllabusTitle, setSyllabusTitle] = useState('');
  const [bookTitle, setBookTitle] = useState('');
  const [bookEdition, setBookEdition] = useState('');
  const [chapterRange, setChapterRange] = useState('');
  const [batchSize, setBatchSize] = useState('');
  const [continuationHint, setContinuationHint] = useState('');
  const [sourceNotes, setSourceNotes] = useState('');
  const [guideCategory, setGuideCategory] = useState<string>('all');

  useEffect(() => {
    if (typeof window === 'undefined') {
      return;
    }
    const syncOnline = () => {
      setIsOffline(!window.navigator.onLine);
    };
    syncOnline();
    window.addEventListener('online', syncOnline);
    window.addEventListener('offline', syncOnline);
    return () => {
      window.removeEventListener('online', syncOnline);
      window.removeEventListener('offline', syncOnline);
    };
  }, []);

  async function handleGeneratePrompt(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (isGenerating) {
      return;
    }

    if (typeof window !== 'undefined' && !window.navigator.onLine) {
      setIsOffline(true);
      pushToast({
        variant: 'warning',
        title: 'Offline mode',
        description:
          'Reconnect to generate a customized external AI prompt from the server.',
      });
      return;
    }

    const parsedBatch = batchSize.trim() ? Number(batchSize.trim()) : undefined;
    if (
      parsedBatch !== undefined &&
      (!Number.isInteger(parsedBatch) || parsedBatch < 1 || parsedBatch > 200)
    ) {
      pushToast({
        variant: 'warning',
        title: 'Invalid batch size',
        description: 'Batch size must be a whole number between 1 and 200.',
      });
      return;
    }

    setIsGenerating(true);
    setLoadError(null);
    try {
      const response = await fetch('/api/workspace/prompt-studio', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          [CSRF_HEADER_NAME]: CSRF_HEADER_VALUE,
        },
        body: JSON.stringify({
          taskKind,
          subject: subject.trim() || undefined,
          examination: examination.trim() || undefined,
          syllabusTitle: syllabusTitle.trim() || undefined,
          bookTitle: bookTitle.trim() || undefined,
          bookEdition: bookEdition.trim() || undefined,
          chapterRange: chapterRange.trim() || undefined,
          sourceNotes: sourceNotes.trim() || undefined,
          batchSize: parsedBatch,
          continuationHint: continuationHint.trim() || undefined,
        }),
      });

      const payload = (await response.json().catch(() => ({}))) as {
        promptSpec?: PromptSpecView;
        guidanceGuides?: readonly GuidanceGuide[];
      } & ApiErrorPayload;

      if (!response.ok || !payload.promptSpec) {
        throw new Error(
          payload.error?.message ?? 'Unable to generate external AI prompt.',
        );
      }

      setPromptSpec(payload.promptSpec);
      if (payload.guidanceGuides && payload.guidanceGuides.length > 0) {
        setGuides(payload.guidanceGuides);
      }
      setCopiedPrompt(false);
      pushToast({
        variant: 'success',
        title: 'Prompt generated (0 AI credits)',
        description:
          'Copy or download this structured prompt for your external AI assistant.',
      });
    } catch (error) {
      const message =
        error instanceof Error
          ? error.message
          : 'Unable to build prompt specification.';
      setLoadError(message);
      pushToast({
        variant: 'danger',
        title: 'Prompt generation failed',
        description: message,
      });
    } finally {
      setIsGenerating(false);
    }
  }

  async function handleCopyPrompt() {
    if (!promptSpec) {
      return;
    }
    try {
      if (
        typeof navigator !== 'undefined' &&
        navigator.clipboard &&
        typeof navigator.clipboard.writeText === 'function'
      ) {
        await navigator.clipboard.writeText(promptSpec.promptText);
        setCopiedPrompt(true);
        pushToast({
          variant: 'success',
          title: 'Prompt copied',
          description: 'Zero Study Buddy AI credits consumed.',
        });
      } else {
        throw new Error('Clipboard API is unavailable in this browser context.');
      }
    } catch {
      pushToast({
        variant: 'warning',
        title: 'Copy fallback',
        description:
          'Select the prompt text below or use Download .txt to export it.',
      });
    }
  }

  function handleDownloadPrompt() {
    if (!promptSpec) {
      return;
    }
    downloadTextBlob(
      promptSpec.promptText,
      `study-buddy-${promptSpec.taskKind}-prompt-v1.txt`,
      'text/plain;charset=utf-8',
    );
    pushToast({
      variant: 'success',
      title: 'Prompt downloaded',
      description: 'Saved as a UTF-8 .txt prompt file (0 credits used).',
    });
  }

  function handleDownloadGuide(guide: GuidanceGuide) {
    downloadTextBlob(
      guide.markdownBody,
      guide.filename,
      'text/markdown;charset=utf-8',
    );
    pushToast({
      variant: 'success',
      title: 'Guide downloaded',
      description: `${guide.filename} saved for offline reference.`,
    });
  }

  function handlePrintGuides() {
    if (typeof window !== 'undefined' && typeof window.print === 'function') {
      window.print();
    }
  }

  const filteredGuides =
    guideCategory === 'all'
      ? guides
      : guides.filter((g) => g.category === guideCategory);

  const generatorTabContent = (
    <div className="space-y-6">
      <section
        aria-labelledby="prompt-builder-form-heading"
        className="rounded-xl border border-[var(--color-border)] bg-[var(--color-surface)] p-5 shadow-[var(--shadow-sm)]"
      >
        <h2
          id="prompt-builder-form-heading"
          className="text-base font-semibold text-[var(--color-text)]"
        >
          Configure External-AI Prompt
        </h2>
        <p className="mt-0.5 text-xs text-[var(--color-text-muted)]">
          Generates a versioned <code className="font-mono">schema_version: 1.0.0</code>{' '}
          prompt tailored to your subject, book edition, and continuation batch.
        </p>

        <form
          onSubmit={(event) => void handleGeneratePrompt(event)}
          className="mt-4 space-y-4"
          noValidate
        >
          <div className="grid gap-4 sm:grid-cols-2">
            <Select
              label="Prompt task"
              name="taskKind"
              options={PROMPT_STUDIO_TASK_OPTIONS}
              value={taskKind}
              onChange={(event) =>
                setTaskKind(event.target.value as PromptTaskKindView)
              }
            />
            <Input
              label="Batch size (optional)"
              name="batchSize"
              type="number"
              min={1}
              max={200}
              placeholder="e.g., 15"
              value={batchSize}
              onChange={(event) => setBatchSize(event.target.value)}
            />
          </div>

          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            <Input
              label="Subject"
              name="subject"
              placeholder="e.g., Indian Polity / Calculus"
              maxLength={160}
              value={subject}
              onChange={(event) => setSubject(event.target.value)}
            />
            <Input
              label="Examination / Standard"
              name="examination"
              placeholder="e.g., A-Level / Independent"
              maxLength={160}
              value={examination}
              onChange={(event) => setExamination(event.target.value)}
            />
            <Input
              label="Syllabus title"
              name="syllabusTitle"
              placeholder="e.g., Core Mechanics 2026"
              maxLength={200}
              value={syllabusTitle}
              onChange={(event) => setSyllabusTitle(event.target.value)}
            />
            <Input
              label="Book title (optional)"
              name="bookTitle"
              placeholder="e.g., University Physics"
              maxLength={200}
              value={bookTitle}
              onChange={(event) => setBookTitle(event.target.value)}
            />
            <Input
              label="Book edition (optional)"
              name="bookEdition"
              placeholder="e.g., 15th Edition"
              maxLength={100}
              value={bookEdition}
              onChange={(event) => setBookEdition(event.target.value)}
            />
            <Input
              label="Chapter range (optional)"
              name="chapterRange"
              placeholder="e.g., Chapters 1-4"
              maxLength={160}
              value={chapterRange}
              onChange={(event) => setChapterRange(event.target.value)}
            />
          </div>

          <Input
            label="Batch continuation marker (optional)"
            name="continuationHint"
            placeholder="e.g., Resume after Chapter 4 Section 4.2"
            maxLength={300}
            value={continuationHint}
            onChange={(event) => setContinuationHint(event.target.value)}
          />

          <Textarea
            label="User source notes or outline excerpt"
            name="sourceNotes"
            rows={4}
            maxLength={4000}
            placeholder="Paste table of contents, syllabus bullets, or study goals so your external AI avoids inventing facts..."
            value={sourceNotes}
            onChange={(event) => setSourceNotes(event.target.value)}
          />

          <div className="flex flex-wrap items-center gap-3">
            <Button
              type="submit"
              variant="primary"
              isLoading={isGenerating}
              loadingLabel="Building prompt..."
            >
              <Sparkles className="h-4 w-4 shrink-0" aria-hidden="true" />
              <span>Generate Prompt (0 Credits)</span>
            </Button>

            <Link
              href="/app/imports"
              className="inline-flex min-h-11 items-center gap-2 rounded-[var(--radius-md)] border border-[var(--color-border)] bg-[var(--color-surface-raised)] px-3.5 py-2 text-xs font-medium text-[var(--color-text)] transition-colors hover:bg-[var(--color-brand-primary-subtle)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--color-focus)]"
            >
              <span>Paste Output into JSON Import Centre</span>
              <ArrowRight className="h-4 w-4 shrink-0" aria-hidden="true" />
            </Link>
          </div>
        </form>
      </section>

      {isGenerating ? (
        <div className="space-y-4">
          <SkeletonCard />
          <SkeletonList rows={3} />
        </div>
      ) : !promptSpec ? (
        <StateSurface
          variant="empty"
          badgeLabel="No prompt built yet"
          title="Generate a structured external-AI prompt above"
          description="Prompt Studio packages all 8 authoring rules, schema_version 1.0.0 contract, and provenance checks with 0 Study Buddy AI credits consumed."
        />
      ) : (
        <section
          aria-labelledby="generated-prompt-heading"
          className="rounded-xl border border-[var(--color-border)] bg-[var(--color-surface)] p-5 shadow-[var(--shadow-sm)]"
        >
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div>
              <h2
                id="generated-prompt-heading"
                className="text-base font-semibold text-[var(--color-text)]"
              >
                Generated External-AI Prompt
              </h2>
              <p className="mt-0.5 text-xs text-[var(--color-text-muted)] tabular-nums">
                Task: <code className="font-mono">{promptSpec.taskKind}</code> · Schema{' '}
                <code className="font-mono">{promptSpec.expectedSchemaVersion}</code> ·{' '}
                <strong>{promptSpec.creditsConsumed} Study Buddy AI credits</strong>
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <Button
                type="button"
                size="sm"
                variant="primary"
                onClick={() => void handleCopyPrompt()}
              >
                {copiedPrompt ? (
                  <Check className="h-4 w-4 shrink-0" aria-hidden="true" />
                ) : (
                  <Copy className="h-4 w-4 shrink-0" aria-hidden="true" />
                )}
                <span>{copiedPrompt ? 'Copied' : 'Copy prompt'}</span>
              </Button>
              <Button
                type="button"
                size="sm"
                variant="secondary"
                onClick={handleDownloadPrompt}
              >
                <Download className="h-4 w-4 shrink-0" aria-hidden="true" />
                <span>Download .txt</span>
              </Button>
            </div>
          </div>

          <pre className="sb-scroll-surface mt-4 max-h-96 overflow-auto rounded-lg border border-[var(--color-border)] bg-[var(--color-surface-raised)] p-4 font-mono text-xs leading-5 whitespace-pre-wrap text-[var(--color-text)]">
            {promptSpec.promptText}
          </pre>

          <div className="mt-4 space-y-2 rounded-lg border border-[var(--color-border)] bg-[var(--color-surface-raised)] p-4">
            <p className="text-xs font-semibold text-[var(--color-text)]">
              Prompt Safety &amp; Review Checklist
            </p>
            <ul className="list-disc space-y-1 pl-4 text-xs text-[var(--color-text-muted)]">
              {promptSpec.guidanceChecklist.map((rule) => (
                <li key={rule}>{rule}</li>
              ))}
            </ul>
          </div>
        </section>
      )}
    </div>
  );

  const guidanceTabContent = (
    <div className="space-y-4">
      <section
        aria-labelledby="guidance-library-heading"
        className="rounded-xl border border-[var(--color-border)] bg-[var(--color-surface)] p-5 shadow-[var(--shadow-sm)]"
      >
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2">
            <BookOpen
              className="h-4 w-4 shrink-0 text-[var(--color-brand-primary-ink)]"
              aria-hidden="true"
            />
            <div>
              <h2
                id="guidance-library-heading"
                className="text-base font-semibold text-[var(--color-text)]"
              >
                External AI &amp; Import Guidance Library
              </h2>
              <p className="text-xs text-[var(--color-text-muted)]">
                Printable and downloadable Markdown checklists for clean JSON authoring.
              </p>
            </div>
          </div>

          <Button
            type="button"
            size="sm"
            variant="secondary"
            onClick={handlePrintGuides}
          >
            <Printer className="h-4 w-4 shrink-0" aria-hidden="true" />
            <span>Print Guides</span>
          </Button>
        </div>

        <div className="mt-4 flex flex-wrap items-center gap-2">
          {(['all', 'syllabus', 'books', 'planner', 'resources', 'batching', 'import'] as const).map(
            (cat) => (
              <Button
                key={cat}
                type="button"
                size="sm"
                variant={guideCategory === cat ? 'primary' : 'secondary'}
                onClick={() => setGuideCategory(cat)}
              >
                {cat === 'all' ? 'All topics' : cat}
              </Button>
            ),
          )}
        </div>
      </section>

      {filteredGuides.length === 0 ? (
        <StateSurface
          compact
          variant="empty"
          badgeLabel="No matching guides"
          title="No guides match this category"
          description="Reset to all topics to inspect every downloadable Markdown checklist."
          actionLabel="Show all guides"
          onAction={() => setGuideCategory('all')}
        />
      ) : (
        <div className="grid gap-4 lg:grid-cols-2">
          {filteredGuides.map((guide) => (
            <article
              key={guide.id}
              className="flex flex-col justify-between rounded-xl border border-[var(--color-border)] bg-[var(--color-surface)] p-5 shadow-[var(--shadow-sm)]"
            >
              <div className="space-y-2">
                <span className="inline-flex rounded-[var(--radius-sm)] border border-[var(--color-border)] bg-[var(--color-surface-raised)] px-2 py-0.5 font-mono text-xs text-[var(--color-text-muted)]">
                  {guide.category}
                </span>
                <h3 className="text-sm font-semibold text-[var(--color-text)]">
                  {guide.title}
                </h3>
                <p className="text-xs leading-5 text-[var(--color-text-muted)]">
                  {guide.summary}
                </p>
              </div>

              <div className="mt-4 space-y-3">
                <Collapsible
                  title="Preview Markdown checklist"
                  description={guide.filename}
                >
                  <pre className="whitespace-pre-wrap font-mono text-xs leading-5 text-[var(--color-text)]">
                    {guide.markdownBody}
                  </pre>
                </Collapsible>

                <Button
                  type="button"
                  size="sm"
                  variant="secondary"
                  onClick={() => handleDownloadGuide(guide)}
                >
                  <Download className="h-4 w-4 shrink-0" aria-hidden="true" />
                  <span>Download .md</span>
                </Button>
              </div>
            </article>
          ))}
        </div>
      )}
    </div>
  );

  const tabItems: readonly TabItem[] = [
    {
      id: 'generator',
      label: 'Prompt Generator',
      content: generatorTabContent,
    },
    {
      id: 'guides',
      label: `Guidance Library (${guides.length})`,
      content: guidanceTabContent,
    },
  ];

  return (
    <div className="mx-auto w-full max-w-5xl space-y-6 px-4 py-6 sm:px-6 sm:py-8">
      {isOffline ? (
        <StateSurface
          compact
          variant="offline"
          badgeLabel="Offline"
          title="You are currently offline"
          description="You can still copy or download the loaded prompt and Markdown guides. Reconnect before generating a customized prompt."
        />
      ) : null}

      {loadError ? (
        <StateSurface
          compact
          variant="error"
          badgeLabel="Prompt Studio error"
          title="Could not build prompt specification"
          description={loadError}
        />
      ) : null}

      <section
        aria-labelledby="prompt-studio-heading"
        className="rounded-xl border border-[var(--color-border)] bg-[var(--color-surface)] p-5 shadow-[var(--shadow-sm)] sm:p-6"
      >
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div className="min-w-0 space-y-2">
            <div className="flex flex-wrap items-center gap-2 text-xs">
              <span className="inline-flex items-center rounded-[var(--radius-sm)] border border-[var(--color-border)] bg-[var(--color-brand-secondary-subtle)] px-2.5 py-0.5 font-semibold text-[var(--color-brand-secondary-ink)]">
                0 Study Buddy AI credits
              </span>
              <span className="text-[var(--color-text-muted)]">
                External AI Authoring Toolkit (v1.0.0)
              </span>
            </div>
            <h1
              id="prompt-studio-heading"
              className="text-2xl font-semibold tracking-tight text-[var(--color-text)]"
            >
              Prompt Studio
            </h1>
            <p className="max-w-3xl text-sm text-[var(--color-text-muted)]">
              Build structured prompts for your own ChatGPT, Gemini, or Claude workspace,
              then validate and stage the JSON output safely in the Import Centre.
            </p>
          </div>

          <Link
            href="/app/imports"
            className="inline-flex min-h-11 items-center gap-2 rounded-[var(--radius-md)] border border-[var(--color-border)] bg-[var(--color-surface-raised)] px-3.5 py-2 text-xs font-medium text-[var(--color-text)] transition-colors hover:bg-[var(--color-brand-primary-subtle)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--color-focus)]"
          >
            <span>Open JSON Import Centre</span>
            <ArrowRight className="h-4 w-4 shrink-0" aria-hidden="true" />
          </Link>
        </div>

        <div
          role="note"
          aria-label="Zero credit external AI notice"
          className="mt-4 flex items-start gap-3 rounded-lg border border-[var(--color-border)] bg-[var(--color-surface-raised)] p-3.5"
        >
          <ShieldCheck
            className="mt-0.5 h-5 w-5 shrink-0 text-[var(--color-brand-secondary-ink)]"
            aria-hidden="true"
          />
          <p className="text-xs leading-5 text-[var(--color-text-muted)]">
            Copying, editing, and downloading prompts consume{' '}
            <strong className="text-[var(--color-text)]">
              zero Study Buddy AI inference credits
            </strong>
            . Imported outputs remain unverified drafts until reviewed by you.
          </p>
        </div>
      </section>

      <Tabs
        ariaLabel="Prompt Studio sections"
        items={tabItems}
        value={activeTab}
        onValueChange={setActiveTab}
      />
    </div>
  );
}
