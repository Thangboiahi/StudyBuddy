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
        id: 'today-command-bar',
        targetSelector: '[data-tour="command-palette-trigger"]',
        title: 'Quick Search & Commands (Cmd / Ctrl + K)',
        description:
          'Jump straight to any workspace, search syllabus topics, or switch themes without hunting through menus.',
        tip: 'Press Cmd+K (or Ctrl+K) from any screen to open instant search.',
        placement: 'bottom',
      },
      {
        id: 'today-sidebar-nav',
        targetSelector: '[data-tour="sidebar-nav"]',
        title: 'Role-First Main Spaces',
        description:
          'Your sidebar highlights the 5–6 spaces you use most for your active role, while keeping every other tool one click away under "More tools".',
        tip: 'One account works across self-study, school classes, teaching, and course creation.',
        placement: 'right',
      },
      {
        id: 'today-companion-trigger',
        targetSelector: '[data-tour="ai-companion-trigger"]',
        title: 'Study Buddy AI Companion',
        description:
          'Open the Study Buddy drawer anytime to generate free prompts for ChatGPT/Claude/Gemini (0 Credits) or ask the built-in AI Tutor.',
        tip: 'AI help automatically pauses during graded exams to keep testing fair.',
        placement: 'bottom',
      },
      {
        id: 'today-main-content',
        targetSelector: '#main-content',
        title: 'Focused Daily Study Queue',
        description:
          'Review due study blocks, upcoming tests, and your active study streak in one calm daily view.',
        tip: 'Click any task to start studying or open the guide menu (?) for screen-specific tips.',
        placement: 'center',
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
        id: 'planner-personal-copy',
        targetSelector: '#main-content',
        title: 'Your Schedule Stays Yours',
        description:
          'Whether you build a plan from scratch or adopt a shared template from a teacher or creator, you get your own personal schedule.',
        tip: 'If a template author publishes an update, you decide whether to merge changes or keep your schedule as-is.',
        placement: 'center',
      },
      {
        id: 'planner-progressive-drawers',
        targetSelector: '#main-content',
        title: 'Progressive Authoring Drawers',
        description:
          'Create plans, add study tasks, or adjust recurrence in slide-over drawers so your calendar and task list stay uncluttered.',
        tip: 'Press Escape anytime to close a drawer without losing your place.',
        placement: 'center',
      },
      {
        id: 'planner-adaptive-proposals',
        targetSelector: '#main-content',
        title: 'Preview Revision Suggestions Safely',
        description:
          'When practice tests reveal weak topics, Study Buddy suggests revision blocks as a preview—nothing changes on your calendar until you approve.',
        placement: 'center',
      },
      {
        id: 'planner-calendar-sync',
        targetSelector: '[data-tour="sidebar-nav"]',
        title: 'Optional Google Calendar Sync',
        description:
          'Keep Study Buddy as your primary study schedule and optionally sync focus blocks to Google Calendar from Integrations.',
        placement: 'right',
      },
    ],
  },
  {
    id: 'assessment_mastery',
    title: 'Assessment & Mastery Tour',
    shortLabel: 'Exams & Progress',
    entryPath: '/app/progress',
    matchPaths: ['/app/progress', '/app/exams', '/app/tests', '/app/results'],
    steps: [
      {
        id: 'assessment-fair-questions',
        targetSelector: '#main-content',
        title: 'Fair, Locked-In Exam Questions',
        description:
          'Once a test is published, its questions and grading rules stay fixed for every attempt so scoring is always fair.',
        placement: 'center',
      },
      {
        id: 'assessment-exam-modes',
        targetSelector: '#main-content',
        title: 'Practice Mode vs. Timed Exams',
        description:
          'Use Practice Mode for immediate explanations, or Examination Mode for a realistic timer, automatic saving, and paused AI tools.',
        tip: 'Your first eligible attempt counts toward official rankings; repeat attempts stay open for personal practice.',
        placement: 'center',
      },
      {
        id: 'assessment-mistake-journal',
        targetSelector: '#main-content',
        title: 'Turn Mistakes into Daily Revision',
        description:
          'Log missed questions in your Error Notebook and track measured topic mastery alongside schedule completion.',
        placement: 'center',
      },
      {
        id: 'assessment-revision-loop',
        targetSelector: '[data-tour="ai-companion-trigger"]',
        title: '1-Click Revision Prompts',
        description:
          'Use the Study Buddy button to turn your weak topics into targeted practice questions or flashcards.',
        placement: 'bottom',
      },
    ],
  },
  {
    id: 'prompt_studio',
    title: '0-Credit Prompt Studio Tour',
    shortLabel: 'Prompt Studio',
    entryPath: '/app/prompt-studio',
    matchPaths: ['/app/prompt-studio', '/app/imports'],
    steps: [
      {
        id: 'prompt-zero-credit',
        targetSelector: '#main-content',
        title: 'Use Your Own AI Tools for Free (0 Credits)',
        description:
          'Generate structured prompts for ChatGPT, Claude, or Gemini using your syllabus topics—without spending any Study Buddy AI credits.',
        placement: 'center',
      },
      {
        id: 'prompt-honest-sources',
        targetSelector: '#main-content',
        title: 'Honest Citations & Clear Formatting',
        description:
          'Every prompt includes clear JSON formatting rules and reminds external AI tools never to invent fake textbook page numbers.',
        placement: 'center',
      },
      {
        id: 'prompt-import-preview',
        targetSelector: '[data-tour="sidebar-nav"]',
        title: 'Preview Before Saving in Import Centre',
        description:
          'Paste the JSON reply from your external AI into Import Centre to check every field and preview the draft before saving.',
        placement: 'right',
      },
      {
        id: 'prompt-companion-shortcut',
        targetSelector: '[data-tour="ai-companion-trigger"]',
        title: 'Available From Any Screen',
        description:
          'You can also generate free external prompts directly from the Study Buddy drawer in the top bar without leaving your current page.',
        placement: 'bottom',
      },
    ],
  },
];

export function getAllTours(): readonly TourDefinition[] {
  return TOUR_DEFINITIONS;
}

export function getTourById(id: TourId | string | null | undefined): TourDefinition | null {
  if (!id) {
    return null;
  }
  return TOUR_DEFINITIONS.find((tour) => tour.id === id) ?? null;
}

export function getTourForPathname(pathname: string): TourDefinition | null {
  const clean = (pathname.split('?')[0] ?? pathname).replace(/\/+$/, '') || '/';
  return (
    TOUR_DEFINITIONS.find((tour) => tour.matchPaths.includes(clean)) ?? null
  );
}
