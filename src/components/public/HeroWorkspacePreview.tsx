'use client';

import { useId, useRef, useState, type KeyboardEvent } from 'react';
import {
  AlertCircle,
  BookOpen,
  CalendarClock,
  CheckCircle2,
  Clock,
  FileCode2,
  Lock,
  Sparkles,
} from 'lucide-react';
import { getNextRovingIndex } from '@/components/ui/a11y';
import { cn } from '@/lib/cn';

type PreviewTabId = 'plan' | 'notebook' | 'prompt';

const PREVIEW_TABS: ReadonlyArray<{
  readonly id: PreviewTabId;
  readonly label: string;
  readonly shortLabel: string;
}> = [
  { id: 'plan', label: "Today's Study Plan", shortLabel: 'Study Plan' },
  {
    id: 'notebook',
    label: 'Error Notebook & Mastery',
    shortLabel: 'Error Notebook',
  },
  {
    id: 'prompt',
    label: 'Zero-Credit Prompt Studio',
    shortLabel: 'Prompt Studio',
  },
] as const;

const STUDY_BLOCKS = [
  {
    time: '07:30',
    title: 'Constitutional Amendments & Basic Structure',
    duration: '35 min',
    status: 'Completed',
    tone: 'success',
  },
  {
    time: '18:00',
    title: 'Graph Traversal Timed Drill (15 MCQs)',
    duration: '45 min',
    status: 'In focus',
    tone: 'primary',
  },
  {
    time: '20:15',
    title: 'Modern History Revision — 1919–1942',
    duration: '30 min',
    status: 'Scheduled',
    tone: 'neutral',
  },
] as const;

const MASTERY_TOPICS = [
  { topic: 'Indian Polity', pct: 82, note: '12/14 subtopics verified' },
  { topic: 'Algorithms & Graphs', pct: 76, note: '3 timed drills passed' },
  { topic: 'Modern History', pct: 58, note: '2 mistakes queued for review' },
] as const;

const VALIDATION_CHECKS = [
  { label: 'JSON syntax valid', status: 'Passed' },
  { label: 'Syllabus Schema v1.0.0', status: 'Matched' },
  { label: 'Draft staged (live schedule untouched)', status: 'Ready' },
] as const;

export function HeroWorkspacePreview() {
  const baseId = useId();
  const [activeTab, setActiveTab] = useState<PreviewTabId>('plan');
  const tabRefs = useRef<Array<HTMLButtonElement | null>>([]);

  function handleTabKeyDown(
    event: KeyboardEvent<HTMLButtonElement>,
    index: number,
  ) {
    const nextIndex = getNextRovingIndex(
      index,
      event.key,
      PREVIEW_TABS.length,
      'horizontal',
    );
    if (nextIndex === null) {
      return;
    }
    event.preventDefault();
    const nextTab = PREVIEW_TABS[nextIndex];
    if (nextTab) {
      setActiveTab(nextTab.id);
      tabRefs.current[nextIndex]?.focus();
    }
  }

  return (
    <div className="overflow-hidden rounded-[var(--radius-lg)] border border-[var(--color-border)] bg-[var(--color-surface)] shadow-[var(--shadow-md)]">
      {/* Top workspace window chrome */}
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[var(--color-divider)] bg-[var(--color-surface-raised)] px-4 py-3">
        <div className="flex items-center gap-2.5 min-w-0">
          <span
            className="inline-flex h-2.5 w-2.5 shrink-0 rounded-full bg-[var(--color-brand-secondary)]"
            aria-hidden="true"
          />
          <span className="truncate text-xs font-semibold text-[var(--color-text)]">
            Maya Sen · Personal Learning Workspace
          </span>
        </div>
        <span className="inline-flex items-center gap-1.5 rounded-[var(--radius-sm)] border border-[var(--color-border)] bg-[var(--color-surface)] px-2.5 py-0.5 text-xs font-medium text-[var(--color-brand-secondary-ink)]">
          <Lock className="h-3 w-3 shrink-0" aria-hidden="true" />
          <span>Personal record isolated</span>
        </span>
      </div>

      {/* Interactive preview tab strip */}
      <div
        role="tablist"
        aria-label="Interactive workspace preview"
        className="flex flex-wrap gap-1 border-b border-[var(--color-divider)] bg-[var(--color-surface)] px-3 pt-2.5 pb-2 sm:px-4"
      >
        {PREVIEW_TABS.map((tab, index) => {
          const isSelected = activeTab === tab.id;
          const tabId = `${baseId}-tab-${tab.id}`;
          const panelId = `${baseId}-panel-${tab.id}`;
          return (
            <button
              key={tab.id}
              ref={(el) => {
                tabRefs.current[index] = el;
              }}
              id={tabId}
              type="button"
              role="tab"
              aria-selected={isSelected}
              aria-controls={panelId}
              tabIndex={isSelected ? 0 : -1}
              onClick={() => setActiveTab(tab.id)}
              onKeyDown={(event) => handleTabKeyDown(event, index)}
              className={cn(
                'inline-flex min-h-10 items-center rounded-[var(--radius-md)] px-3 py-1.5 text-xs font-semibold whitespace-nowrap transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--color-focus)] motion-reduce:transition-none sm:text-sm',
                isSelected
                  ? 'bg-[var(--color-brand-primary-subtle)] text-[var(--color-brand-primary-ink)]'
                  : 'text-[var(--color-text-muted)] hover:bg-[var(--color-surface-raised)] hover:text-[var(--color-text)]',
              )}
            >
              <span className="sm:hidden">{tab.shortLabel}</span>
              <span className="hidden sm:inline">{tab.label}</span>
            </button>
          );
        })}
      </div>

      {/* Tab panels */}
      <div className="p-4 sm:p-5">
        {activeTab === 'plan' ? (
          <div
            id={`${baseId}-panel-plan`}
            role="tabpanel"
            aria-labelledby={`${baseId}-tab-plan`}
            className="space-y-4"
          >
            <div className="flex flex-wrap items-center justify-between gap-3 rounded-[var(--radius-md)] border border-[var(--color-divider)] bg-[var(--color-bg)] p-3.5">
              <div className="flex items-center gap-3.5">
                {/* Inline SVG progress ring */}
                <svg
                  width="52"
                  height="52"
                  viewBox="0 0 52 52"
                  role="img"
                  aria-label="Daily focus completion 64 percent"
                  className="shrink-0"
                >
                  <circle
                    cx="26"
                    cy="26"
                    r="21"
                    fill="none"
                    stroke="var(--color-divider)"
                    strokeWidth="5"
                  />
                  <circle
                    cx="26"
                    cy="26"
                    r="21"
                    fill="none"
                    stroke="var(--color-brand-primary)"
                    strokeWidth="5"
                    strokeLinecap="round"
                    strokeDasharray="84 132"
                    transform="rotate(-90 26 26)"
                  />
                  <text
                    x="26"
                    y="30"
                    textAnchor="middle"
                    fontSize="11"
                    fontWeight="700"
                    fill="var(--color-text)"
                  >
                    64%
                  </text>
                </svg>
                <div>
                  <p className="text-sm font-semibold text-[var(--color-text)]">
                    Today&apos;s Living Schedule
                  </p>
                  <p className="text-xs text-[var(--color-text-muted)]">
                    110 min planned · 1 of 3 study blocks completed
                  </p>
                </div>
              </div>

              <span className="inline-flex items-center gap-1.5 rounded-[var(--radius-sm)] bg-[var(--color-brand-secondary-subtle)] px-2.5 py-1 text-xs font-medium text-[var(--color-brand-secondary-ink)]">
                <CalendarClock className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                <span>Protected from external overwrites</span>
              </span>
            </div>

            <ul className="space-y-2.5">
              {STUDY_BLOCKS.map((block) => (
                <li
                  key={block.time}
                  className="flex items-center justify-between gap-3 rounded-[var(--radius-md)] border border-[var(--color-border)] bg-[var(--color-surface)] px-3.5 py-2.5"
                >
                  <div className="flex min-w-0 items-center gap-3">
                    <span className="shrink-0 font-mono text-xs font-medium text-[var(--color-text-muted)]">
                      {block.time}
                    </span>
                    <div className="min-w-0">
                      <p className="truncate text-sm font-medium text-[var(--color-text)]">
                        {block.title}
                      </p>
                      <p className="text-xs text-[var(--color-text-muted)]">
                        {block.duration}
                      </p>
                    </div>
                  </div>
                  <span
                    className={cn(
                      'inline-flex shrink-0 items-center gap-1 rounded-[var(--radius-sm)] px-2 py-0.5 text-xs font-medium',
                      block.tone === 'success' &&
                        'bg-[var(--color-success-subtle)] text-[var(--color-success-ink)]',
                      block.tone === 'primary' &&
                        'bg-[var(--color-brand-primary-subtle)] text-[var(--color-brand-primary-ink)]',
                      block.tone === 'neutral' &&
                        'bg-[var(--color-surface-raised)] text-[var(--color-text-muted)]',
                    )}
                  >
                    {block.tone === 'success' ? (
                      <CheckCircle2 className="h-3 w-3" aria-hidden="true" />
                    ) : (
                      <Clock className="h-3 w-3" aria-hidden="true" />
                    )}
                    <span>{block.status}</span>
                  </span>
                </li>
              ))}
            </ul>
          </div>
        ) : null}

        {activeTab === 'notebook' ? (
          <div
            id={`${baseId}-panel-notebook`}
            role="tabpanel"
            aria-labelledby={`${baseId}-tab-notebook`}
            className="space-y-4"
          >
            <div className="space-y-3 rounded-[var(--radius-md)] border border-[var(--color-divider)] bg-[var(--color-bg)] p-3.5">
              <div className="flex items-center justify-between gap-2">
                <span className="text-sm font-semibold text-[var(--color-text)]">
                  Syllabus Mastery Snapshot
                </span>
                <span className="text-xs font-medium text-[var(--color-text-muted)]">
                  Updated after every attempt
                </span>
              </div>
              {MASTERY_TOPICS.map((item) => (
                <div key={item.topic} className="space-y-1">
                  <div className="flex items-center justify-between gap-2 text-xs">
                    <span className="font-medium text-[var(--color-text)]">
                      {item.topic}
                    </span>
                    <span className="text-[var(--color-text-muted)]">
                      {item.pct}% · {item.note}
                    </span>
                  </div>
                  <div className="h-2 w-full overflow-hidden rounded-full bg-[var(--color-surface-raised)]">
                    <div
                      className="h-full rounded-full bg-[var(--color-brand-secondary)]"
                      style={{ width: `${item.pct}%` }}
                    />
                  </div>
                </div>
              ))}
            </div>

            <div className="rounded-[var(--radius-md)] border border-[var(--color-border)] bg-[var(--color-surface)] p-3.5">
              <div className="flex items-start justify-between gap-3">
                <div className="flex items-start gap-2.5">
                  <AlertCircle
                    className="mt-0.5 h-4 w-4 shrink-0 text-[var(--color-brand-accent-ink)]"
                    aria-hidden="true"
                  />
                  <div>
                    <p className="text-sm font-semibold text-[var(--color-text)]">
                      Captured Mistake: 1935 Act Federal Court Jurisdiction
                    </p>
                    <p className="mt-1 text-xs leading-5 text-[var(--color-text-muted)]">
                      Missed in Mock Test 4 · Linked to Modern History &gt;
                      Constitutional Evolution
                    </p>
                  </div>
                </div>
                <span className="shrink-0 rounded-[var(--radius-sm)] bg-[var(--color-brand-accent-subtle)] px-2 py-0.5 text-xs font-medium text-[var(--color-brand-accent-ink)]">
                  Needs revision
                </span>
              </div>
              <div className="mt-3 flex items-center gap-2 border-t border-[var(--color-divider)] pt-2.5 text-xs font-medium text-[var(--color-brand-primary-ink)]">
                <BookOpen className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                <span>Added to tomorrow&apos;s 20 min spaced revision block</span>
              </div>
            </div>
          </div>
        ) : null}

        {activeTab === 'prompt' ? (
          <div
            id={`${baseId}-panel-prompt`}
            role="tabpanel"
            aria-labelledby={`${baseId}-tab-prompt`}
            className="space-y-3.5"
          >
            <div className="flex flex-wrap items-center justify-between gap-2 rounded-[var(--radius-md)] border border-[var(--color-divider)] bg-[var(--color-bg)] px-3.5 py-2.5">
              <div className="flex items-center gap-2 text-xs font-semibold text-[var(--color-text)]">
                <Sparkles
                  className="h-4 w-4 shrink-0 text-[var(--color-brand-accent-ink)]"
                  aria-hidden="true"
                />
                <span>Use ChatGPT, Gemini, or Claude free</span>
              </div>
              <span className="rounded-[var(--radius-sm)] bg-[var(--color-success-subtle)] px-2 py-0.5 text-xs font-semibold text-[var(--color-success-ink)]">
                0 platform credits used
              </span>
            </div>

            <div className="rounded-[var(--radius-md)] border border-[var(--color-border)] bg-[var(--color-surface-raised)] p-3.5 font-mono text-xs leading-5 text-[var(--color-text)]">
              <div className="flex items-center gap-2 text-[var(--color-text-muted)]">
                <FileCode2 className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                <span>study-plan-draft.v1.json</span>
              </div>
              <pre className="mt-2 overflow-x-auto text-xs leading-5 text-[var(--color-text)]">
                {`{
  "schemaVersion": "1.0.0",
  "goal": "UPSC Prelims Polity Sprint",
  "blocks": [
    { "topic": "Parliamentary Committees", "mins": 40 }
  ]
}`}
              </pre>
            </div>

            <div className="grid grid-cols-1 gap-2 sm:grid-cols-3">
              {VALIDATION_CHECKS.map((check) => (
                <div
                  key={check.label}
                  className="flex items-center gap-2 rounded-[var(--radius-md)] border border-[var(--color-border)] bg-[var(--color-surface)] px-3 py-2 text-xs"
                >
                  <CheckCircle2
                    className="h-3.5 w-3.5 shrink-0 text-[var(--color-success-ink)]"
                    aria-hidden="true"
                  />
                  <span className="font-medium text-[var(--color-text)]">
                    {check.label}
                  </span>
                </div>
              ))}
            </div>
          </div>
        ) : null}
      </div>
    </div>
  );
}
