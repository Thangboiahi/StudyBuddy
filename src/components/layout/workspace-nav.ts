import type { WorkspaceIconId } from './WorkspaceIcons';

export type WorkspaceNavGroupId =
  | 'learning'
  | 'assessments'
  | 'marketplace'
  | 'institution'
  | 'platform';

export interface WorkspaceNavGroupMeta {
  readonly id: WorkspaceNavGroupId;
  readonly label: string;
  readonly collapsible: boolean;
}

export const WORKSPACE_NAV_GROUP_ORDER: readonly WorkspaceNavGroupId[] = [
  'learning',
  'assessments',
  'marketplace',
  'institution',
  'platform',
];

export const WORKSPACE_NAV_GROUP_META: Readonly<
  Record<WorkspaceNavGroupId, WorkspaceNavGroupMeta>
> = {
  learning: {
    id: 'learning',
    label: 'My Learning',
    collapsible: false,
  },
  assessments: {
    id: 'assessments',
    label: 'Assessments & Mastery',
    collapsible: true,
  },
  marketplace: {
    id: 'marketplace',
    label: 'Marketplace & Creator',
    collapsible: true,
  },
  institution: {
    id: 'institution',
    label: 'Institution & Live',
    collapsible: true,
  },
  platform: {
    id: 'platform',
    label: 'Platform & Account',
    collapsible: true,
  },
};

export interface AppShellNavItem {
  readonly href: string;
  readonly label: string;
  readonly shortLabel?: string;
  readonly active?: boolean;
  readonly badge?: string;
  readonly exact?: boolean;
  readonly group?: WorkspaceNavGroupId;
  readonly iconId?: WorkspaceIconId;
  readonly description?: string;
  readonly keywords?: readonly string[];
}

export interface WorkspaceSessionNavContext {
  readonly roles?: readonly string[];
  readonly memberships?: ReadonlyArray<{
    readonly institutionId?: string;
    readonly membershipStatus?: string;
    readonly status?: string;
  }>;
  readonly workspaceMode?: 'default' | 'learner';
  readonly userDisplayName?: string;
}

const ROLE_PRIMARY_NAV_MAP: Readonly<Record<string, readonly string[]>> = {
  independent_learner: [
    '/app',
    '/app/planner',
    '/app/exams',
    '/app/progress',
    '/app/syllabus',
    '/app/discover',
  ],
  learner: [
    '/app',
    '/app/planner',
    '/app/exams',
    '/app/progress',
    '/app/syllabus',
    '/app/discover',
  ],
  student: [
    '/app',
    '/app/planner',
    '/app/exams',
    '/app/progress',
    '/app/syllabus',
    '/app/discover',
  ],
  teacher: [
    '/app',
    '/app/assignments',
    '/app/tests',
    '/app/question-bank',
    '/app/results',
    '/app/live',
  ],
  evaluator: [
    '/app',
    '/app/assignments',
    '/app/tests',
    '/app/question-bank',
    '/app/results',
    '/app/live',
  ],
  creator: [
    '/app',
    '/app/creator',
    '/app/creator/payouts',
    '/app/question-bank',
    '/app/discover',
  ],
  institution_admin: [
    '/app',
    '/app/institutions',
    '/app/assignments',
    '/app/live',
    '/app/results',
  ],
  institution_member: [
    '/app',
    '/app/institutions',
    '/app/assignments',
    '/app/live',
    '/app/results',
  ],
  developer: [
    '/app',
    '/app/developers',
    '/app/integrations',
    '/app/discover',
    '/app/help',
  ],
  platform_operator: [
    '/app',
    '/app/platform-ops',
    '/app/institutions',
    '/app/integrations',
    '/app/help',
  ],
  platform_admin: [
    '/app',
    '/app/platform-ops',
    '/app/institutions',
    '/app/integrations',
    '/app/help',
  ],
  guardian_observer: ['/app', '/app/results', '/app/account'],
  guardian: ['/app', '/app/results', '/app/account'],
};

const ROLE_PRIORITY_ORDER: readonly string[] = [
  'platform_operator',
  'platform_admin',
  'developer',
  'institution_admin',
  'teacher',
  'evaluator',
  'creator',
  'guardian_observer',
  'guardian',
  'student',
  'independent_learner',
  'learner',
];

const DEFAULT_LEARNER_PRIMARY_HREFS: readonly string[] = [
  '/app',
  '/app/planner',
  '/app/exams',
  '/app/progress',
  '/app/syllabus',
  '/app/discover',
];

/**
 * Role-first primary navigation hrefs (always <= 6 routes) tailored to the active role set.
 * Remaining authorized routes live one click away in the collapsible "More tools" menu.
 */
export function getRolePrimaryNavHrefs(
  roles?: readonly string[],
): readonly string[] {
  const normalized = (roles ?? [])
    .map((r) => r.trim().toLowerCase())
    .filter(Boolean);

  for (const candidate of ROLE_PRIORITY_ORDER) {
    if (normalized.includes(candidate)) {
      const matched =
        ROLE_PRIMARY_NAV_MAP[candidate] ?? DEFAULT_LEARNER_PRIMARY_HREFS;
      return matched.slice(0, 6);
    }
  }

  return DEFAULT_LEARNER_PRIMARY_HREFS.slice(0, 6);
}

export const ROLE_PRIMARY_SHORT_LABELS: Readonly<Record<string, string>> = {
  '/app': 'Today',
  '/app/planner': 'Study Plan',
  '/app/exams': 'Tests & Exams',
  '/app/tests': 'Tests',
  '/app/progress': 'Progress',
  '/app/syllabus': 'Syllabus & Books',
  '/app/discover': 'Discover',
  '/app/prompt-studio': 'Prompt Helper',
  '/app/imports': 'Import',
  '/app/help': 'Help',
  '/app/assignments': 'Assignments',
  '/app/question-bank': 'Question Bank',
  '/app/results': 'Results',
  '/app/live': 'Live Classes',
  '/app/creator': 'Creator Studio',
  '/app/creator/payouts': 'Payouts',
  '/app/institutions': 'Institutions',
  '/app/integrations': 'Integrations',
  '/app/developers': 'Developer Portal',
  '/app/platform-ops': 'Platform Ops',
  '/app/account': 'Account',
};

export function inferGroupForPath(href: string): WorkspaceNavGroupId {
  const clean = href.split('?')[0] ?? href;
  if (
    clean === '/app/question-bank' ||
    clean === '/app/tests' ||
    clean === '/app/exams' ||
    clean === '/app/results' ||
    clean === '/app/progress'
  ) {
    return 'assessments';
  }
  if (
    clean === '/app/discover' ||
    clean === '/app/creator' ||
    clean === '/app/checkout' ||
    clean === '/app/creator/payouts' ||
    clean === '/creator'
  ) {
    return 'marketplace';
  }
  if (
    clean === '/app/institutions' ||
    clean === '/app/assignments' ||
    clean === '/app/live' ||
    clean === '/institution'
  ) {
    return 'institution';
  }
  if (
    clean === '/app/developers' ||
    clean === '/app/integrations' ||
    clean === '/app/platform-ops' ||
    clean === '/app/account' ||
    clean === '/app/help' ||
    clean === '/admin' ||
    clean === '/theme'
  ) {
    return 'platform';
  }
  return 'learning';
}

function hasActiveInstitutionMembership(
  session?: WorkspaceSessionNavContext,
): boolean {
  if (!session?.memberships || session.memberships.length === 0) {
    return false;
  }
  return session.memberships.some((m) => {
    const st = (m.membershipStatus ?? m.status ?? 'active').toLowerCase();
    return st === 'active';
  });
}

export function buildRoleAwareWorkspaceNav(
  session?: WorkspaceSessionNavContext,
  activePath?: string,
): AppShellNavItem[] {
  if (session?.workspaceMode === 'learner') {
    return buildLearnerWorkspaceNav(session, activePath);
  }

  const roleSet = new Set((session?.roles ?? []).map((r) => r.toLowerCase()));
  const hasActiveMembership = hasActiveInstitutionMembership(session);
  const canAccessInstitution =
    hasActiveMembership &&
    (roleSet.has('institution_member') ||
      roleSet.has('institution_admin') ||
      roleSet.has('teacher') ||
      roleSet.has('evaluator') ||
      roleSet.has('student'));

  const items: AppShellNavItem[] = [
    {
      href: '/app',
      label: 'Personal Learner',
      shortLabel: 'LN',
      active: activePath === '/app',
      group: 'learning',
      iconId: 'home',
      description: 'Personal daily dashboard, goals, and study planner',
      keywords: ['today', 'dashboard', 'learner', 'home'],
    },
    {
      href: '/app/account',
      label: 'Account & Preferences',
      shortLabel: 'AC',
      active: activePath === '/app/account',
      group: 'platform',
      iconId: 'user',
      description: 'Profile, active roles, and guardian links',
      keywords: ['account', 'profile', 'roles', 'settings'],
    },
  ];

  if (canAccessInstitution) {
    items.push({
      href: '/institution',
      label: 'Institution Workspace',
      shortLabel: 'IN',
      active: activePath === '/institution',
      group: 'institution',
      iconId: 'building',
      description: 'School branch, cohort, and academic distribution space',
      keywords: ['school', 'institution', 'cohort', 'branch'],
    });
  }

  if (roleSet.has('creator')) {
    items.push({
      href: '/creator',
      label: 'Creator Studio',
      shortLabel: 'CR',
      active: activePath === '/creator',
      group: 'marketplace',
      iconId: 'layers',
      description: 'Creator publishing overview and catalog entitlements',
      keywords: ['creator', 'studio', 'publish'],
    });
  }

  if (roleSet.has('platform_admin') || roleSet.has('platform_operator')) {
    items.push({
      href: '/admin',
      label: 'Platform Admin',
      shortLabel: 'AD',
      active: activePath === '/admin',
      group: 'platform',
      iconId: 'admin',
      description: 'Platform administration and governance boundary',
      keywords: ['admin', 'governance', 'platform'],
    });
  }

  items.push({
    href: '/theme',
    label: 'Theme Studio',
    shortLabel: 'TH',
    active: activePath === '/theme',
    group: 'platform',
    iconId: 'palette',
    description: 'Customize 3 brand channels, light/dark mode, and contrast',
    keywords: ['theme', 'colors', 'dark', 'light', 'appearance'],
  });

  return items;
}

export function buildLearnerWorkspaceNav(
  session?: WorkspaceSessionNavContext,
  activePath?: string,
): AppShellNavItem[] {
  const roleSet = new Set((session?.roles ?? []).map((r) => r.toLowerCase()));
  const hasActiveMembership = hasActiveInstitutionMembership(session);
  const canAccessInstitution =
    hasActiveMembership &&
    (roleSet.has('institution_member') ||
      roleSet.has('institution_admin') ||
      roleSet.has('teacher') ||
      roleSet.has('evaluator') ||
      roleSet.has('student'));

  const baseItems: Array<Omit<AppShellNavItem, 'active'>> = [
    {
      href: '/app',
      label: 'Today',
      shortLabel: 'TD',
      exact: true,
      group: 'learning',
      iconId: 'home',
      description: 'Daily study queue, streaks, and quick actions',
      keywords: ['today', 'home', 'dashboard', 'queue', 'daily'],
    },
    {
      href: '/app/goals',
      label: 'Study Goals',
      shortLabel: 'GL',
      group: 'learning',
      iconId: 'target',
      description: 'Personal learning targets and milestone progress',
      keywords: ['goals', 'targets', 'milestones'],
    },
    {
      href: '/app/planner',
      label: 'Study Planner',
      shortLabel: 'PL',
      group: 'learning',
      iconId: 'calendar',
      description: 'Personal study plans, daily tasks, and revision schedule',
      keywords: ['planner', 'study plan', 'schedule', 'calendar', 'tasks'],
    },
    {
      href: '/app/syllabus',
      label: 'Syllabus',
      shortLabel: 'SY',
      group: 'learning',
      iconId: 'book',
      description: 'Structured curriculum trees, chapters, and books',
      keywords: ['syllabus', 'books', 'curriculum', 'chapters', 'topics'],
    },
    {
      href: '/app/resources',
      label: 'Resource Library',
      shortLabel: 'RL',
      group: 'learning',
      iconId: 'library',
      description: 'Study materials, PDFs, links, and mapped topic references',
      keywords: ['resources', 'library', 'materials', 'books', 'files'],
    },
    {
      href: '/app/prompt-studio',
      label: 'Prompt Studio',
      shortLabel: 'PS',
      badge: '0 Credits',
      group: 'learning',
      iconId: 'sparkles',
      description: 'Free prompt helper for external AI tools (0 credits)',
      keywords: [
        'prompt',
        'prompt studio',
        'prompt helper',
        'ai',
        'json',
        '0 credits',
        'chatgpt',
        'claude',
        'gemini',
      ],
    },
    {
      href: '/app/imports',
      label: 'Import Centre',
      shortLabel: 'IM',
      group: 'learning',
      iconId: 'upload',
      description: 'Validate and preview JSON study plans, questions, and flashcards',
      keywords: ['import', 'import centre', 'json', 'schema', 'upload', 'paste'],
    },
    {
      href: '/app/question-bank',
      label: 'Question Bank',
      shortLabel: 'QB',
      group: 'assessments',
      iconId: 'database',
      description: 'Create, organize, and review reusable practice questions',
      keywords: ['question bank', 'questions', 'mcq', 'authoring', 'items'],
    },
    {
      href: '/app/tests',
      label: 'Test Builder',
      shortLabel: 'TB',
      group: 'assessments',
      iconId: 'sliders',
      description: 'Assemble practice tests, sections, and marking schemes',
      keywords: ['tests', 'test builder', 'paper', 'marking', 'rubric'],
    },
    {
      href: '/app/exams',
      label: 'Exams & Practice',
      shortLabel: 'EX',
      group: 'assessments',
      iconId: 'timer',
      description: 'Timed exam lobby, practice runner, and attempt autosave',
      keywords: ['exams', 'practice', 'mock', 'timer', 'attempt'],
    },
    {
      href: '/app/results',
      label: 'Results & Rankings',
      shortLabel: 'RS',
      group: 'assessments',
      iconId: 'award',
      description: 'Scorecards, grading feedback, official rankings, and guardian views',
      keywords: ['results', 'rankings', 'grading', 'scores', 'evaluation', 'marks'],
    },
    {
      href: '/app/progress',
      label: 'Progress & Loop',
      shortLabel: 'PR',
      group: 'assessments',
      iconId: 'chart',
      description: 'Topic mastery, Error Notebook mistake journal, and revision ideas',
      keywords: [
        'progress',
        'analytics',
        'error',
        'error notebook',
        'mistakes',
        'mastery',
        'weak topics',
      ],
    },
    {
      href: '/app/discover',
      label: 'Discover Community',
      shortLabel: 'DC',
      group: 'marketplace',
      iconId: 'compass',
      description: 'Browse community syllabuses, study plans, and test series',
      keywords: ['discover', 'marketplace', 'community', 'catalog', 'courses', 'bundles'],
    },
    {
      href: '/app/creator',
      label: 'Creator Workspace',
      shortLabel: 'CW',
      group: 'marketplace',
      iconId: 'layers',
      description: 'Publish study packs, manage coupons, and respond to reviews',
      keywords: ['creator', 'publish', 'listings', 'storefront'],
    },
    {
      href: '/app/checkout',
      label: 'Checkout & Plans',
      shortLabel: 'CO',
      group: 'marketplace',
      iconId: 'bag',
      description: 'Bundle checkout, coupon redemption, and subscription plans',
      keywords: ['checkout', 'plans', 'billing', 'purchase', 'coupons'],
    },
    {
      href: '/app/creator/payouts',
      label: 'Creator Payouts',
      shortLabel: 'PY',
      group: 'marketplace',
      iconId: 'wallet',
      description: 'Creator earnings ledger, settlements, and refund tracking',
      keywords: ['payouts', 'earnings', 'revenue', 'ledger', 'settlement'],
    },
    {
      href: '/app/institutions',
      label: 'Institutions',
      shortLabel: 'IN',
      group: 'institution',
      iconId: 'building',
      description: 'Manage school branches, cohorts, memberships, and sharing preferences',
      keywords: ['institutions', 'school', 'cohort', 'branches', 'memberships'],
    },
    {
      href: '/app/assignments',
      label: 'Assignments',
      shortLabel: 'AS',
      group: 'institution',
      iconId: 'clipboard',
      description: 'Class assignments, student submissions, and teacher grading queues',
      keywords: ['assignments', 'homework', 'cohort', 'grading', 'submissions'],
    },
    {
      href: '/app/developers',
      label: 'Developer Portal',
      shortLabel: 'DV',
      group: 'platform',
      iconId: 'code',
      description: 'OpenAPI v1 reference, OAuth 2.0 apps, and signed webhooks',
      keywords: ['developers', 'api', 'openapi', 'oauth', 'webhook', 'webhooks', 'sdk'],
    },
    {
      href: '/app/integrations',
      label: 'Partner Integrations',
      shortLabel: 'IG',
      group: 'platform',
      iconId: 'link',
      description: 'Google Calendar sync, partner SSO links, and webhook deliveries',
      keywords: ['integrations', 'calendar', 'sso', 'webhook', 'partner', 'sync'],
    },
    {
      href: '/app/live',
      label: 'Live Learning',
      shortLabel: 'LV',
      group: 'institution',
      iconId: 'radio',
      description: 'Live classes, attendance check-in, polls, and moderated Q&A',
      keywords: ['live', 'live classes', 'classroom', 'polls', 'attendance', 'qna'],
    },
    {
      href: '/app/platform-ops',
      label: 'Platform Ops',
      shortLabel: 'PO',
      group: 'platform',
      iconId: 'shield',
      description: 'Service health, data residency, privacy requests, and release readiness',
      keywords: ['platform ops', 'slo', 'residency', 'privacy', 'release', 'incidents'],
    },
    {
      href: '/app/bookmarks',
      label: 'Bookmarks',
      shortLabel: 'BM',
      group: 'learning',
      iconId: 'bookmark',
      description: 'Personal saved topics, notes, and resource references',
      keywords: ['bookmarks', 'saved', 'favorites'],
    },
    {
      href: '/app/history',
      label: 'Practice History',
      shortLabel: 'HS',
      group: 'learning',
      iconId: 'history',
      description: 'Personal practice session log and time-on-task history',
      keywords: ['history', 'sessions', 'practice log'],
    },
    {
      href: '/app/notes',
      label: 'Study Notes',
      shortLabel: 'NT',
      group: 'learning',
      iconId: 'notes',
      description: 'Private personal study notes and reflections',
      keywords: ['notes', 'study notes', 'journal', 'private'],
    },
    {
      href: '/app/account',
      label: 'Account & Preferences',
      shortLabel: 'AC',
      group: 'platform',
      iconId: 'user',
      description: 'Profile, active roles, and parent or guardian access controls',
      keywords: ['account', 'preferences', 'profile', 'roles', 'guardian'],
    },
    {
      href: '/app/help',
      label: 'Help & Tutorials',
      shortLabel: 'HP',
      group: 'platform',
      iconId: 'help',
      description: 'Step-by-step guides, interactive tours, and copy-ready sample templates',
      keywords: ['help', 'tutorials', 'guides', 'templates', 'faq', 'tour'],
    },
  ];

  if (canAccessInstitution) {
    baseItems.push({
      href: '/institution',
      label: 'Institution Workspace',
      shortLabel: 'IN',
      group: 'institution',
      iconId: 'building',
      description: 'Dedicated institution portal overview',
      keywords: ['institution portal', 'school workspace'],
    });
  }

  if (roleSet.has('creator')) {
    baseItems.push({
      href: '/creator',
      label: 'Creator Studio',
      shortLabel: 'CR',
      group: 'marketplace',
      iconId: 'layers',
      description: 'Dedicated creator studio boundary overview',
      keywords: ['creator studio', 'creator portal'],
    });
  }

  if (roleSet.has('platform_admin') || roleSet.has('platform_operator')) {
    baseItems.push({
      href: '/admin',
      label: 'Platform Admin',
      shortLabel: 'AD',
      group: 'platform',
      iconId: 'admin',
      description: 'Dedicated platform administration overview',
      keywords: ['platform admin', 'admin portal'],
    });
  }

  baseItems.push({
    href: '/theme',
    label: 'Theme Studio',
    shortLabel: 'TH',
    group: 'platform',
    iconId: 'palette',
    description: 'Customize 3 brand channels, light/dark mode, and contrast',
    keywords: ['theme', 'colors', 'dark', 'light', 'appearance'],
  });

  return baseItems.map((item) => ({
    ...item,
    active: activePath ? item.href === activePath : false,
  }));
}

export function isNavItemActive(
  item: AppShellNavItem,
  pathname: string,
): boolean {
  if (typeof item.active === 'boolean') {
    return item.active;
  }
  if (item.exact || item.href === '/app') {
    return pathname === item.href;
  }
  if (
    item.href === '/app/creator' &&
    pathname.startsWith('/app/creator/payouts')
  ) {
    return false;
  }
  return pathname === item.href || pathname.startsWith(`${item.href}/`);
}

export function groupWorkspaceNavItems(
  items: readonly AppShellNavItem[],
): ReadonlyArray<{
  readonly meta: WorkspaceNavGroupMeta;
  readonly items: readonly AppShellNavItem[];
}> {
  const bucket = new Map<WorkspaceNavGroupId, AppShellNavItem[]>();
  for (const groupId of WORKSPACE_NAV_GROUP_ORDER) {
    bucket.set(groupId, []);
  }
  for (const item of items) {
    const groupId: WorkspaceNavGroupId =
      item.group ?? inferGroupForPath(item.href);
    const list = bucket.get(groupId);
    if (list) {
      list.push(item);
    } else {
      bucket.set(groupId, [item]);
    }
  }
  return WORKSPACE_NAV_GROUP_ORDER.map((groupId) => ({
    meta: WORKSPACE_NAV_GROUP_META[groupId],
    items: bucket.get(groupId) ?? [],
  })).filter((entry) => entry.items.length > 0);
}

/**
 * Returns the ordered array of navigation group IDs that should be expanded
 * by default for a given activePath and user role set.
 */
export function getDefaultExpandedGroups(
  activePath = '/app',
  roles?: readonly string[],
): WorkspaceNavGroupId[] {
  const expanded = new Set<WorkspaceNavGroupId>(['learning']);
  const roleSet = new Set((roles ?? []).map((r) => r.toLowerCase()));

  if (roleSet.has('teacher') || roleSet.has('evaluator')) {
    expanded.add('assessments');
    expanded.add('institution');
  }
  if (roleSet.has('institution_admin') || roleSet.has('institution_member')) {
    expanded.add('institution');
  }
  if (roleSet.has('creator')) {
    expanded.add('marketplace');
  }
  if (
    roleSet.has('platform_operator') ||
    roleSet.has('platform_admin') ||
    roleSet.has('developer')
  ) {
    expanded.add('platform');
  }

  if (activePath) {
    expanded.add(inferGroupForPath(activePath));
  }

  return Array.from(expanded);
}

export interface CommandPaletteEntry {
  readonly id: string;
  readonly kind: 'route' | 'action';
  readonly label: string;
  readonly href?: string;
  readonly actionId?:
    | 'toggle-theme'
    | 'open-wizard'
    | 'start-tour'
    | 'open-page-guide'
    | 'open-companion'
    | 'open-copilot';
  readonly group?: WorkspaceNavGroupId;
  readonly groupLabel: string;
  readonly iconId: WorkspaceIconId;
  readonly badge?: string;
  readonly description: string;
  readonly keywords: readonly string[];
}

export interface BuildCommandEntriesOptions {
  readonly canToggleTheme?: boolean;
  readonly isDark?: boolean;
  readonly canOpenWizard?: boolean;
  readonly canStartTour?: boolean;
  readonly canOpenPageGuide?: boolean;
  readonly canOpenCompanion?: boolean;
  readonly activeTourLabel?: string;
  readonly demoModeEnabled?: boolean;
}

export function buildCommandEntries(
  navItems: readonly AppShellNavItem[],
  options?: BuildCommandEntriesOptions,
): CommandPaletteEntry[] {
  const entries: CommandPaletteEntry[] = [];

  if (options?.canOpenCompanion) {
    entries.push({
      id: 'action-open-companion',
      kind: 'action',
      actionId: 'open-companion',
      label: 'Open Study Buddy AI Companion',
      badge: 'AI',
      groupLabel: 'Study Buddy Companion',
      iconId: 'companion',
      description: 'Open the context-aware AI Tutor or Free Prompt Helper drawer',
      keywords: ['companion', 'study buddy', 'ai tutor', 'ask', 'chat'],
    });
    entries.push({
      id: 'action-open-copilot',
      kind: 'action',
      actionId: 'open-copilot',
      label: 'Open Zero-Credit External-AI Copilot',
      badge: '0 Credits',
      groupLabel: 'Study Buddy Companion',
      iconId: 'sparkles',
      description: 'Generate free prompts for ChatGPT, Claude, or Gemini (0 credits)',
      keywords: [
        'copilot',
        'free prompt helper',
        '0 credits',
        'zero credit',
        'external ai',
      ],
    });
  }

  if (options?.canOpenPageGuide) {
    entries.push({
      id: 'action-open-page-guide',
      kind: 'action',
      actionId: 'open-page-guide',
      label: 'Open Contextual Page Guide',
      groupLabel: 'Guides & Help',
      iconId: 'book',
      description: 'View step-by-step instructions and tips for this screen',
      keywords: ['page guide', 'contextual guide', 'this screen', 'guide'],
    });
  }

  if (options?.canStartTour) {
    entries.push({
      id: 'action-start-tour',
      kind: 'action',
      actionId: 'start-tour',
      label: 'Start Guided Page Tour',
      badge: options.activeTourLabel,
      groupLabel: 'Guides & Help',
      iconId: 'play',
      description: 'Launch interactive spotlight walkthrough for this page',
      keywords: ['tour', 'walkthrough', 'spotlight', 'guided tour'],
    });
  }

  if (options?.canOpenWizard) {
    entries.push({
      id: 'action-open-wizard',
      kind: 'action',
      actionId: 'open-wizard',
      label: 'Run 60-Second Setup Wizard',
      groupLabel: 'Guides & Help',
      iconId: 'sparkles',
      description: 'Tailor your starting focus and view recommended starter paths',
      keywords: ['wizard', 'setup', 'onboarding', '60-second'],
    });
  }

  if (options?.canToggleTheme) {
    entries.push({
      id: 'action-toggle-theme',
      kind: 'action',
      actionId: 'toggle-theme',
      label: options.isDark ? 'Switch to Light Theme' : 'Switch to Dark Theme',
      groupLabel: 'Appearance',
      iconId: options.isDark ? 'sun' : 'moon',
      description: 'Toggle between Light and Dark mode',
      keywords: ['theme', 'dark', 'light', 'mode', 'appearance'],
    });
  }

  if (options?.demoModeEnabled) {
    entries.push({
      id: 'route-switch-demo-role',
      kind: 'route',
      href: '/auth/sign-in',
      label: 'Switch Demo Role (Sign In)',
      badge: 'Demo Mode',
      group: 'platform',
      groupLabel: 'Platform & Account',
      iconId: 'user',
      description: 'Switch between the 8 interactive demo personas or reset demo data',
      keywords: ['switch role', 'demo', 'persona', 'sign in', 'role'],
    });
  }

  for (const item of navItems) {
    const groupId = item.group ?? inferGroupForPath(item.href);
    const groupMeta = WORKSPACE_NAV_GROUP_META[groupId];
    entries.push({
      id: `route-${item.href.replace(/[^a-zA-Z0-9_-]/g, '-')}`,
      kind: 'route',
      href: item.href,
      label: item.label,
      group: groupId,
      groupLabel: groupMeta.label,
      iconId: item.iconId ?? 'home',
      badge: item.badge,
      description: item.description ?? `${item.label} workspace`,
      keywords: item.keywords ?? [item.label.toLowerCase()],
    });
  }

  return entries;
}

export function filterCommandEntries(
  entries: readonly CommandPaletteEntry[],
  rawQuery: string,
): CommandPaletteEntry[] {
  const q = rawQuery.trim().toLowerCase();
  if (!q) {
    return [...entries];
  }

  const scored: Array<{ entry: CommandPaletteEntry; score: number }> = [];
  for (const entry of entries) {
    const labelLower = entry.label.toLowerCase();
    const groupLower = entry.groupLabel.toLowerCase();
    const descLower = entry.description.toLowerCase();
    const keywordsLower = entry.keywords.map((k) => k.toLowerCase());

    let score = 0;
    if (labelLower === q || keywordsLower.includes(q)) {
      score = 100;
    } else if (labelLower.startsWith(q)) {
      score = 85;
    } else if (keywordsLower.some((k) => k.startsWith(q))) {
      score = 75;
    } else if (labelLower.includes(q)) {
      score = 60;
    } else if (keywordsLower.some((k) => k.includes(q))) {
      score = 50;
    } else if (groupLower.includes(q) || descLower.includes(q)) {
      score = 30;
    }

    if (score > 0) {
      scored.push({ entry, score });
    }
  }

  scored.sort((a, b) => b.score - a.score);
  return scored.map((s) => s.entry);
}
