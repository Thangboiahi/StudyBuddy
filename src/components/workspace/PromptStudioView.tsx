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
  Drawer,
  Input,
  Select,
  StickyBar,
  Textarea,
  useToast,
} from '@/components/ui';
import { WorkspacePageHeader } from '@/components/workspace/WorkspaceChrome';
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

  const [promptSpec, setPromptSpec] = useState<PromptSpecView | null>(
    initialPromptSpec,
  );
  const [guides, setGuides] = useState<readonly GuidanceGuide[]>(guidanceGuides);
  const [isGenerating, setIsGenerating] = useState(false);
  const [loadError, setLoadError] = useState<string | null>(initialError);
  const [isOffline, setIsOffline] = useState(false);
  const [copiedPrompt, setCopiedPrompt] = useState(false);
  const [isGuidesOpen, setIsGuidesOpen] = useState(false);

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

  return (
    <div className="mx-auto w-full max-w-6xl space-y-6 px-4 py-6 sm:px-6 sm:py-8">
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

      <WorkspacePageHeader
        groupLabel="My Learning"
        title="Prompt Studio"
        subtitle="Create ready-to-copy prompts for ChatGPT, Gemini, or Claude, then bring the JSON response into the Import Centre."
        infoPopover={{
          label: 'Free to use with ChatGPT, Gemini, or Claude — uses 0 Study Buddy AI credits',
          title: 'Free external AI prompt helper',
          body: 'Building and copying prompts for your own external AI account uses 0 Study Buddy AI credits. Imported responses always enter as unverified drafts for your review.',
        }}
        badges={
          <>
            <span
              data-tour="prompt-zero-credit"
              className="inline-flex items-center gap-1.5 rounded-[var(--radius-sm)] border border-[var(--color-border)] bg-[var(--color-brand-secondary-subtle)] px-2.5 py-0.5 text-xs font-semibold text-[var(--color-brand-secondary-ink)]"
            >
              <ShieldCheck className="h-3.5 w-3.5" aria-hidden="true" />
              <span>0 Study Buddy AI credits</span>
            </span>
            <span className="rounded-[var(--radius-sm)] border border-[var(--color-border)] bg-[var(--color-surface)] px-2 py-0.5 font-mono text-xs text-[var(--color-text-muted)]">
              Schema v1.0.0
            </span>
          </>
        }
        actions={
          <>
            <Button
              type="button"
              size="sm"
              variant="secondary"
              onClick={() => setIsGuidesOpen(true)}
            >
              <BookOpen className="h-4 w-4 shrink-0" aria-hidden="true" />
              <span>Workflow Guides · Guidance Library ({guides.length})</span>
            </Button>
            <Link
              href="/app/imports"
              className="inline-flex min-h-11 items-center gap-1.5 rounded-[var(--radius-md)] border border-[var(--color-border)] bg-[var(--color-surface)] px-3.5 py-2 text-xs font-medium text-[var(--color-text)] transition-colors hover:bg-[var(--color-surface-raised)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--color-focus)]"
            >
              <span>Stage JSON in Import Centre →</span>
            </Link>
          </>
        }
        secondaryActions={[
          {
            id: 'download-prompt-txt',
            label: 'Download .txt',
            onSelect: () => handleDownloadPrompt(),
          },
          {
            id: 'open-import-centre',
            label: 'Open Import',
            href: '/app/imports',
          },
          {
            id: 'open-workflow-guides',
            label: 'Workflow Guides',
            onSelect: () => setIsGuidesOpen(true),
          },
        ]}
      />

      {/* 2-Pane Studio Workbench */}
      <div
        data-tour="prompt-workbench"
        className="grid grid-cols-1 gap-6 lg:grid-cols-12"
      >
        {/* Left Pane: Task & Context Configurator (5 cols) */}
        <section
          aria-labelledby="prompt-builder-form-heading"
          className="rounded-[var(--radius-lg)] border border-[var(--color-border)] bg-[var(--color-surface)] p-5 lg:col-span-5"
        >
          <h2
            id="prompt-builder-form-heading"
            className="text-base font-semibold text-[var(--color-text)]"
          >
            Configure External-AI Prompt
          </h2>
          <p className="mt-0.5 text-xs text-[var(--color-text-muted)]">
            Packages <code className="font-mono">schema_version: 1.0.0</code>{' '}
            and source verification rules with 0 Study Buddy AI credits.
          </p>

          <form
            onSubmit={(event) => void handleGeneratePrompt(event)}
            className="mt-4 space-y-3.5"
            noValidate
          >
            <Select
              label="Prompt task"
              name="taskKind"
              options={PROMPT_STUDIO_TASK_OPTIONS}
              value={taskKind}
              onChange={(event) =>
                setTaskKind(event.target.value as PromptTaskKindView)
              }
            />

            <div className="grid gap-3 sm:grid-cols-2">
              <Input
                label="Subject"
                name="subject"
                placeholder="e.g., Calculus"
                maxLength={160}
                value={subject}
                onChange={(event) => setSubject(event.target.value)}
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

            <div className="grid gap-3 sm:grid-cols-2">
              <Input
                label="Examination / Standard"
                name="examination"
                placeholder="e.g., A-Level"
                maxLength={160}
                value={examination}
                onChange={(event) => setExamination(event.target.value)}
              />
              <Input
                label="Syllabus title"
                name="syllabusTitle"
                placeholder="e.g., Core Mechanics"
                maxLength={200}
                value={syllabusTitle}
                onChange={(event) => setSyllabusTitle(event.target.value)}
              />
            </div>

            <div className="grid gap-3 sm:grid-cols-2">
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
            </div>

            <div className="grid gap-3 sm:grid-cols-2">
              <Input
                label="Chapter range (optional)"
                name="chapterRange"
                placeholder="e.g., Chapters 1-4"
                maxLength={160}
                value={chapterRange}
                onChange={(event) => setChapterRange(event.target.value)}
              />
              <Input
                label="Continuation marker"
                name="continuationHint"
                placeholder="e.g., After Sec 4.2"
                maxLength={300}
                value={continuationHint}
                onChange={(event) => setContinuationHint(event.target.value)}
              />
            </div>

            <Textarea
              label="User source notes or outline excerpt"
              name="sourceNotes"
              rows={4}
              maxLength={4000}
              placeholder="Paste table of contents or syllabus bullets so your external AI avoids inventing facts..."
              value={sourceNotes}
              onChange={(event) => setSourceNotes(event.target.value)}
            />

            <Button
              type="submit"
              variant="primary"
              className="w-full"
              isLoading={isGenerating}
              loadingLabel="Building prompt..."
            >
              <Sparkles className="h-4 w-4 shrink-0" aria-hidden="true" />
              <span>Generate Prompt (0 Credits)</span>
            </Button>
          </form>
        </section>

        {/* Right Pane: Elevated Prompt Preview Workbench (7 cols) */}
        <section
          aria-labelledby="generated-prompt-heading"
          className="flex flex-col rounded-[var(--radius-lg)] border border-[var(--color-border)] bg-[var(--color-surface)] lg:col-span-7"
        >
          {isGenerating ? (
            <div className="space-y-4 p-5">
              <SkeletonCard />
              <SkeletonList rows={3} />
            </div>
          ) : !promptSpec ? (
            <div className="p-6">
              <StateSurface
                variant="empty"
                badgeLabel="No prompt built yet"
                title="Generate a structured external-AI prompt on the left"
                description="Prompt Studio packages all 8 authoring rules, schema_version 1.0.0 contract, and provenance checks with 0 Study Buddy AI credits consumed."
              />
            </div>
          ) : (
            <>
              <StickyBar className="flex flex-wrap items-center justify-between gap-3 rounded-t-[var(--radius-lg)] border-b border-[var(--color-divider)] bg-[var(--color-surface)] px-5 py-3.5">
                <div className="min-w-0">
                  <h2
                    id="generated-prompt-heading"
                    className="text-sm font-semibold text-[var(--color-text)]"
                  >
                    Generated External-AI Prompt
                  </h2>
                  <p className="text-xs tabular-nums text-[var(--color-text-muted)]">
                    <code className="font-mono">{promptSpec.taskKind}</code> · v
                    {promptSpec.expectedSchemaVersion} ·{' '}
                    <strong className="text-[var(--color-text)]">
                      {promptSpec.creditsConsumed} credits
                    </strong>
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
                  <Link
                    href="/app/imports"
                    className="inline-flex min-h-9 items-center gap-1 rounded-[var(--radius-md)] border border-[var(--color-border)] bg-[var(--color-surface-raised)] px-3 py-1.5 text-xs font-medium text-[var(--color-text)] transition-colors hover:bg-[var(--color-brand-primary-subtle)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--color-focus)]"
                  >
                    <span>Stage JSON in Import Centre →</span>
                  </Link>
                </div>
              </StickyBar>

              <div className="flex-1 space-y-4 p-5">
                <pre className="sb-scroll-surface max-h-[440px] overflow-auto rounded-[var(--radius-md)] border border-[var(--color-border)] bg-[var(--color-surface-raised)] p-4 font-mono text-xs leading-6 whitespace-pre-wrap text-[var(--color-text)]">
                  {promptSpec.promptText}
                </pre>

                <div className="space-y-2 rounded-[var(--radius-md)] border border-[var(--color-border)] bg-[var(--color-surface-raised)] p-4">
                  <p className="text-xs font-semibold text-[var(--color-text)]">
                    Prompt Safety &amp; Review Checklist
                  </p>
                  <ul className="list-disc space-y-1 pl-4 text-xs text-[var(--color-text-muted)]">
                    {promptSpec.guidanceChecklist.map((rule) => (
                      <li key={rule}>{rule}</li>
                    ))}
                  </ul>
                </div>
              </div>
            </>
          )}
        </section>
      </div>

      {/* Workflow Guides Drawer */}
      <Drawer
        open={isGuidesOpen}
        onClose={() => setIsGuidesOpen(false)}
        side="right"
        bottomSheetOnMobile
        title="External AI & Import Guidance Library"
        description="Printable and downloadable Markdown checklists for clean, schema-aligned JSON authoring."
        className="sm:max-w-xl"
        footer={
          <div className="flex w-full items-center justify-between gap-2">
            <Button
              type="button"
              size="sm"
              variant="secondary"
              onClick={handlePrintGuides}
            >
              <Printer className="h-4 w-4 shrink-0" aria-hidden="true" />
              <span>Print guide</span>
            </Button>
            <Button
              type="button"
              size="sm"
              variant="primary"
              onClick={() => setIsGuidesOpen(false)}
            >
              Done
            </Button>
          </div>
        }
      >
        <div className="space-y-4">
          <div className="flex flex-wrap items-center gap-1.5">
            {(
              [
                'all',
                'syllabus',
                'books',
                'planner',
                'resources',
                'batching',
                'import',
              ] as const
            ).map((cat) => (
              <Button
                key={cat}
                type="button"
                size="sm"
                variant={guideCategory === cat ? 'primary' : 'secondary'}
                onClick={() => setGuideCategory(cat)}
              >
                {cat === 'all' ? 'All topics' : cat}
              </Button>
            ))}
          </div>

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
            <div className="space-y-4">
              {filteredGuides.map((guide) => (
                <article
                  key={guide.id}
                  className="space-y-3 rounded-[var(--radius-md)] border border-[var(--color-border)] bg-[var(--color-surface-raised)] p-4"
                >
                  <div className="space-y-1">
                    <span className="inline-flex rounded-[var(--radius-sm)] border border-[var(--color-border)] bg-[var(--color-surface)] px-2 py-0.5 font-mono text-xs text-[var(--color-text-muted)]">
                      {guide.category}
                    </span>
                    <h3 className="text-sm font-semibold text-[var(--color-text)]">
                      {guide.title}
                    </h3>
                    <p className="text-xs leading-5 text-[var(--color-text-muted)]">
                      {guide.summary}
                    </p>
                  </div>

                  <Collapsible
                    title="Preview Markdown checklist"
                    description={guide.filename}
                  >
                    <pre className="whitespace-pre-wrap font-mono text-xs leading-5 text-[var(--color-text)]">
                      {guide.markdownBody}
                    </pre>
                  </Collapsible>

                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <Button
                      type="button"
                      size="sm"
                      variant="secondary"
                      onClick={() => handleDownloadGuide(guide)}
                    >
                      <Download className="h-4 w-4 shrink-0" aria-hidden="true" />
                      <span>Download .md</span>
                    </Button>
                    <Link
                      href="/app/imports"
                      className="inline-flex items-center gap-1 text-xs font-medium text-[var(--color-brand-primary-ink)] hover:underline"
                    >
                      <span>Import JSON</span>
                      <ArrowRight className="h-3 w-3" aria-hidden="true" />
                    </Link>
                  </div>
                </article>
              ))}
            </div>
          )}
        </div>
      </Drawer>
    </div>
  );
}
