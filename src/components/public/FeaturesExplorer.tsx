'use client';

import { useState } from 'react';
import {
  BookOpen,
  CalendarClock,
  CheckCircle2,
  ClipboardCheck,
  Code2,
  FileJson2,
  GitBranch,
  Layers,
  Lock,
  Radio,
  ShieldCheck,
  ShoppingBag,
  Sparkles,
} from 'lucide-react';
import { cn } from '@/lib/cn';

type PillarFilter = 'all' | 'plan' | 'prompt' | 'assess' | 'connect';

const FILTER_OPTIONS: ReadonlyArray<{
  readonly id: PillarFilter;
  readonly label: string;
}> = [
  { id: 'all', label: 'All Pillars' },
  { id: 'plan', label: 'Plan & Organize' },
  { id: 'prompt', label: 'Zero-Credit AI' },
  { id: 'assess', label: 'Assess & Master' },
  { id: 'connect', label: 'Connect & Extend' },
] as const;

export function FeaturesExplorer() {
  const [filter, setFilter] = useState<PillarFilter>('all');

  const showPillar = (id: Exclude<PillarFilter, 'all'>) =>
    filter === 'all' || filter === id;

  return (
    <div className="space-y-10">
      {/* Filter Pill Bar */}
      <div
        role="group"
        aria-label="Filter platform capabilities by pillar"
        className="flex flex-wrap gap-2"
      >
        {FILTER_OPTIONS.map((option) => {
          const active = filter === option.id;
          return (
            <button
              key={option.id}
              type="button"
              onClick={() => setFilter(option.id)}
              aria-pressed={active}
              className={cn(
                'inline-flex min-h-11 items-center rounded-full border px-4 py-2 text-sm font-medium transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--color-focus)] motion-reduce:transition-none',
                active
                  ? 'border-[var(--color-brand-primary)] bg-[var(--color-brand-primary)] text-[var(--color-brand-primary-fg)] shadow-[var(--shadow-sm)]'
                  : 'border-[var(--color-border)] bg-[var(--color-surface)] text-[var(--color-text)] hover:bg-[var(--color-surface-raised)]',
              )}
            >
              {option.label}
            </button>
          );
        })}
      </div>

      {/* Pillar 1: Plan & Organize */}
      {showPillar('plan') ? (
        <section
          id="plan-organize"
          aria-labelledby="pillar-plan-heading"
          className="grid grid-cols-1 gap-8 rounded-[var(--radius-lg)] border border-[var(--color-border)] bg-[var(--color-surface)] p-6 shadow-[var(--shadow-sm)] sm:p-8 lg:grid-cols-12 lg:items-center"
        >
          <div className="lg:col-span-6">
            <div className="inline-flex h-10 w-10 items-center justify-center rounded-[var(--radius-md)] bg-[var(--color-brand-primary-subtle)] text-[var(--color-brand-primary-ink)]">
              <GitBranch className="h-5 w-5" aria-hidden="true" />
            </div>
            <h2
              id="pillar-plan-heading"
              className="mt-4 text-2xl font-bold tracking-tight text-[var(--color-text)]"
            >
              Plan &amp; Organize
            </h2>
            <p className="mt-3 text-sm leading-6 text-[var(--color-text-muted)] sm:text-base sm:leading-7">
              Model complete academic syllabuses from Subject down to Learning
              Objective, attach reusable resources once without duplicating
              files, and build personal derived schedules that source updates
              never silently overwrite.
            </p>
            <ul className="mt-5 space-y-2.5 text-sm text-[var(--color-text)]">
              <li className="flex items-start gap-2.5">
                <CheckCircle2
                  className="mt-0.5 h-4 w-4 shrink-0 text-[var(--color-brand-primary-ink)]"
                  aria-hidden="true"
                />
                <span>
                  Multi-level hierarchy: Subject, Unit, Topic, Subtopic, and
                  Learning Objective
                </span>
              </li>
              <li className="flex items-start gap-2.5">
                <CheckCircle2
                  className="mt-0.5 h-4 w-4 shrink-0 text-[var(--color-brand-primary-ink)]"
                  aria-hidden="true"
                />
                <span>
                  Explicit provenance and verification status labels prevent
                  unverified drafts from posing as official board syllabuses
                </span>
              </li>
              <li className="flex items-start gap-2.5">
                <CheckCircle2
                  className="mt-0.5 h-4 w-4 shrink-0 text-[var(--color-brand-primary-ink)]"
                  aria-hidden="true"
                />
                <span>
                  Internal study calendar stays source of truth even when
                  optional Google Calendar sync is connected
                </span>
              </li>
            </ul>
          </div>

          <div className="lg:col-span-6">
            <div className="rounded-[var(--radius-lg)] border border-[var(--color-border)] bg-[var(--color-bg)] p-5">
              <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[var(--color-divider)] pb-3">
                <span className="inline-flex items-center gap-2 text-xs font-semibold text-[var(--color-text)]">
                  <BookOpen className="h-4 w-4 text-[var(--color-brand-primary-ink)]" aria-hidden="true" />
                  <span>UPSC Polity &amp; CS Core</span>
                </span>
                <span className="rounded-[var(--radius-sm)] bg-[var(--color-brand-secondary-subtle)] px-2.5 py-0.5 text-xs font-medium text-[var(--color-brand-secondary-ink)]">
                  Personal instance isolated
                </span>
              </div>
              <div className="mt-4 space-y-2.5 text-xs">
                <div className="flex items-center justify-between rounded-[var(--radius-md)] border border-[var(--color-border)] bg-[var(--color-surface)] px-3.5 py-2.5">
                  <span className="font-medium text-[var(--color-text)]">
                    Subject &gt; Unit 2 &gt; Parliamentary Committees
                  </span>
                  <span className="rounded-[var(--radius-sm)] bg-[var(--color-success-subtle)] px-2 py-0.5 font-medium text-[var(--color-success-ink)]">
                    Verified source
                  </span>
                </div>
                <div className="flex items-center justify-between rounded-[var(--radius-md)] border border-[var(--color-border)] bg-[var(--color-surface)] px-3.5 py-2.5">
                  <span className="font-medium text-[var(--color-text)]">
                    Shared Resource: Laxmikanth Chapter 22 Notes
                  </span>
                  <span className="text-[var(--color-text-muted)]">
                    Linked to 3 topics
                  </span>
                </div>
                <div className="flex items-center justify-between rounded-[var(--radius-md)] border border-[var(--color-border)] bg-[var(--color-surface)] px-3.5 py-2.5">
                  <span className="inline-flex items-center gap-1.5 font-medium text-[var(--color-text)]">
                    <CalendarClock className="h-3.5 w-3.5 text-[var(--color-brand-primary-ink)]" aria-hidden="true" />
                    <span>Source plan v2 update available</span>
                  </span>
                  <span className="font-semibold text-[var(--color-brand-primary-ink)]">
                    Review diff
                  </span>
                </div>
              </div>
            </div>
          </div>
        </section>
      ) : null}

      {/* Pillar 2: Zero-Credit External-AI Studio */}
      {showPillar('prompt') ? (
        <section
          id="prompt-studio"
          aria-labelledby="pillar-prompt-heading"
          className="grid grid-cols-1 gap-8 rounded-[var(--radius-lg)] border border-[var(--color-border)] bg-[var(--color-surface)] p-6 shadow-[var(--shadow-sm)] sm:p-8 lg:grid-cols-12 lg:items-center"
        >
          <div className="lg:col-span-6">
            <div className="inline-flex h-10 w-10 items-center justify-center rounded-[var(--radius-md)] bg-[var(--color-brand-accent-subtle)] text-[var(--color-brand-accent-ink)]">
              <FileJson2 className="h-5 w-5" aria-hidden="true" />
            </div>
            <h2
              id="pillar-prompt-heading"
              className="mt-4 text-2xl font-bold tracking-tight text-[var(--color-text)]"
            >
              Zero-Credit External-AI Studio
            </h2>
            <p className="mt-3 text-sm leading-6 text-[var(--color-text-muted)] sm:text-base sm:leading-7">
              Generate tailored, schema-ready prompts for ChatGPT, Gemini, or
              Claude at zero Study Buddy credit cost. Paste or upload the JSON
              response into the Import Centre to validate syntax, structure, and
              safety before staging a personal draft.
            </p>
            <ul className="mt-5 space-y-2.5 text-sm text-[var(--color-text)]">
              <li className="flex items-start gap-2.5">
                <CheckCircle2
                  className="mt-0.5 h-4 w-4 shrink-0 text-[var(--color-brand-accent-ink)]"
                  aria-hidden="true"
                />
                <span>
                  Prompt copying and JSON importing never consume platform AI
                  credits
                </span>
              </li>
              <li className="flex items-start gap-2.5">
                <CheckCircle2
                  className="mt-0.5 h-4 w-4 shrink-0 text-[var(--color-brand-accent-ink)]"
                  aria-hidden="true"
                />
                <span>
                  Supports syllabuses, book-to-syllabus mappings, resource
                  manifests, and draft study plans
                </span>
              </li>
              <li className="flex items-start gap-2.5">
                <CheckCircle2
                  className="mt-0.5 h-4 w-4 shrink-0 text-[var(--color-brand-accent-ink)]"
                  aria-hidden="true"
                />
                <span>
                  Multi-stage validation stages drafts for explicit review —
                  never auto-publishing or altering live calendars
                </span>
              </li>
            </ul>
          </div>

          <div className="lg:col-span-6">
            <div className="rounded-[var(--radius-lg)] border border-[var(--color-border)] bg-[var(--color-bg)] p-5">
              <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[var(--color-divider)] pb-3">
                <span className="inline-flex items-center gap-2 text-xs font-semibold text-[var(--color-text)]">
                  <Sparkles className="h-4 w-4 text-[var(--color-brand-accent-ink)]" aria-hidden="true" />
                  <span>JSON Import Validation Pipeline</span>
                </span>
                <span className="rounded-[var(--radius-sm)] bg-[var(--color-success-subtle)] px-2.5 py-0.5 text-xs font-semibold text-[var(--color-success-ink)]">
                  0 credits consumed
                </span>
              </div>
              <div className="mt-4 space-y-2 font-mono text-xs">
                <div className="rounded-[var(--radius-md)] border border-[var(--color-border)] bg-[var(--color-surface)] p-3 text-[var(--color-text)]">
                  1. Syntax &amp; UTF-8 structure check — PASS
                </div>
                <div className="rounded-[var(--radius-md)] border border-[var(--color-border)] bg-[var(--color-surface)] p-3 text-[var(--color-text)]">
                  2. Versioned Schema v1.0.0 validation — PASS
                </div>
                <div className="rounded-[var(--radius-md)] border border-[var(--color-border)] bg-[var(--color-surface)] p-3 text-[var(--color-text)]">
                  3. Staged as personal draft (awaiting user approval)
                </div>
              </div>
            </div>
          </div>
        </section>
      ) : null}

      {/* Pillar 3: Assess & Master */}
      {showPillar('assess') ? (
        <section
          id="assess-master"
          aria-labelledby="pillar-assess-heading"
          className="grid grid-cols-1 gap-8 rounded-[var(--radius-lg)] border border-[var(--color-border)] bg-[var(--color-surface)] p-6 shadow-[var(--shadow-sm)] sm:p-8 lg:grid-cols-12 lg:items-center"
        >
          <div className="lg:col-span-6">
            <div className="inline-flex h-10 w-10 items-center justify-center rounded-[var(--radius-md)] bg-[var(--color-brand-secondary-subtle)] text-[var(--color-brand-secondary-ink)]">
              <ClipboardCheck className="h-5 w-5" aria-hidden="true" />
            </div>
            <h2
              id="pillar-assess-heading"
              className="mt-4 text-2xl font-bold tracking-tight text-[var(--color-text)]"
            >
              Assess &amp; Master
            </h2>
            <p className="mt-3 text-sm leading-6 text-[var(--color-text-muted)] sm:text-base sm:leading-7">
              Run timed examinations, practice drills, and descriptive
              assignments on immutable published snapshots. Every mistake feeds
              directly into your Error Notebook and spaced revision queue.
            </p>
            <ul className="mt-5 space-y-2.5 text-sm text-[var(--color-text)]">
              <li className="flex items-start gap-2.5">
                <CheckCircle2
                  className="mt-0.5 h-4 w-4 shrink-0 text-[var(--color-brand-secondary-ink)]"
                  aria-hidden="true"
                />
                <span>
                  Reusable Question Bank supporting MCQ, numerical,
                  assertion-reason, descriptive, and case-study formats
                </span>
              </li>
              <li className="flex items-start gap-2.5">
                <CheckCircle2
                  className="mt-0.5 h-4 w-4 shrink-0 text-[var(--color-brand-secondary-ink)]"
                  aria-hidden="true"
                />
                <span>
                  Published test snapshots lock questions, marking schemes, and
                  rubrics against mid-exam edits
                </span>
              </li>
              <li className="flex items-start gap-2.5">
                <CheckCircle2
                  className="mt-0.5 h-4 w-4 shrink-0 text-[var(--color-brand-secondary-ink)]"
                  aria-hidden="true"
                />
                <span>
                  Human-first evaluation preserves original answers, optional AI
                  suggestions, and teacher marks independently
                </span>
              </li>
            </ul>
          </div>

          <div className="lg:col-span-6">
            <div className="rounded-[var(--radius-lg)] border border-[var(--color-border)] bg-[var(--color-bg)] p-5">
              <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[var(--color-divider)] pb-3">
                <span className="inline-flex items-center gap-2 text-xs font-semibold text-[var(--color-text)]">
                  <ShieldCheck className="h-4 w-4 text-[var(--color-brand-secondary-ink)]" aria-hidden="true" />
                  <span>Assessment &amp; Revision Loop</span>
                </span>
                <span className="inline-flex items-center gap-1 rounded-[var(--radius-sm)] border border-[var(--color-border)] bg-[var(--color-surface)] px-2 py-0.5 text-xs font-medium text-[var(--color-text)]">
                  <Lock className="h-3 w-3" aria-hidden="true" />
                  <span>Snapshot locked</span>
                </span>
              </div>
              <div className="mt-4 grid grid-cols-1 gap-3 sm:grid-cols-2">
                <div className="rounded-[var(--radius-md)] border border-[var(--color-border)] bg-[var(--color-surface)] p-3.5">
                  <p className="text-xs font-semibold text-[var(--color-text)]">
                    First-Attempt Ranking Rule
                  </p>
                  <p className="mt-1 text-xs leading-5 text-[var(--color-text-muted)]">
                    First eligible attempt governs official standings while
                    later attempts remain open for personal practice.
                  </p>
                </div>
                <div className="rounded-[var(--radius-md)] border border-[var(--color-border)] bg-[var(--color-surface)] p-3.5">
                  <p className="text-xs font-semibold text-[var(--color-text)]">
                    Error Notebook Sync
                  </p>
                  <p className="mt-1 text-xs leading-5 text-[var(--color-text-muted)]">
                    Incorrect answers become tagged revision tasks with clear
                    coverage-vs-mastery tracking.
                  </p>
                </div>
              </div>
            </div>
          </div>
        </section>
      ) : null}

      {/* Pillar 4: Connect & Extend */}
      {showPillar('connect') ? (
        <section
          id="connect-extend"
          aria-labelledby="pillar-connect-heading"
          className="grid grid-cols-1 gap-8 rounded-[var(--radius-lg)] border border-[var(--color-border)] bg-[var(--color-surface)] p-6 shadow-[var(--shadow-sm)] sm:p-8 lg:grid-cols-12 lg:items-center"
        >
          <div className="lg:col-span-6">
            <div className="inline-flex h-10 w-10 items-center justify-center rounded-[var(--radius-md)] bg-[var(--color-brand-primary-subtle)] text-[var(--color-brand-primary-ink)]">
              <Layers className="h-5 w-5" aria-hidden="true" />
            </div>
            <h2
              id="pillar-connect-heading"
              className="mt-4 text-2xl font-bold tracking-tight text-[var(--color-text)]"
            >
              Connect &amp; Extend
            </h2>
            <p className="mt-3 text-sm leading-6 text-[var(--color-text-muted)] sm:text-base sm:leading-7">
              Discover creator-published bundles with per-item access control,
              run live cohort classes with gated recordings, and connect external
              portals through versioned REST APIs and signed webhooks.
            </p>
            <ul className="mt-5 space-y-2.5 text-sm text-[var(--color-text)]">
              <li className="flex items-start gap-2.5">
                <ShoppingBag
                  className="mt-0.5 h-4 w-4 shrink-0 text-[var(--color-brand-primary-ink)]"
                  aria-hidden="true"
                />
                <span>
                  Creator Marketplace enforces strict per-item access isolation
                  between free and paid bundles
                </span>
              </li>
              <li className="flex items-start gap-2.5">
                <Radio
                  className="mt-0.5 h-4 w-4 shrink-0 text-[var(--color-brand-secondary-ink)]"
                  aria-hidden="true"
                />
                <span>
                  Live Learning sessions track attendance and keep join links and
                  recordings scoped to authorised members
                </span>
              </li>
              <li className="flex items-start gap-2.5">
                <Code2
                  className="mt-0.5 h-4 w-4 shrink-0 text-[var(--color-brand-accent-ink)]"
                  aria-hidden="true"
                />
                <span>
                  Versioned OpenAPI REST API, TypeScript &amp; Python SDKs, and
                  HMAC-SHA256 webhooks for DD-oodle &amp; partner apps
                </span>
              </li>
            </ul>
          </div>

          <div className="lg:col-span-6">
            <div className="rounded-[var(--radius-lg)] border border-[var(--color-border)] bg-[var(--color-bg)] p-5">
              <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[var(--color-divider)] pb-3">
                <span className="text-xs font-semibold text-[var(--color-text)]">
                  Ecosystem &amp; Developer Contracts
                </span>
                <span className="font-mono text-xs text-[var(--color-brand-accent-ink)]">
                  OpenAPI 3.1.0
                </span>
              </div>
              <div className="mt-4 space-y-2.5 font-mono text-xs">
                <div className="flex items-center justify-between rounded-[var(--radius-md)] border border-[var(--color-border)] bg-[var(--color-surface)] px-3.5 py-2.5">
                  <span className="text-[var(--color-text)]">
                    GET /api/v1/syllabuses
                  </span>
                  <span className="text-[var(--color-brand-secondary-ink)]">
                    Scoped OAuth2
                  </span>
                </div>
                <div className="flex items-center justify-between rounded-[var(--radius-md)] border border-[var(--color-border)] bg-[var(--color-surface)] px-3.5 py-2.5">
                  <span className="text-[var(--color-text)]">
                    POST /api/v1/webhooks
                  </span>
                  <span className="text-[var(--color-brand-accent-ink)]">
                    HMAC-SHA256
                  </span>
                </div>
                <div className="flex items-center justify-between rounded-[var(--radius-md)] border border-[var(--color-border)] bg-[var(--color-surface)] px-3.5 py-2.5">
                  <span className="text-[var(--color-text)]">
                    SDKs: TypeScript · Python
                  </span>
                  <span className="text-[var(--color-text-muted)]">
                    Zero extra deps
                  </span>
                </div>
              </div>
            </div>
          </div>
        </section>
      ) : null}
    </div>
  );
}
