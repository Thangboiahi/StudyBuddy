import type { TourDefinition, TourId } from './types';

export const TOUR_DEFINITIONS: readonly TourDefinition[] = [
  {
    id: 'today_hub',
    title: 'Today Hub Tour',
    shortLabel: 'Today Hub',
    entryPath: '/app',
    matchPaths: ['/app'],
    steps: [
      {
        id: 'today-nav',
        targetSelector: '[data-tour="workspace-nav"]',
        title: 'Role-Adaptive Workspace Navigation',
        description:
          'Navigation groups adapt to your active roles—independent learner, student, teacher, creator, or operator—while keeping personal tools clearly separated.',
        tip: 'Collapse the desktop sidebar to a compact icon rail anytime, or tap More on mobile for the full workspace index.',
        placement: 'right',
      },
      {
        id: 'today-pulse',
        targetSelector: '[data-tour="today-kpi-pulse"]',
        title: "Today's Learning Pulse",
        description:
          'Track your daily focus blocks, active personal goals, private notes count, and upcoming deadlines at a calm glance without clutter.',
        tip: 'Schedule coverage stays strictly separate from measured assessment mastery so completion never overstates exam readiness.',
        placement: 'bottom',
      },
      {
        id: 'today-actions',
        targetSelector: '[data-tour="today-quick-actions"]',
        title: 'Quick Actions & Core Study Loop',
        description:
          'Move seamlessly through Study Planner, Progress & Mastery, zero-credit Prompt Studio, and Timed Exams from one focused action grid.',
        placement: 'top',
      },
      {
        id: 'today-notes',
        targetSelector: '[data-tour="today-personal-notes"]',
        title: 'Private Personal Notes & Bookmarks',
        description:
          'Personal space — never visible to institutions or guardians. Your goals, study notes, and bookmarks stay yours even if you leave an institution.',
        placement: 'left',
      },
      {
        id: 'today-cmdk',
        targetSelector: '[data-tour="command-palette-trigger"]',
        title: 'Instant Jump with Cmd/Ctrl+K',
        description:
          'Press Cmd+K (Mac) or Ctrl+K (Windows/Linux) on any screen to jump across workspaces, switch themes, or replay this guide.',
        placement: 'bottom',
      },
    ],
  },
  {
    id: 'study_planner',
    title: 'Study Planner Tour',
    shortLabel: 'Study Planner',
    entryPath: '/app/planner',
    matchPaths: ['/app/planner'],
    steps: [
      {
        id: 'planner-coverage',
        targetSelector: '[data-tour="planner-coverage-strip"]',
        title: 'Schedule Coverage vs. Measured Mastery',
        description:
          'Your schedule completion ring measures planned study tasks only, while Subject Mastery stays anchored to released assessment results.',
        placement: 'bottom',
      },
      {
        id: 'planner-drawers',
        targetSelector: '[data-tour="planner-actions"]',
        title: 'Progressive Authoring Drawers',
        description:
          'Use New Study Plan and Add Task to stage new schedules or sessions inside calm slide-over drawers without losing your place.',
        placement: 'bottom',
      },
      {
        id: 'planner-source-protection',
        targetSelector: '[data-tour="planner-tabs"]',
        title: 'Personal Copies & Source Update Protection',
        description:
          'Every adopted plan creates your own derived copy. When a source template changes, Study Buddy prompts you to merge or keep your schedule—zero silent overwrites.',
        placement: 'top',
      },
      {
        id: 'planner-error-notebook',
        targetSelector: '[data-tour="planner-tabs"]',
        title: 'Error Notebook & Approval-Gated Revisions',
        description:
          'Open the Error Notebook & Proposals tab to log conceptual gaps and explicitly accept or reject weak-topic recovery sessions before they touch your agenda.',
        placement: 'top',
      },
    ],
  },
  {
    id: 'assessment_mastery',
    title: 'Assessments & Mastery Tour',
    shortLabel: 'Mastery & Exams',
    entryPath: '/app/progress',
    matchPaths: ['/app/progress', '/app/exams'],
    steps: [
      {
        id: 'mastery-rings',
        targetSelector: '[data-tour="progress-dual-rings"]',
        title: 'Spot the Coverage-to-Mastery Gap',
        description:
          'Compare Self-Reported Schedule Coverage side by side against Measured Assessment Mastery derived strictly from released evaluations.',
        placement: 'bottom',
      },
      {
        id: 'mastery-weak-topics',
        targetSelector: '[data-tour="progress-mastery-list"]',
        title: 'Filter Weak Topics Below 70%',
        description:
          'Open the Topic Mastery & Sync tab to filter weak topics (< 70%), inspect Practice vs. Exam accuracy, and stage approval-gated revision blocks.',
        placement: 'top',
      },
      {
        id: 'mastery-exams-integrity',
        targetSelector: '[data-tour="exams-directory"]',
        title: 'Timed Exam Integrity vs. Practice Feedback',
        description:
          'On Exams & Practice, Examination mode enforces server-authoritative clocks and keeps answer keys sealed until official release; Practice mode provides immediate feedback.',
        tip: 'Your first eligible examination attempt governs official rankings, while later runs stay open for personal practice.',
        placement: 'top',
      },
      {
        id: 'mastery-cmdk',
        targetSelector: '[data-tour="command-palette-trigger"]',
        title: 'Switch Across the Learning Loop',
        description:
          'Use Cmd/Ctrl+K anytime to move quickly between Exams & Practice, Results & Rankings, Progress & Loop, and Study Planner.',
        placement: 'bottom',
      },
    ],
  },
  {
    id: 'prompt_studio',
    title: 'Prompt Studio Tour',
    shortLabel: 'Prompt Studio',
    entryPath: '/app/prompt-studio',
    matchPaths: ['/app/prompt-studio'],
    steps: [
      {
        id: 'prompt-zero-credits',
        targetSelector: '[data-tour="prompt-zero-credit"]',
        title: '0 Study Buddy AI Credits Required',
        description:
          'Prompt Studio formats structured prompts for your own external ChatGPT, Gemini, or Claude sessions—never spending Study Buddy AI credits.',
        placement: 'bottom',
      },
      {
        id: 'prompt-builder',
        targetSelector: '[data-tour="prompt-workbench"]',
        title: 'Structured Task & Context Builder',
        description:
          'Select a task kind, supply subject, book edition, or source notes, and embed schema v1.0.0 provenance safeguards automatically.',
        placement: 'top',
      },
      {
        id: 'prompt-export',
        targetSelector: '[data-tour="prompt-workbench"]',
        title: 'Copy, Download & Review Safety Checklists',
        description:
          'Copy the generated prompt or download it as UTF-8 text, and open Workflow Guides for printable batching and verification checklists.',
        placement: 'top',
      },
      {
        id: 'prompt-import-handoff',
        targetSelector: '[data-tour="command-palette-trigger"]',
        title: 'Validate JSON Safely in Import Centre',
        description:
          'Once your external AI returns JSON, open Import Centre (/app/imports) via header link or Cmd/Ctrl+K to validate against schema v1.0.0 before saving drafts.',
        placement: 'bottom',
      },
    ],
  },
] as const;

const TOUR_BY_ID: ReadonlyMap<TourId, TourDefinition> = new Map(
  TOUR_DEFINITIONS.map((tour) => [tour.id, tour]),
);

export function getAllTours(): readonly TourDefinition[] {
  return TOUR_DEFINITIONS;
}

export function getTourById(id: TourId): TourDefinition | null {
  return TOUR_BY_ID.get(id) ?? null;
}

export function getTourForPathname(pathname: string): TourDefinition | null {
  const cleanPath = pathname.split('?')[0] ?? pathname;
  for (const tour of TOUR_DEFINITIONS) {
    if (tour.matchPaths.includes(cleanPath)) {
      return tour;
    }
  }
  return null;
}
