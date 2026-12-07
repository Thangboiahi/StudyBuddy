'use client';

import Link from 'next/link';
import {
  useState,
  type KeyboardEvent,
} from 'react';
import {
  AlertTriangle,
  Check,
  Copy,
  Download,
  ExternalLink,
  RefreshCw,
  Send,
  ShieldAlert,
  Trash2,
} from 'lucide-react';
import { WorkspaceIcon } from '@/components/layout/WorkspaceIcons';
import { Button } from '@/components/ui/Button';
import { MasteryBar } from '@/components/ui/DataViz';
import { Drawer } from '@/components/ui/Drawer';
import { Input, Select, Textarea } from '@/components/ui/FormControls';
import { cn } from '@/lib/cn';
import { useOptionalCompanion } from './CompanionProvider';
import {
  COMPANION_EXTERNAL_TOOL_OPTIONS,
  COMPANION_INTENT_OPTIONS,
  COMPANION_STARTER_PROMPTS,
  COMPANION_TUTOR_INTENT_OPTIONS,
  formatCompanionUtcTime,
  getCitationKindLabel,
  getCompanionRuntimeLabel,
  type CompanionIntentKind,
} from './companionClientTypes';

export function StudyBuddyCompanionDrawer() {
  const companion = useOptionalCompanion();

  const [copilotIntent, setCopilotIntent] =
    useState<CompanionIntentKind>('prompt_recipe');
  const [topicFocus, setTopicFocus] = useState('');
  const [targetTool, setTargetTool] = useState('Any External AI');
  const [customNotes, setCustomNotes] = useState('');
  const [isGeneratingPrompt, setIsGeneratingPrompt] = useState(false);
  const [copilotError, setCopilotError] = useState<string | null>(null);
  const [copyStatus, setCopyStatus] = useState<string | null>(null);

  const [tutorIntent, setTutorIntent] =
    useState<CompanionIntentKind>('doubt_explanation');
  const [draftMessage, setDraftMessage] = useState('');
  const [isSendingMessage, setIsSendingMessage] = useState(false);
  const [tutorError, setTutorError] = useState<string | null>(null);
  const [isUpdatingConsent, setIsUpdatingConsent] = useState(false);
  const [confirmClearOpen, setConfirmClearOpen] = useState(false);
  const [isClearingHistory, setIsClearingHistory] = useState(false);
  const [showPrivacyNote, setShowPrivacyNote] = useState(false);

  if (!companion) {
    return null;
  }

  const {
    isOpen,
    activeMode,
    activePath,
    context,
    messages,
    copilotResult,
    isLoadingContext,
    contextError,
    closeCompanion,
    setActiveMode,
    refreshContext,
    updateConsent,
    clearHistory,
    generateCopilotPrompt,
    sendTutorMessage,
  } = companion;

  const isLocked = Boolean(context?.examLockout.active);

  function handleDeferredClose() {
    if (typeof window !== 'undefined') {
      window.setTimeout(() => {
        closeCompanion();
      }, 0);
    } else {
      closeCompanion();
    }
  }

  async function handleGeneratePrompt() {
    setCopilotError(null);
    setCopyStatus(null);
    setIsGeneratingPrompt(true);
    const outcome = await generateCopilotPrompt({
      intent: copilotIntent,
      topicFocus,
      targetTool,
      customNotes,
    });
    setIsGeneratingPrompt(false);
    if (!outcome.ok) {
      setCopilotError(
        outcome.message ?? 'Could not generate grounded prompt.',
      );
    }
  }

  async function handleCopyPrompt() {
    if (!copilotResult) return;
    try {
      if (typeof navigator !== 'undefined' && navigator.clipboard) {
        await navigator.clipboard.writeText(copilotResult.promptText);
        setCopyStatus('Prompt copied to clipboard (0 credits consumed).');
        return;
      }
      setCopyStatus('Clipboard unavailable; select text manually to copy.');
    } catch {
      setCopyStatus('Clipboard unavailable; select text manually to copy.');
    }
  }

  function handleDownloadPrompt() {
    if (!copilotResult || typeof document === 'undefined') return;
    const blob = new Blob([copilotResult.promptText], {
      type: 'text/plain;charset=utf-8',
    });
    const url = URL.createObjectURL(blob);
    const anchor = document.createElement('a');
    anchor.href = url;
    anchor.download = `study-buddy-copilot-${copilotResult.expectedImportKind}.txt`;
    document.body.appendChild(anchor);
    anchor.click();
    document.body.removeChild(anchor);
    URL.revokeObjectURL(url);
    setCopyStatus('Downloaded .txt prompt file (0 credits consumed).');
  }

  async function handleConsentChange(accepted: boolean) {
    setTutorError(null);
    setIsUpdatingConsent(true);
    const policyVersion = context?.consent.policyVersion ?? '2026-12-01';
    const outcome = await updateConsent(accepted, policyVersion);
    setIsUpdatingConsent(false);
    if (!outcome.ok) {
      setTutorError(outcome.message ?? 'Could not update consent preference.');
    }
  }

  async function handleSendMessage(overrideText?: string, overrideIntent?: CompanionIntentKind) {
    const text = (overrideText ?? draftMessage).trim();
    if (!text) return;
    setTutorError(null);
    setIsSendingMessage(true);
    const outcome = await sendTutorMessage({
      message: text,
      intent: overrideIntent ?? tutorIntent,
    });
    setIsSendingMessage(false);
    if (!outcome.ok) {
      setTutorError(outcome.message ?? 'Unable to send message.');
      return;
    }
    if (overrideText === undefined) {
      setDraftMessage('');
    }
  }

  function handleComposerKeyDown(event: KeyboardEvent<HTMLTextAreaElement>) {
    if (event.key === 'Enter' && !event.shiftKey) {
      event.preventDefault();
      if (!isSendingMessage && draftMessage.trim().length > 0) {
        void handleSendMessage();
      }
    }
  }

  async function handleConfirmClearHistory() {
    setIsClearingHistory(true);
    const outcome = await clearHistory();
    setIsClearingHistory(false);
    setConfirmClearOpen(false);
    if (!outcome.ok) {
      setTutorError(outcome.message ?? 'Could not clear history.');
    }
  }

  const runtimeLabel = context
    ? getCompanionRuntimeLabel(context.runtimeMode)
    : 'Study Buddy AI';

  return (
    <Drawer
      open={isOpen}
      onClose={closeCompanion}
      side="right"
      bottomSheetOnMobile
      className="sm:max-w-lg"
      title="Study Buddy Companion"
      description="Zero-credit External Copilot & context-grounded Study Tutor."
      footer={
        <div className="flex w-full flex-wrap items-center justify-between gap-2">
          <Link
            href="/app/help"
            onClick={handleDeferredClose}
            className="inline-flex min-h-11 items-center gap-1.5 rounded-[var(--radius-md)] border border-[var(--color-border)] bg-[var(--color-surface)] px-3 py-2 text-xs font-medium text-[var(--color-text)] transition-colors hover:bg-[var(--color-surface-raised)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--color-focus)] motion-reduce:transition-none"
          >
            <WorkspaceIcon id="book" size={14} />
            <span>Help &amp; Templates</span>
          </Link>
          <Button variant="secondary" onClick={closeCompanion}>
            Close
          </Button>
        </div>
      }
    >
      <div className="space-y-4">
        {/* A. Grounded Context & Privacy Header */}
        <section
          aria-label="Grounded workspace context"
          className="rounded-[var(--radius-lg)] border border-[var(--color-border)] bg-[var(--color-surface-raised)] p-3.5"
        >
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex flex-wrap items-center gap-1.5">
              <span className="inline-flex items-center gap-1.5 rounded-[var(--radius-sm)] border border-[var(--color-border)] bg-[var(--color-surface)] px-2 py-0.5 text-[11px] font-semibold text-[var(--color-brand-primary-ink)]">
                <WorkspaceIcon id="companion" size={13} />
                <span>{runtimeLabel}</span>
              </span>
              <span className="rounded-[var(--radius-sm)] border border-[var(--color-border)] bg-[var(--color-surface)] px-2 py-0.5 font-mono text-[11px] text-[var(--color-text-muted)]">
                {context?.activeRoute ?? activePath}
              </span>
            </div>

            <Button
              variant="ghost"
              size="sm"
              isLoading={isLoadingContext}
              onClick={() => void refreshContext(activePath)}
              aria-label="Refresh companion context"
              className="min-h-9 px-2.5 text-xs"
            >
              <RefreshCw className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Refresh</span>
            </Button>
          </div>

          {context ? (
            <div className="mt-3 grid grid-cols-2 gap-2 sm:grid-cols-4">
              <div className="rounded-[var(--radius-md)] border border-[var(--color-border)] bg-[var(--color-surface)] px-2.5 py-2">
                <p className="text-[11px] text-[var(--color-text-muted)]">Syllabuses</p>
                <p className="mt-0.5 text-sm font-bold tabular-nums text-[var(--color-text)]">
                  {context.activeSyllabuses.length}
                </p>
              </div>
              <div className="rounded-[var(--radius-md)] border border-[var(--color-border)] bg-[var(--color-surface)] px-2.5 py-2">
                <p className="text-[11px] text-[var(--color-text-muted)]">Today Tasks</p>
                <p className="mt-0.5 text-sm font-bold tabular-nums text-[var(--color-text)]">
                  {context.todayTasks.length}
                </p>
              </div>
              <div className="rounded-[var(--radius-md)] border border-[var(--color-border)] bg-[var(--color-surface)] px-2.5 py-2">
                <p className="text-[11px] text-[var(--color-text-muted)]">Weak Topics</p>
                <p className="mt-0.5 text-sm font-bold tabular-nums text-[var(--color-text)]">
                  {context.weakTopics.length}
                </p>
              </div>
              <div className="rounded-[var(--radius-md)] border border-[var(--color-border)] bg-[var(--color-surface)] px-2.5 py-2">
                <p className="text-[11px] text-[var(--color-text-muted)]">Errors Open</p>
                <p className="mt-0.5 text-sm font-bold tabular-nums text-[var(--color-text)]">
                  {context.unresolvedErrors.length}
                </p>
              </div>
            </div>
          ) : null}

          {context?.privacyBoundaryNote ? (
            <div className="mt-2.5">
              <button
                type="button"
                onClick={() => setShowPrivacyNote((prev) => !prev)}
                aria-expanded={showPrivacyNote}
                className="inline-flex min-h-8 items-center gap-1.5 text-xs font-medium text-[var(--color-text-muted)] underline-offset-2 hover:text-[var(--color-text)] hover:underline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--color-focus)]"
              >
                <WorkspaceIcon id="shield" size={13} />
                <span>Personal Privacy Scope</span>
              </button>
              {showPrivacyNote ? (
                <p className="mt-1.5 rounded-[var(--radius-md)] border border-[var(--color-border)] bg-[var(--color-surface)] p-2.5 text-xs leading-5 text-[var(--color-text-muted)]">
                  {context.privacyBoundaryNote}
                </p>
              ) : null}
            </div>
          ) : null}
        </section>

        {/* Context Fetch Error */}
        {contextError ? (
          <div
            role="alert"
            className="flex flex-wrap items-center justify-between gap-2 rounded-[var(--radius-md)] border border-[var(--color-danger)]/40 bg-[var(--color-danger-subtle)] p-3 text-xs text-[var(--color-danger-ink)]"
          >
            <div className="flex items-start gap-2">
              <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
              <span>{contextError}</span>
            </div>
            <Button
              variant="secondary"
              size="sm"
              onClick={() => void refreshContext(activePath)}
            >
              Retry
            </Button>
          </div>
        ) : null}

        {/* Loading Placeholder when initial context not yet loaded */}
        {!context && isLoadingContext ? (
          <div
            role="status"
            aria-label="Loading AI Companion context"
            className="space-y-3 rounded-[var(--radius-lg)] border border-[var(--color-border)] bg-[var(--color-surface)] p-4"
          >
            <div className="h-4 w-1/2 rounded bg-[var(--color-surface-raised)]" />
            <div className="h-20 w-full rounded bg-[var(--color-surface-raised)]" />
          </div>
        ) : null}

        {/* B. Server-Authoritative Graded Exam Lockout Shield */}
        {isLocked && context ? (
          <section
            role="status"
            aria-label="Graded examination lockout active"
            className="space-y-4 rounded-[var(--radius-lg)] border border-[var(--color-warning)]/50 bg-[var(--color-warning-subtle)] p-4 text-[var(--color-warning-ink)]"
          >
            <div className="flex items-start gap-3">
              <span className="inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-[var(--radius-md)] border border-[var(--color-warning)]/40 bg-[var(--color-surface)] text-[var(--color-warning-ink)]">
                <ShieldAlert className="h-5 w-5" aria-hidden="true" />
              </span>
              <div className="min-w-0 space-y-1">
                <p className="text-xs font-semibold uppercase tracking-wide">
                  Graded Examination Lockout Active
                </p>
                <h3 className="text-base font-bold text-[var(--color-text)]">
                  {context.examLockout.testTitle ?? 'Active Graded Examination'}
                </h3>
                <p className="text-xs leading-5 text-[var(--color-text)]">
                  {context.examLockout.lockedReason ??
                    'Both Integrated Tutor and Zero-Credit External Copilot are server-locked while your graded examination attempt is in progress.'}
                </p>
              </div>
            </div>

            <div className="rounded-[var(--radius-md)] border border-[var(--color-border)] bg-[var(--color-surface)] p-3 text-xs leading-5 text-[var(--color-text-muted)]">
              <p className="font-semibold text-[var(--color-text)]">
                Assessment Integrity Guard
              </p>
              <p className="mt-1">
                Lockout applies strictly to live graded examination attempts. Practice and revision sessions remain unlocked, and companion access resumes automatically once you submit your exam.
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <Button
                variant="primary"
                isLoading={isLoadingContext}
                onClick={() => void refreshContext(activePath)}
              >
                <RefreshCw className="h-4 w-4" aria-hidden="true" />
                <span>Refresh Lockout Status</span>
              </Button>
              <Link
                href="/app/exams"
                onClick={handleDeferredClose}
                className="inline-flex min-h-11 items-center justify-center rounded-[var(--radius-md)] border border-[var(--color-border)] bg-[var(--color-surface)] px-3.5 py-2 text-sm font-medium text-[var(--color-text)] transition-colors hover:bg-[var(--color-surface-raised)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--color-focus)]"
              >
                Return to Exam Runner
              </Link>
            </div>
          </section>
        ) : (
          <>
            {/* C. Dual-Mode Switcher */}
            <div
              role="tablist"
              aria-label="Study Buddy AI Companion modes"
              className="grid grid-cols-2 gap-1.5 rounded-[var(--radius-lg)] border border-[var(--color-border)] bg-[var(--color-surface-raised)] p-1"
            >
              <button
                type="button"
                role="tab"
                aria-selected={activeMode === 'external_copilot'}
                onClick={() => setActiveMode('external_copilot')}
                className={cn(
                  'inline-flex min-h-11 items-center justify-center gap-1.5 rounded-[var(--radius-md)] px-2.5 py-2 text-xs font-semibold transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--color-focus)] motion-reduce:transition-none',
                  activeMode === 'external_copilot'
                    ? 'bg-[var(--color-surface)] text-[var(--color-brand-primary-ink)] shadow-sm'
                    : 'text-[var(--color-text-muted)] hover:text-[var(--color-text)]',
                )}
              >
                <WorkspaceIcon id="sparkles" size={14} />
                <span>External Copilot</span>
                <span className="rounded-[var(--radius-sm)] bg-[var(--color-brand-secondary-subtle)] px-1.5 py-0.5 text-[10px] font-bold text-[var(--color-brand-secondary-ink)]">
                  0 Credits
                </span>
              </button>

              <button
                type="button"
                role="tab"
                aria-selected={activeMode === 'integrated_tutor'}
                onClick={() => setActiveMode('integrated_tutor')}
                className={cn(
                  'inline-flex min-h-11 items-center justify-center gap-1.5 rounded-[var(--radius-md)] px-2.5 py-2 text-xs font-semibold transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--color-focus)] motion-reduce:transition-none',
                  activeMode === 'integrated_tutor'
                    ? 'bg-[var(--color-surface)] text-[var(--color-brand-primary-ink)] shadow-sm'
                    : 'text-[var(--color-text-muted)] hover:text-[var(--color-text)]',
                )}
              >
                <WorkspaceIcon id="companion" size={14} />
                <span>Integrated Tutor</span>
                <span className="rounded-[var(--radius-sm)] bg-[var(--color-surface-raised)] px-1.5 py-0.5 text-[10px] font-medium text-[var(--color-text-muted)]">
                  Metered
                </span>
              </button>
            </div>

            {/* Mode 1: Zero-Credit External-AI Copilot */}
            {activeMode === 'external_copilot' ? (
              <div
                role="tabpanel"
                aria-label="Zero-Credit External-AI Copilot"
                className="space-y-4"
              >
                <div className="rounded-[var(--radius-lg)] border border-[var(--color-brand-secondary)]/30 bg-[var(--color-brand-secondary-subtle)] p-3.5 text-xs leading-5 text-[var(--color-brand-secondary-ink)]">
                  <p className="font-semibold">
                    0 Study Buddy AI Credits — Unlimited External Workflow
                  </p>
                  <p className="mt-1 text-[var(--color-text)]">
                    0 Study Buddy AI Credits — Copy structured prompts into ChatGPT, Gemini, or Claude and import validated JSON back.
                  </p>
                </div>

                {copilotError ? (
                  <div
                    role="alert"
                    className="flex flex-wrap items-center justify-between gap-2 rounded-[var(--radius-md)] border border-[var(--color-danger)]/40 bg-[var(--color-danger-subtle)] p-3 text-xs text-[var(--color-danger-ink)]"
                  >
                    <span>{copilotError}</span>
                    <button
                      type="button"
                      onClick={() => setCopilotError(null)}
                      className="font-semibold underline"
                    >
                      Dismiss
                    </button>
                  </div>
                ) : null}

                <div className="space-y-3 rounded-[var(--radius-lg)] border border-[var(--color-border)] bg-[var(--color-surface)] p-4">
                  <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                    <Select
                      label="Prompt Goal"
                      value={copilotIntent}
                      onChange={(e) =>
                        setCopilotIntent(e.target.value as CompanionIntentKind)
                      }
                      options={COMPANION_INTENT_OPTIONS}
                    />
                    <Select
                      label="External AI Tool"
                      value={targetTool}
                      onChange={(e) => setTargetTool(e.target.value)}
                      options={COMPANION_EXTERNAL_TOOL_OPTIONS}
                    />
                  </div>

                  <Input
                    label="Topic Focus (Optional)"
                    placeholder="e.g. Writ Jurisdiction or Wave Optics"
                    value={topicFocus}
                    onChange={(e) => setTopicFocus(e.target.value)}
                  />

                  <Textarea
                    label="Custom Notes or Excerpt (Optional)"
                    rows={3}
                    placeholder="Add chapter notes or constraints to fold into the JSON prompt..."
                    value={customNotes}
                    onChange={(e) => setCustomNotes(e.target.value)}
                  />

                  <Button
                    variant="primary"
                    fullWidth
                    isLoading={isGeneratingPrompt}
                    onClick={() => void handleGeneratePrompt()}
                  >
                    <WorkspaceIcon id="sparkles" size={16} />
                    <span>Generate Grounded Prompt</span>
                  </Button>
                </div>

                {copilotResult ? (
                  <section
                    aria-label="Generated external AI prompt"
                    className="space-y-3 rounded-[var(--radius-lg)] border border-[var(--color-border)] bg-[var(--color-surface)] p-4"
                  >
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <span className="text-xs font-semibold text-[var(--color-text)]">
                        Grounded Prompt ({copilotResult.expectedImportKind})
                      </span>
                      <span className="rounded-[var(--radius-sm)] bg-[var(--color-success-subtle)] px-2 py-0.5 text-[11px] font-semibold text-[var(--color-success-ink)]">
                        {copilotResult.creditsConsumed} Credits Used
                      </span>
                    </div>

                    {copilotResult.contextSummary.length > 0 ? (
                      <div className="flex flex-wrap gap-1.5">
                        {copilotResult.contextSummary.map((line) => (
                          <span
                            key={line}
                            className="rounded-[var(--radius-sm)] border border-[var(--color-border)] bg-[var(--color-surface-raised)] px-2 py-1 text-[11px] text-[var(--color-text-muted)]"
                          >
                            {line}
                          </span>
                        ))}
                      </div>
                    ) : null}

                    <pre className="sb-scroll-surface max-h-56 overflow-auto whitespace-pre-wrap break-words rounded-[var(--radius-md)] border border-[var(--color-border)] bg-[var(--color-surface-raised)] p-3 font-mono text-xs leading-5 text-[var(--color-text)]">
                      {copilotResult.promptText}
                    </pre>

                    <div className="flex flex-wrap items-center gap-2">
                      <Button
                        variant="secondary"
                        size="sm"
                        onClick={() => void handleCopyPrompt()}
                      >
                        <Copy className="h-3.5 w-3.5" aria-hidden="true" />
                        <span>Copy Prompt</span>
                      </Button>
                      <Button
                        variant="secondary"
                        size="sm"
                        onClick={handleDownloadPrompt}
                      >
                        <Download className="h-3.5 w-3.5" aria-hidden="true" />
                        <span>Download .txt</span>
                      </Button>
                      <Link
                        href={copilotResult.importCentreHref}
                        onClick={handleDeferredClose}
                        className="inline-flex min-h-9 items-center gap-1.5 rounded-[var(--radius-md)] border border-[var(--color-brand-primary)]/40 bg-[var(--color-brand-primary-subtle)] px-3 py-1.5 text-xs font-semibold text-[var(--color-brand-primary-ink)] transition-colors hover:opacity-90 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--color-focus)]"
                      >
                        <span>Open in Import Centre</span>
                        <ExternalLink className="h-3.5 w-3.5" aria-hidden="true" />
                      </Link>
                    </div>

                    <div aria-live="polite" className="min-h-4 text-xs text-[var(--color-success-ink)]">
                      {copyStatus}
                    </div>
                  </section>
                ) : null}

                <div className="flex items-center justify-between rounded-[var(--radius-md)] border border-[var(--color-border)] bg-[var(--color-surface-raised)] px-3 py-2 text-xs">
                  <span className="text-[var(--color-text-muted)]">
                    Need multi-step batch extraction templates?
                  </span>
                  <Link
                    href="/app/prompt-studio"
                    onClick={handleDeferredClose}
                    className="font-semibold text-[var(--color-brand-primary-ink)] underline-offset-2 hover:underline"
                  >
                    Open Prompt Studio
                  </Link>
                </div>
              </div>
            ) : (
              /* Mode 2: Integrated Study Buddy Tutor */
              <div
                role="tabpanel"
                aria-label="Integrated Study Buddy Tutor"
                className="space-y-4"
              >
                {/* Metered Credit Quota Bar */}
                {context ? (
                  <div className="space-y-2 rounded-[var(--radius-lg)] border border-[var(--color-border)] bg-[var(--color-surface)] p-3.5">
                    <MasteryBar
                      label="Integrated Tutor Quota"
                      value={context.quota.remaining}
                      max={Math.max(1, context.quota.monthlyLimit)}
                      tone={context.quota.remaining > 0 ? 'primary' : 'warning'}
                      meta={`${context.quota.remaining} / ${context.quota.monthlyLimit} credits left`}
                    />
                    <p className="text-[11px] leading-4 text-[var(--color-text-muted)]">
                      Separate from Paid Marketplace Content Entitlements and Unlimited 0-Credit External Copilot.
                    </p>
                  </div>
                ) : null}

                {tutorError ? (
                  <div
                    role="alert"
                    className="flex flex-wrap items-center justify-between gap-2 rounded-[var(--radius-md)] border border-[var(--color-danger)]/40 bg-[var(--color-danger-subtle)] p-3 text-xs text-[var(--color-danger-ink)]"
                  >
                    <span>{tutorError}</span>
                    <button
                      type="button"
                      onClick={() => setTutorError(null)}
                      className="font-semibold underline"
                    >
                      Dismiss
                    </button>
                  </div>
                ) : null}

                {/* Consent Gate */}
                {context && !context.consent.integratedAiAccepted ? (
                  <section
                    aria-label="Integrated AI Tutor consent required"
                    className="space-y-3 rounded-[var(--radius-lg)] border border-[var(--color-border)] bg-[var(--color-surface)] p-4"
                  >
                    <div className="flex items-start gap-2.5">
                      <WorkspaceIcon
                        id="shield"
                        size={18}
                        className="mt-0.5 text-[var(--color-brand-primary-ink)]"
                      />
                      <div className="space-y-1">
                        <h3 className="text-sm font-semibold text-[var(--color-text)]">
                          Enable Integrated Study Buddy Tutor
                        </h3>
                        <p className="text-xs leading-5 text-[var(--color-text-muted)]">
                          Integrated Tutor answers doubts using only your personal syllabuses, today&apos;s plan, weak topics, and Error Notebook entries. Each tutor reply uses 1 metered credit and never modifies your study schedule without explicit approval.
                        </p>
                      </div>
                    </div>

                    <div className="flex flex-wrap items-center gap-2">
                      <Button
                        variant="primary"
                        isLoading={isUpdatingConsent}
                        onClick={() => void handleConsentChange(true)}
                      >
                        <Check className="h-4 w-4" aria-hidden="true" />
                        <span>Accept &amp; Enable Integrated Tutor</span>
                      </Button>
                      <Button
                        variant="secondary"
                        onClick={() => setActiveMode('external_copilot')}
                      >
                        Use 0-Credit External Copilot Instead
                      </Button>
                    </div>
                  </section>
                ) : context && context.runtimeMode === 'unconfigured' ? (
                  /* Fail-Closed Unconfigured Provider State */
                  <section
                    role="status"
                    aria-label="Integrated AI provider not configured"
                    className="space-y-3 rounded-[var(--radius-lg)] border border-[var(--color-warning)]/40 bg-[var(--color-warning-subtle)] p-4 text-[var(--color-warning-ink)]"
                  >
                    <h3 className="text-sm font-bold text-[var(--color-text)]">
                      Integrated AI Provider Not Configured
                    </h3>
                    <p className="text-xs leading-5 text-[var(--color-text)]">
                      Live integrated tutoring is disabled until server AI credentials are provisioned (`GEMINI_API_KEY`). Your learning workspace remains fully functional with Zero-Credit External Copilot.
                    </p>
                    <Button
                      variant="primary"
                      onClick={() => setActiveMode('external_copilot')}
                    >
                      <WorkspaceIcon id="sparkles" size={16} />
                      <span>Switch to 0-Credit External Copilot</span>
                    </Button>
                  </section>
                ) : (
                  /* Active Consented & Configured Chat Thread + Composer */
                  <div className="space-y-4">
                    {/* Quick Starter Chips */}
                    <div className="flex flex-wrap gap-1.5">
                      {COMPANION_STARTER_PROMPTS.map((starter) => (
                        <button
                          key={starter.label}
                          type="button"
                          disabled={isSendingMessage}
                          onClick={() =>
                            void handleSendMessage(starter.prompt, starter.intent)
                          }
                          className="inline-flex min-h-9 items-center rounded-[var(--radius-md)] border border-[var(--color-border)] bg-[var(--color-surface)] px-2.5 py-1 text-xs font-medium text-[var(--color-text)] transition-colors hover:bg-[var(--color-surface-raised)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--color-focus)] disabled:opacity-60"
                        >
                          {starter.label}
                        </button>
                      ))}
                    </div>

                    {/* Message Thread */}
                    <div
                      aria-label="Companion conversation thread"
                      className="space-y-3"
                    >
                      {messages.length === 0 ? (
                        <div className="rounded-[var(--radius-lg)] border border-dashed border-[var(--color-border)] bg-[var(--color-surface)] p-4 text-center text-xs text-[var(--color-text-muted)]">
                          Ask a concept question, paste a confusing rule, or request a non-destructive 30-minute study plan proposal.
                        </div>
                      ) : (
                        messages.map((msg) => {
                          const isUser = msg.role === 'user';
                          return (
                            <article
                              key={msg.id}
                              className={cn(
                                'space-y-2.5 rounded-[var(--radius-lg)] border p-3.5',
                                isUser
                                  ? 'ml-6 border-[var(--color-brand-primary)]/30 bg-[var(--color-brand-primary-subtle)]'
                                  : 'mr-2 border-[var(--color-border)] bg-[var(--color-surface)]',
                              )}
                            >
                              <div className="flex flex-wrap items-center justify-between gap-2 text-[11px]">
                                <span className="font-semibold text-[var(--color-text)]">
                                  {isUser ? 'You' : msg.providerLabel}
                                </span>
                                <span className="font-mono tabular-nums text-[var(--color-text-muted)]">
                                  {formatCompanionUtcTime(msg.createdAt)}
                                  {!isUser ? ` · ${msg.creditsConsumed} credit` : ''}
                                </span>
                              </div>

                              <p className="whitespace-pre-wrap text-xs leading-5 text-[var(--color-text)]">
                                {msg.content}
                              </p>

                              {msg.citations.length > 0 ? (
                                <div className="flex flex-wrap gap-1.5 pt-1">
                                  {msg.citations.map((cite) => (
                                    <span
                                      key={`${msg.id}-${cite.refId}`}
                                      className="inline-flex items-center gap-1 rounded-[var(--radius-sm)] border border-[var(--color-border)] bg-[var(--color-surface-raised)] px-2 py-0.5 text-[11px] text-[var(--color-text-muted)]"
                                    >
                                      <span className="font-semibold text-[var(--color-text)]">
                                        {getCitationKindLabel(cite.kind)}:
                                      </span>
                                      <span>{cite.label}</span>
                                    </span>
                                  ))}
                                </div>
                              ) : null}

                              {msg.suggestedPlanAction ? (
                                <div className="rounded-[var(--radius-md)] border border-[var(--color-brand-secondary)]/40 bg-[var(--color-brand-secondary-subtle)] p-3 text-xs">
                                  <div className="flex flex-wrap items-center justify-between gap-1.5">
                                    <span className="font-semibold text-[var(--color-brand-secondary-ink)]">
                                      Suggested Plan Action
                                    </span>
                                    <span className="rounded-[var(--radius-sm)] bg-[var(--color-surface)] px-2 py-0.5 text-[10px] font-bold text-[var(--color-text)]">
                                      Approval Required — Personal Schedule Never Overwritten
                                    </span>
                                  </div>
                                  <p className="mt-1.5 font-semibold text-[var(--color-text)]">
                                    {msg.suggestedPlanAction.title}
                                  </p>
                                  <p className="mt-0.5 text-[var(--color-text-muted)]">
                                    Topic: {msg.suggestedPlanAction.targetTopicLabel} ·{' '}
                                    {msg.suggestedPlanAction.durationMinutes} min
                                  </p>
                                  <div className="mt-2">
                                    <Link
                                      href="/app/planner"
                                      onClick={handleDeferredClose}
                                      className="inline-flex min-h-9 items-center gap-1.5 rounded-[var(--radius-md)] border border-[var(--color-border)] bg-[var(--color-surface)] px-2.5 py-1 text-xs font-semibold text-[var(--color-brand-primary-ink)] transition-colors hover:bg-[var(--color-surface-raised)]"
                                    >
                                      <WorkspaceIcon id="calendar" size={13} />
                                      <span>Review in Study Planner</span>
                                    </Link>
                                  </div>
                                </div>
                              ) : null}
                            </article>
                          );
                        })
                      )}
                    </div>

                    {/* Composer */}
                    <div className="space-y-3 rounded-[var(--radius-lg)] border border-[var(--color-border)] bg-[var(--color-surface)] p-3.5">
                      <Select
                        label="Tutor Focus"
                        value={tutorIntent}
                        onChange={(e) =>
                          setTutorIntent(e.target.value as CompanionIntentKind)
                        }
                        options={COMPANION_TUTOR_INTENT_OPTIONS}
                      />

                      <Textarea
                        label="Ask Study Buddy"
                        rows={3}
                        placeholder="Ask about a topic, weak concept, or study-plan adjustment (Enter to send, Shift+Enter for newline)..."
                        value={draftMessage}
                        onChange={(e) => setDraftMessage(e.target.value)}
                        onKeyDown={handleComposerKeyDown}
                      />

                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <div className="flex flex-wrap items-center gap-2">
                          {messages.length > 0 && !confirmClearOpen ? (
                            <Button
                              variant="ghost"
                              size="sm"
                              onClick={() => setConfirmClearOpen(true)}
                            >
                              <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                              <span>Clear History</span>
                            </Button>
                          ) : null}
                          {confirmClearOpen ? (
                            <div className="flex items-center gap-1.5">
                              <Button
                                variant="danger"
                                size="sm"
                                isLoading={isClearingHistory}
                                onClick={() => void handleConfirmClearHistory()}
                              >
                                Confirm Clear
                              </Button>
                              <Button
                                variant="ghost"
                                size="sm"
                                onClick={() => setConfirmClearOpen(false)}
                              >
                                Cancel
                              </Button>
                            </div>
                          ) : null}
                        </div>

                        <Button
                          variant="primary"
                          isLoading={isSendingMessage}
                          disabled={draftMessage.trim().length === 0}
                          onClick={() => void handleSendMessage()}
                        >
                          <Send className="h-3.5 w-3.5" aria-hidden="true" />
                          <span>Send</span>
                        </Button>
                      </div>
                    </div>

                    {context?.consent.integratedAiAccepted ? (
                      <div className="flex items-center justify-between rounded-[var(--radius-md)] border border-[var(--color-border)] bg-[var(--color-surface-raised)] px-3 py-2 text-xs">
                        <span className="text-[var(--color-text-muted)]">
                          Integrated AI consent active ({context.consent.policyVersion})
                        </span>
                        <button
                          type="button"
                          disabled={isUpdatingConsent}
                          onClick={() => void handleConsentChange(false)}
                          className="font-medium text-[var(--color-text-muted)] underline-offset-2 hover:text-[var(--color-danger-ink)] hover:underline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--color-focus)]"
                        >
                          Revoke Consent
                        </button>
                      </div>
                    ) : null}
                  </div>
                )}
              </div>
            )}
          </>
        )}
      </div>
    </Drawer>
  );
}
