'use client';

import { useId, useRef, useState, type KeyboardEvent } from 'react';
import Link from 'next/link';
import {
  ArrowLeft,
  ArrowRight,
  CalendarClock,
  CheckCircle2,
  ClipboardCheck,
  FileJson2,
  GraduationCap,
  Layers,
  Lock,
  Sparkles,
} from 'lucide-react';
import { DemoLaunchButton } from '@/components/demo/DemoLaunchButton';
import { getNextRovingIndex } from '@/components/ui/a11y';
import { cn } from '@/lib/cn';
import type { DemoPersonaId } from '@/lib/demo/personas';
import { isPublicDemoModeEnabled } from '@/lib/env/public';

interface TourStep {
  readonly id: string;
  readonly stepNumber: string;
  readonly shortTitle: string;
  readonly title: string;
  readonly summary: string;
  readonly bullets: readonly string[];
  readonly previewHeader: string;
  readonly previewBadge: string;
  readonly previewRows: ReadonlyArray<{
    readonly label: string;
    readonly value: string;
  }>;
  readonly launchers: ReadonlyArray<{
    readonly personaId: DemoPersonaId;
    readonly label: string;
  }>;
}

const TOUR_STEPS: readonly TourStep[] = [
  {
    id: 'syllabus-plan',
    stepNumber: '01',
    shortTitle: 'Map Syllabus',
    title: 'Map Your Syllabus & Living Study Plan',
    summary:
      'Start from an official exam outline, a creator pack, or your own custom topic tree. Derive a personal daily schedule where source updates propose clean diffs instead of overwriting your edits.',
    bullets: [
      'Subject -> Unit -> Topic -> Learning Objective hierarchy',
      'Separate Schedule Coverage (%) vs Subject Mastery (%) meters',
      'Overdue and due-today reminders built directly into your planner',
    ],
    previewHeader: 'Maya Sen · Study Planner',
    previewBadge: 'Personal source protected',
    previewRows: [
      { label: 'Active Plan', value: 'UPSC Prelims & CS Core (72% covered)' },
      { label: 'Today Focus', value: '110 min planned across 3 blocks' },
      { label: 'Source Diff', value: 'Awaiting learner approval (untouched)' },
    ],
    launchers: [
      {
        personaId: 'independent_learner',
        label: 'Jump into Live Demo as Maya Sen',
      },
    ],
  },
  {
    id: 'prompt-studio',
    stepNumber: '02',
    shortTitle: 'Zero-Credit AI',
    title: 'Generate & Validate with Zero-Credit Prompt Studio',
    summary:
      'Copy structured prompts tailored to your syllabus and run them free in ChatGPT, Gemini, or Claude. Validate the JSON output and stage a reviewable draft without spending platform credits.',
    bullets: [
      'Zero Study Buddy AI credits consumed for prompt copy or JSON import',
      'Versioned schemas verify syntax, topic structure, and provenance safety',
      'Materialise drafts into personal goals, notes, or syllabus trees',
    ],
    previewHeader: 'Prompt Studio & Import Centre',
    previewBadge: '0 credits used',
    previewRows: [
      { label: 'Target Schema', value: 'study-plan-draft.v1.schema.json' },
      { label: 'Validation Gate', value: 'Syntax OK · Schema v1.0.0 · Safe' },
      { label: 'Staging State', value: 'Draft ready — live schedule untouched' },
    ],
    launchers: [
      {
        personaId: 'independent_learner',
        label: 'Jump into Live Demo as Maya Sen',
      },
    ],
  },
  {
    id: 'timed-exams',
    stepNumber: '03',
    shortTitle: 'Tests & Errors',
    title: 'Take Immutable Timed Tests & Capture Errors',
    summary:
      'Deliver timed examinations and cohort drills against locked test snapshots. Every missed concept flows straight into your Error Notebook to schedule targeted revision.',
    bullets: [
      'Server-authoritative timer and locked exam snapshot integrity',
      'Practice and Revision modes for immediate self-testing',
      'Mistakes convert into actionable spaced-revision blocks',
    ],
    previewHeader: 'Arjun Verma · Exams & Error Notebook',
    previewBadge: 'Snapshot locked',
    previewRows: [
      { label: 'Active Assessment', value: 'Electrostatics & Gauss Law' },
      { label: 'Private Notes', value: 'Isolated from teachers & guardians' },
      { label: 'Captured Mistakes', value: 'Queued into next revision sprint' },
    ],
    launchers: [
      {
        personaId: 'student',
        label: 'Jump into Live Demo as Arjun Verma',
      },
    ],
  },
  {
    id: 'cohort-grading',
    stepNumber: '04',
    shortTitle: 'Cohorts & Grading',
    title: 'Coordinate Cohorts & Human-First Grading',
    summary:
      'Faculty distribute assignments selectively to specific cohorts while preserving each student’s private workspace. Human teachers hold final authority over descriptive marks.',
    bullets: [
      'Selective cohort targeting avoids noisy whole-institute broadcasts',
      'Original submissions, AI suggestions, and human marks stored separately',
      'Institutional membership never grants access to private personal notes',
    ],
    previewHeader: 'Dr. Kavita Rao · Apex Academy',
    previewBadge: 'Human-first grading',
    previewRows: [
      { label: 'Distributed Tasks', value: '2 active Physics cohort assignments' },
      { label: 'Pending Review', value: '1 descriptive submission queued' },
      { label: 'Privacy Guard', value: 'Only shared academic work visible' },
    ],
    launchers: [
      {
        personaId: 'teacher',
        label: 'Jump into Live Demo as Dr. Kavita Rao',
      },
    ],
  },
  {
    id: 'publish-scale',
    stepNumber: '05',
    shortTitle: 'Publish & Scale',
    title: 'Publish Marketplace Bundles & Operate at Scale',
    summary:
      'Edu-creators package verified syllabuses and test series with per-item entitlement isolation, while platform operators monitor SLOs, residency, and release readiness gates.',
    bullets: [
      'Strict per-item access boundaries on free vs paid creator bundles',
      'Balanced creator payout ledger and transparent revenue history',
      'Regional data residency, kill switches, and release readiness checks',
    ],
    previewHeader: 'Devika Nair & Aarav Kapoor · Studio & Ops',
    previewBadge: 'Entitlement & SRE ready',
    previewRows: [
      { label: 'Creator Storefront', value: 'Published bundles & payout ledger' },
      { label: 'Platform Ops', value: 'SLOs, feature flags & DR readiness' },
      { label: 'Residency Policy', value: 'Preserves universal personal accounts' },
    ],
    launchers: [
      {
        personaId: 'creator',
        label: 'Jump into Demo as Devika Nair',
      },
      {
        personaId: 'platform_operator',
        label: 'Jump into Demo as Aarav Kapoor',
      },
    ],
  },
] as const;

const STEP_ICONS = [
  CalendarClock,
  FileJson2,
  ClipboardCheck,
  GraduationCap,
  Layers,
] as const;

export function InteractiveProductTour() {
  const baseId = useId();
  const [activeIndex, setActiveIndex] = useState(0);
  const tabRefs = useRef<Array<HTMLButtonElement | null>>([]);
  const demoEnabled = isPublicDemoModeEnabled();

  const currentStep = TOUR_STEPS[activeIndex] ?? TOUR_STEPS[0];
  if (!currentStep) {
    return null;
  }

  const ActiveIcon = STEP_ICONS[activeIndex] ?? Sparkles;

  function handleTabKeyDown(
    event: KeyboardEvent<HTMLButtonElement>,
    index: number,
  ) {
    const nextIndex = getNextRovingIndex(
      index,
      event.key,
      TOUR_STEPS.length,
      'horizontal',
    );
    if (nextIndex === null) {
      return;
    }
    event.preventDefault();
    setActiveIndex(nextIndex);
    tabRefs.current[nextIndex]?.focus();
  }

  return (
    <div className="space-y-6">
      {/* Stepper Tab Strip */}
      <div className="flex flex-col gap-4 rounded-[var(--radius-lg)] border border-[var(--color-border)] bg-[var(--color-surface)] p-4 shadow-[var(--shadow-sm)] sm:p-5">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <span className="text-xs font-semibold text-[var(--color-brand-primary-ink)]">
            Step {activeIndex + 1} of {TOUR_STEPS.length}
          </span>
          <div className="h-2 w-40 overflow-hidden rounded-full bg-[var(--color-surface-raised)]">
            <div
              className="h-full rounded-full bg-[var(--color-brand-primary)] transition-all motion-reduce:transition-none"
              style={{ width: `${((activeIndex + 1) / TOUR_STEPS.length) * 100}%` }}
            />
          </div>
        </div>

        <div
          role="tablist"
          aria-label="Product tour steps"
          className="grid grid-cols-2 gap-2 sm:grid-cols-5"
        >
          {TOUR_STEPS.map((step, index) => {
            const isSelected = index === activeIndex;
            return (
              <button
                key={step.id}
                ref={(el) => {
                  tabRefs.current[index] = el;
                }}
                id={`${baseId}-tour-tab-${step.id}`}
                type="button"
                role="tab"
                aria-selected={isSelected}
                aria-controls={`${baseId}-tour-panel`}
                tabIndex={isSelected ? 0 : -1}
                onClick={() => setActiveIndex(index)}
                onKeyDown={(event) => handleTabKeyDown(event, index)}
                className={cn(
                  'flex min-h-11 items-center gap-2 rounded-[var(--radius-md)] border px-3 py-2 text-left text-xs font-semibold transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--color-focus)] motion-reduce:transition-none',
                  isSelected
                    ? 'border-[var(--color-brand-primary)] bg-[var(--color-brand-primary)] text-[var(--color-brand-primary-fg)]'
                    : 'border-[var(--color-border)] bg-[var(--color-bg)] text-[var(--color-text)] hover:bg-[var(--color-surface-raised)]',
                )}
              >
                <span className="font-mono opacity-80">{step.stepNumber}</span>
                <span className="truncate">{step.shortTitle}</span>
              </button>
            );
          })}
        </div>
      </div>

      {/* Active Tour Step Card */}
      <div
        id={`${baseId}-tour-panel`}
        role="tabpanel"
        aria-labelledby={`${baseId}-tour-tab-${currentStep.id}`}
        className="grid grid-cols-1 gap-8 rounded-[var(--radius-lg)] border border-[var(--color-border)] bg-[var(--color-surface)] p-6 shadow-[var(--shadow-sm)] sm:p-8 lg:grid-cols-12 lg:items-center"
      >
        <div className="lg:col-span-6">
          <div className="inline-flex h-10 w-10 items-center justify-center rounded-[var(--radius-md)] bg-[var(--color-brand-primary-subtle)] text-[var(--color-brand-primary-ink)]">
            <ActiveIcon className="h-5 w-5" aria-hidden="true" />
          </div>

          <h2 className="mt-4 text-2xl font-bold tracking-tight text-[var(--color-text)]">
            {currentStep.title}
          </h2>
          <p className="mt-3 text-sm leading-6 text-[var(--color-text-muted)] sm:text-base sm:leading-7">
            {currentStep.summary}
          </p>

          <ul className="mt-5 space-y-2.5">
            {currentStep.bullets.map((bullet) => (
              <li
                key={bullet}
                className="flex items-start gap-2.5 text-sm leading-6 text-[var(--color-text)]"
              >
                <CheckCircle2
                  className="mt-1 h-4 w-4 shrink-0 text-[var(--color-brand-secondary-ink)]"
                  aria-hidden="true"
                />
                <span>{bullet}</span>
              </li>
            ))}
          </ul>

          <div className="mt-6 flex flex-wrap items-center gap-3">
            {demoEnabled ? (
              currentStep.launchers.map((launcher, idx) => (
                <DemoLaunchButton
                  key={launcher.personaId}
                  personaId={launcher.personaId}
                  label={launcher.label}
                  variant={idx === 0 ? 'primary' : 'secondary'}
                />
              ))
            ) : (
              <Link
                href="/auth/sign-in"
                className="inline-flex min-h-11 items-center justify-center rounded-[var(--radius-md)] bg-[var(--color-brand-primary)] px-5 py-2.5 text-sm font-semibold text-[var(--color-brand-primary-fg)] transition-opacity hover:opacity-95 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--color-focus)] motion-reduce:transition-none"
              >
                Sign in to try this workflow
              </Link>
            )}
          </div>
        </div>

        {/* Step Preview Mockup */}
        <div className="lg:col-span-6">
          <div className="overflow-hidden rounded-[var(--radius-lg)] border border-[var(--color-border)] bg-[var(--color-bg)] shadow-[var(--shadow-sm)]">
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[var(--color-divider)] bg-[var(--color-surface-raised)] px-4 py-3">
              <span className="text-xs font-semibold text-[var(--color-text)]">
                {currentStep.previewHeader}
              </span>
              <span className="inline-flex items-center gap-1 rounded-[var(--radius-sm)] border border-[var(--color-border)] bg-[var(--color-surface)] px-2 py-0.5 text-xs font-medium text-[var(--color-brand-secondary-ink)]">
                <Lock className="h-3 w-3" aria-hidden="true" />
                <span>{currentStep.previewBadge}</span>
              </span>
            </div>

            <div className="divide-y divide-[var(--color-divider)]">
              {currentStep.previewRows.map((row) => (
                <div
                  key={row.label}
                  className="flex flex-wrap items-center justify-between gap-2 px-4 py-3.5 text-xs sm:text-sm"
                >
                  <span className="font-medium text-[var(--color-text-muted)]">
                    {row.label}
                  </span>
                  <span className="font-semibold text-[var(--color-text)]">
                    {row.value}
                  </span>
                </div>
              ))}
            </div>
          </div>

          <div className="mt-4 flex items-center justify-between gap-3">
            <button
              type="button"
              onClick={() => setActiveIndex((prev) => Math.max(0, prev - 1))}
              disabled={activeIndex === 0}
              className="inline-flex min-h-11 items-center gap-2 rounded-[var(--radius-md)] border border-[var(--color-border)] bg-[var(--color-surface)] px-4 py-2 text-sm font-medium text-[var(--color-text)] transition-colors hover:bg-[var(--color-surface-raised)] disabled:opacity-45 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--color-focus)] motion-reduce:transition-none"
            >
              <ArrowLeft className="h-4 w-4" aria-hidden="true" />
              <span>Previous Step</span>
            </button>

            <button
              type="button"
              onClick={() =>
                setActiveIndex((prev) =>
                  Math.min(TOUR_STEPS.length - 1, prev + 1),
                )
              }
              disabled={activeIndex === TOUR_STEPS.length - 1}
              className="inline-flex min-h-11 items-center gap-2 rounded-[var(--radius-md)] border border-[var(--color-border)] bg-[var(--color-surface)] px-4 py-2 text-sm font-medium text-[var(--color-text)] transition-colors hover:bg-[var(--color-surface-raised)] disabled:opacity-45 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--color-focus)] motion-reduce:transition-none"
            >
              <span>Next Step</span>
              <ArrowRight className="h-4 w-4" aria-hidden="true" />
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
