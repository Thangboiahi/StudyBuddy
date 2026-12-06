'use client';

import { useId, useRef, useState, type KeyboardEvent } from 'react';
import Link from 'next/link';
import {
  Building2,
  CheckCircle2,
  Code2,
  Compass,
  GraduationCap,
  Layers,
  Lock,
  ShieldCheck,
  Sparkles,
} from 'lucide-react';
import { DemoLaunchButton } from '@/components/demo/DemoLaunchButton';
import { getNextRovingIndex } from '@/components/ui/a11y';
import { cn } from '@/lib/cn';
import type { DemoPersonaId } from '@/lib/demo/personas';
import { isPublicDemoModeEnabled } from '@/lib/env/public';

type RoleTabId =
  | 'independent'
  | 'student'
  | 'teacher'
  | 'institution'
  | 'creator'
  | 'parent_developer';

interface RoleLauncherTarget {
  readonly personaId: DemoPersonaId;
  readonly label: string;
}

interface RoleShowcaseItem {
  readonly id: RoleTabId;
  readonly tabLabel: string;
  readonly personaName: string;
  readonly personaBadge: string;
  readonly headline: string;
  readonly summary: string;
  readonly highlights: readonly string[];
  readonly previewTitle: string;
  readonly previewRows: ReadonlyArray<{
    readonly label: string;
    readonly detail: string;
    readonly status: string;
  }>;
  readonly footerNote: string;
  readonly launchers: readonly RoleLauncherTarget[];
}

const ROLE_SHOWCASE_ITEMS: readonly RoleShowcaseItem[] = [
  {
    id: 'independent',
    tabLabel: 'Independent Learners',
    personaName: 'Maya Sen',
    personaBadge: 'Independent Learner · UPSC & CS',
    headline: 'Own your syllabus, study calendar, and revision loop.',
    summary:
      'Build personal study plans from any syllabus, import structured AI drafts at zero credit cost, and keep every note and mock attempt under your own account.',
    highlights: [
      'Derive daily study blocks without external templates overwriting edits',
      'Capture wrong answers straight into your spaced-revision notebook',
      'Carry your study history even if you join or leave any institute',
    ],
    previewTitle: 'Personal Study Cockpit',
    previewRows: [
      {
        label: 'UPSC Prelims & CS Core Plan',
        detail: '72% syllabus covered · 4 weeks ahead of target',
        status: 'On track',
      },
      {
        label: 'Error Notebook Queue',
        detail: '6 flagged concepts scheduled for weekend drill',
        status: 'Active',
      },
      {
        label: 'Marketplace Access',
        detail: '2 unlocked test packs · strict boundary on locked bundles',
        status: 'Scoped',
      },
    ],
    footerNote: 'Works completely standalone — no school or institute required.',
    launchers: [
      {
        personaId: 'independent_learner',
        label: 'Launch Demo as Maya Sen',
      },
    ],
  },
  {
    id: 'student',
    tabLabel: 'School & Coaching Students',
    personaName: 'Arjun Verma',
    personaBadge: 'Class 12 Student · Apex Academy',
    headline: 'Receive cohort assignments without exposing private notes.',
    summary:
      'Stay synced with classroom deadlines and live sessions while keeping your personal study reflections, bookmarks, and extra practice completely private.',
    highlights: [
      'Selective cohort assignments appear cleanly alongside personal blocks',
      'Join live coaching classes and revisit authorised session recordings',
      'Private personal notes stay invisible to teachers and guardians',
    ],
    previewTitle: 'Student Workspace · Two Clear Boundaries',
    previewRows: [
      {
        label: 'Electrostatics & Gauss Law Diagnostic',
        detail: 'Distributed by Apex Academy · Due Friday',
        status: 'Cohort task',
      },
      {
        label: 'Live Doubt Clearing — Wave Optics',
        detail: 'Scheduled 17:30 · Attendance & recording linked',
        status: 'Upcoming',
      },
      {
        label: 'Personal Weak-Topic Formula Sheet',
        detail: 'Visible only to Arjun Verma',
        status: 'Private',
      },
    ],
    footerNote:
      'Leaving an academy preserves your universal account and personal notes.',
    launchers: [
      {
        personaId: 'student',
        label: 'Launch Demo as Arjun Verma',
      },
    ],
  },
  {
    id: 'teacher',
    tabLabel: 'Teachers & Evaluators',
    personaName: 'Dr. Kavita Rao',
    personaBadge: 'Physics Faculty · Apex Academy',
    headline: 'Author rigorous tests with locked snapshots and human grading.',
    summary:
      'Curate verified question banks, publish immutable exam snapshots so tests never drift mid-attempt, and review descriptive answers with full human authority.',
    highlights: [
      'Locked test snapshots prevent mid-exam question or rubric edits',
      'Objective auto-scoring paired with human-override descriptive review',
      'Distribute targeted assessments to specific batches or cohorts',
    ],
    previewTitle: 'Faculty Evaluation & Assessment Queue',
    previewRows: [
      {
        label: 'Electrostatics & Gauss Law Diagnostic',
        detail: 'Published snapshot v1 · 1 submission awaiting review',
        status: 'Grading open',
      },
      {
        label: 'Wave Optics Fringe Derivation Sheet',
        detail: 'Distributed to Batch XII-A · rubric locked',
        status: 'Distributed',
      },
      {
        label: 'Human Grading Override Policy',
        detail: 'Original responses and teacher marks preserved separately',
        status: 'Verified',
      },
    ],
    footerNote:
      'AI grading hints never silently replace an educator’s final mark.',
    launchers: [
      {
        personaId: 'teacher',
        label: 'Launch Demo as Dr. Kavita Rao',
      },
    ],
  },
  {
    id: 'institution',
    tabLabel: 'Institution Admins',
    personaName: 'Rohan Mehta',
    personaBadge: 'Academic Director · Apex Academy',
    headline: 'Manage cohorts and governance without invading personal lives.',
    summary:
      'Coordinate teachers, student cohorts, selective academic notices, and regional data residency while keeping institutional records separate from learner-owned workspaces.',
    highlights: [
      'Role-scoped permissions for directors, faculty, and batch learners',
      'Selective cohort distribution prevents noisy whole-school broadcasts',
      'Regional residency controls and safe offboarding that respects learners',
    ],
    previewTitle: 'Apex Academy · Institutional Console',
    previewRows: [
      {
        label: 'Active Cohorts & Faculty',
        detail: 'Class 12 Physics · scoped teacher & student memberships',
        status: 'Isolated',
      },
      {
        label: 'Selective Academic Notices',
        detail: 'Only assigned batch students receive exam updates',
        status: 'Targeted',
      },
      {
        label: 'Data Residency & Offboarding',
        detail: 'Institutional exports respect learner personal ownership',
        status: 'Compliant',
      },
    ],
    footerNote:
      'Institution controls govern institutional records — never private diaries.',
    launchers: [
      {
        personaId: 'institution_admin',
        label: 'Launch Demo as Rohan Mehta',
      },
    ],
  },
  {
    id: 'creator',
    tabLabel: 'Edu-Creators',
    personaName: 'Devika Nair',
    personaBadge: 'Verified Edu-Creator',
    headline: 'Publish structured syllabuses and test series with clear payouts.',
    summary:
      'Package your verified syllabuses, mock test series, and curated resource bundles for learners worldwide with strict entitlement gating and transparent revenue tracking.',
    highlights: [
      'Separate creator studio keeping authored drafts isolated until release',
      'Per-item marketplace entitlements protect paid test and note bundles',
      'Transparent creator ledger tracking sales, refunds, and payouts',
    ],
    previewTitle: 'Creator Studio & Marketplace Ledger',
    previewRows: [
      {
        label: 'Competitive Physics Mastery Pack',
        detail: 'Syllabus tree + 4 timed mock tests + formula sheets',
        status: 'Published',
      },
      {
        label: 'Entitlement Enforcement',
        detail: 'Paid question banks remain locked until verified checkout',
        status: 'Protected',
      },
      {
        label: 'Creator Payout Ledger',
        detail: 'Balanced net earnings & settlement breakdown',
        status: 'Audited',
      },
    ],
    footerNote:
      'Subscribers receive personal derived plans so creator edits never break schedules.',
    launchers: [
      {
        personaId: 'creator',
        label: 'Launch Demo as Devika Nair',
      },
    ],
  },
  {
    id: 'parent_developer',
    tabLabel: 'Parents & Developers',
    personaName: 'Sunita Verma & Nikhil Joshi',
    personaBadge: 'Guardian Observer · Integration Engineer',
    headline: 'Consented family visibility and clean API integration.',
    summary:
      'Parents see only consented summaries and institutional deadlines, while ecosystem developers integrate cleanly through versioned REST endpoints and signed webhooks.',
    highlights: [
      'Guardian view shows milestone progress while hiding private personal notes',
      'Versioned REST API with TypeScript & Python SDKs for partner portals',
      'Signed webhooks and partner SSO built for DD-oodle & coaching apps',
    ],
    previewTitle: 'Scoped Guardian Summary & Partner API',
    previewRows: [
      {
        label: 'Sunita Verma · Guardian View',
        detail: 'Arjun’s weekly study consistency & school deadlines visible',
        status: 'Consented',
      },
      {
        label: 'Private Study Notes Boundary',
        detail: 'Hidden from guardian & institutional views by default',
        status: 'Protected',
      },
      {
        label: 'Nikhil Joshi · /api/v1 & Webhooks',
        detail: 'Scoped API keys & HMAC-signed delivery events active',
        status: 'Connected',
      },
    ],
    footerNote:
      'Explore both Guardian Observer and Integration Engineer live in the sandbox.',
    launchers: [
      {
        personaId: 'guardian_observer',
        label: 'Launch Demo as Sunita Verma',
      },
      {
        personaId: 'developer',
        label: 'Launch Demo as Nikhil Joshi',
      },
    ],
  },
] as const;

const ROLE_ICONS: Readonly<Record<RoleTabId, typeof Compass>> = {
  independent: Compass,
  student: GraduationCap,
  teacher: ShieldCheck,
  institution: Building2,
  creator: Layers,
  parent_developer: Code2,
};

export function RoleShowcaseSection() {
  const baseId = useId();
  const [selectedId, setSelectedId] = useState<RoleTabId>('independent');
  const tabRefs = useRef<Array<HTMLButtonElement | null>>([]);
  const demoEnabled = isPublicDemoModeEnabled();

  const activeRole =
    ROLE_SHOWCASE_ITEMS.find((item) => item.id === selectedId) ??
    ROLE_SHOWCASE_ITEMS[0];

  if (!activeRole) {
    return null;
  }

  function handleTabKeyDown(
    event: KeyboardEvent<HTMLButtonElement>,
    index: number,
  ) {
    const nextIndex = getNextRovingIndex(
      index,
      event.key,
      ROLE_SHOWCASE_ITEMS.length,
      'horizontal',
    );
    if (nextIndex === null) {
      return;
    }
    event.preventDefault();
    const nextRole = ROLE_SHOWCASE_ITEMS[nextIndex];
    if (nextRole) {
      setSelectedId(nextRole.id);
      tabRefs.current[nextIndex]?.focus();
    }
  }

  return (
    <section
      id="roles"
      aria-labelledby="roles-heading"
      className="border-b border-[var(--color-divider)] bg-[var(--color-surface)] py-14 sm:py-20"
    >
      <div className="mx-auto w-full max-w-7xl px-4 sm:px-6 lg:px-8">
        <div className="max-w-2xl">
          <p className="text-sm font-semibold text-[var(--color-brand-primary-ink)]">
            Built for one universal account
          </p>
          <h2
            id="roles-heading"
            className="mt-2 text-2xl font-bold tracking-tight text-[var(--color-text)] sm:text-3xl"
          >
            Six ways people use Study Buddy — without separate accounts
          </h2>
          <p className="mt-3 text-base leading-7 text-[var(--color-text-muted)]">
            Switch hats seamlessly between self-study, classroom learning,
            teaching, institutional leadership, content creation, and family or
            platform integrations.
          </p>
        </div>

        {/* 6-Role Interactive Pill Selector */}
        <div
          role="tablist"
          aria-label="Explore Study Buddy by role"
          className="mt-8 flex flex-wrap gap-2"
        >
          {ROLE_SHOWCASE_ITEMS.map((role, index) => {
            const Icon = ROLE_ICONS[role.id];
            const isSelected = role.id === activeRole.id;
            return (
              <button
                key={role.id}
                ref={(el) => {
                  tabRefs.current[index] = el;
                }}
                id={`${baseId}-role-tab-${role.id}`}
                type="button"
                role="tab"
                aria-selected={isSelected}
                aria-controls={`${baseId}-role-panel`}
                tabIndex={isSelected ? 0 : -1}
                onClick={() => setSelectedId(role.id)}
                onKeyDown={(event) => handleTabKeyDown(event, index)}
                className={cn(
                  'inline-flex min-h-11 items-center gap-2 rounded-full border px-4 py-2 text-sm font-medium transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--color-focus)] motion-reduce:transition-none',
                  isSelected
                    ? 'border-[var(--color-brand-primary)] bg-[var(--color-brand-primary)] text-[var(--color-brand-primary-fg)] shadow-[var(--shadow-sm)]'
                    : 'border-[var(--color-border)] bg-[var(--color-bg)] text-[var(--color-text)] hover:bg-[var(--color-surface-raised)]',
                )}
              >
                <Icon className="h-4 w-4 shrink-0" aria-hidden="true" />
                <span>{role.tabLabel}</span>
              </button>
            );
          })}
        </div>

        {/* Active Role Panel */}
        <div
          id={`${baseId}-role-panel`}
          role="tabpanel"
          aria-labelledby={`${baseId}-role-tab-${activeRole.id}`}
          className="mt-6 grid grid-cols-1 gap-8 rounded-[var(--radius-lg)] border border-[var(--color-border)] bg-[var(--color-bg)] p-6 shadow-[var(--shadow-sm)] sm:p-8 lg:grid-cols-12 lg:items-center"
        >
          <div className="lg:col-span-6">
            <div className="flex flex-wrap items-center gap-2">
              <span className="inline-flex items-center gap-1.5 rounded-[var(--radius-sm)] bg-[var(--color-brand-secondary-subtle)] px-2.5 py-1 text-xs font-semibold text-[var(--color-brand-secondary-ink)]">
                <Sparkles className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                <span>{activeRole.personaName}</span>
              </span>
              <span className="text-xs font-medium text-[var(--color-text-muted)]">
                {activeRole.personaBadge}
              </span>
            </div>

            <h3 className="mt-4 text-xl font-bold tracking-tight text-[var(--color-text)] sm:text-2xl">
              {activeRole.headline}
            </h3>

            <p className="mt-3 text-sm leading-6 text-[var(--color-text-muted)] sm:text-base sm:leading-7">
              {activeRole.summary}
            </p>

            <ul className="mt-5 space-y-2.5">
              {activeRole.highlights.map((point) => (
                <li
                  key={point}
                  className="flex items-start gap-2.5 text-sm leading-6 text-[var(--color-text)]"
                >
                  <CheckCircle2
                    className="mt-1 h-4 w-4 shrink-0 text-[var(--color-brand-primary-ink)]"
                    aria-hidden="true"
                  />
                  <span>{point}</span>
                </li>
              ))}
            </ul>

            <div className="mt-6 flex flex-wrap items-center gap-3">
              {demoEnabled ? (
                activeRole.launchers.map((launcher, idx) => (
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
                  Sign in to explore workspace
                </Link>
              )}
            </div>
          </div>

          {/* Authentic Role Workspace Mini-Card */}
          <div className="lg:col-span-6">
            <div className="overflow-hidden rounded-[var(--radius-lg)] border border-[var(--color-border)] bg-[var(--color-surface)] shadow-[var(--shadow-sm)]">
              <div className="flex items-center justify-between gap-2 border-b border-[var(--color-divider)] bg-[var(--color-surface-raised)] px-4 py-3">
                <span className="text-xs font-semibold text-[var(--color-text)]">
                  {activeRole.previewTitle}
                </span>
                <span className="inline-flex items-center gap-1 text-xs font-medium text-[var(--color-text-muted)]">
                  <Lock className="h-3 w-3" aria-hidden="true" />
                  <span>Role-scoped</span>
                </span>
              </div>

              <div className="divide-y divide-[var(--color-divider)]">
                {activeRole.previewRows.map((row) => (
                  <div
                    key={row.label}
                    className="flex flex-wrap items-center justify-between gap-3 px-4 py-3.5"
                  >
                    <div className="min-w-0 flex-1">
                      <p className="text-sm font-semibold text-[var(--color-text)]">
                        {row.label}
                      </p>
                      <p className="mt-0.5 text-xs leading-5 text-[var(--color-text-muted)]">
                        {row.detail}
                      </p>
                    </div>
                    <span className="shrink-0 rounded-[var(--radius-sm)] border border-[var(--color-border)] bg-[var(--color-surface-raised)] px-2.5 py-1 text-xs font-medium text-[var(--color-text)]">
                      {row.status}
                    </span>
                  </div>
                ))}
              </div>

              <div className="border-t border-[var(--color-divider)] bg-[var(--color-bg)] px-4 py-3 text-xs text-[var(--color-text-muted)]">
                {activeRole.footerNote}
              </div>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
