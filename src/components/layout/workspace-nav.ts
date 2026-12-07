import type { WorkspaceIconId } from './WorkspaceIcons';

export type WorkspaceNavGroupId =
  | 'learning'
  | 'assessments'
  | 'marketplace'
  | 'institution'
  | 'platform';

export interface AppShellNavItem {
  readonly href: string;
  readonly label: string;
  readonly active?: boolean;
  readonly badge?: string;
  readonly shortLabel?: string;
  readonly group?: WorkspaceNavGroupId;
  readonly iconId?: WorkspaceIconId;
  readonly keywords?: readonly string[];
  readonly description?: string;
}

export interface RoleAwareNavMembership {
  readonly institutionId: string;
  readonly membershipStatus: string;
}

export type AppShellWorkspaceMode = 'default' | 'learner';

export interface RoleAwareNavSession {
  readonly roles: readonly string[];
  readonly memberships?: readonly RoleAwareNavMembership[];
  readonly workspaceMode?: AppShellWorkspaceMode;
  readonly userDisplayName?: string;
}

export interface WorkspaceNavGroupMeta {
  readonly id: WorkspaceNavGroupId;
  readonly label: string;
  readonly shortLabel: string;
}

export interface WorkspaceNavGroupSection {
  readonly meta: WorkspaceNavGroupMeta;
  readonly items: readonly AppShellNavItem[];
}

export interface CommandPaletteEntry {
  readonly id: string;
  readonly kind: 'route' | 'action';
  readonly label: string;
  readonly groupLabel: string;
  readonly description: string;
  readonly href?: string;
  readonly iconId: WorkspaceIconId;
  readonly badge?: string;
  readonly keywords: readonly string[];
  readonly actionId?:
    | 'toggle-theme'
    | 'open-wizard'
    | 'start-tour'
    | 'open-page-guide'
    | 'open-companion'
    | 'open-copilot';
}

export const WORKSPACE_NAV_GROUPS: readonly WorkspaceNavGroupMeta[] = [
  { id: 'learning', label: 'My Learning', shortLabel: 'Learning' },
  { id: 'assessments', label: 'Assessments & Mastery', shortLabel: 'Mastery' },
  { id: 'marketplace', label: 'Marketplace & Creator', shortLabel: 'Creator' },
  { id: 'institution', label: 'Institution & Live', shortLabel: 'Cohorts' },
  { id: 'platform', label: 'Platform & Account', shortLabel: 'Platform' },
] as const;

const INSTITUTION_NAV_ROLES = new Set([
  'teacher',
  'evaluator',
  'student',
  'institution_member',
  'institution_admin',
  'institution_staff',
]);

/**
 * Builds role-aware workspace navigation from server-verified session roles & memberships.
 * Server route/API guards remain the sole authorization security authority.
 */
export function buildRoleAwareWorkspaceNav(
  session: RoleAwareNavSession,
  activePath?: string,
): AppShellNavItem[] {
  const items: AppShellNavItem[] = [
    {
      href: '/app',
      label: 'Personal Learner',
      shortLabel: 'LN',
      group: 'learning',
      iconId: 'home',
      keywords: ['today', 'home', 'dashboard', 'learner', 'overview'],
      description: 'Personal goals, daily study focus, and deadlines',
      active: activePath === '/app',
    },
    {
      href: '/app/account',
      label: 'Account & Preferences',
      shortLabel: 'AC',
      group: 'platform',
      iconId: 'user',
      keywords: ['account', 'profile', 'security', 'privacy', 'guardian', 'theme'],
      description: 'Profile, privacy preferences, and role memberships',
      active: activePath === '/app/account',
    },
  ];

  const hasInstitutionRole = session.roles.some((role) =>
    INSTITUTION_NAV_ROLES.has(role),
  );
  const hasActiveMembership =
    session.memberships === undefined
      ? true
      : session.memberships.some(
          (membership) => membership.membershipStatus === 'active',
        );

  if (hasInstitutionRole && hasActiveMembership) {
    items.push({
      href: '/institution',
      label: 'Institution Workspace',
      shortLabel: 'IN',
      group: 'institution',
      iconId: 'building',
      keywords: ['institution', 'tenant', 'school', 'academy', 'cohort'],
      description: 'Tenant-scoped institution overview and rosters',
      active: activePath === '/institution',
    });
  }

  if (session.roles.includes('creator')) {
    items.push({
      href: '/creator',
      label: 'Creator Studio',
      shortLabel: 'CR',
      group: 'marketplace',
      iconId: 'layers',
      keywords: ['creator', 'studio', 'publish', 'bundles'],
      description: 'Creator studio authoring and bundle management',
      active: activePath === '/creator',
    });
  }

  if (session.roles.includes('platform_admin')) {
    items.push({
      href: '/admin',
      label: 'Platform Admin',
      shortLabel: 'AD',
      group: 'platform',
      iconId: 'admin',
      keywords: ['admin', 'platform', 'governance'],
      description: 'Platform administration and governance',
      active: activePath === '/admin',
    });
  }

  items.push({
    href: '/theme',
    label: 'Theme Studio',
    shortLabel: 'TH',
    group: 'platform',
    iconId: 'palette',
    keywords: ['theme', 'appearance', 'colors', 'dark', 'light', 'wcag'],
    description: 'Three-channel brand colour & contrast editor',
    active: activePath === '/theme',
  });

  return items;
}

/**
 * Builds learner workspace navigation including personal sub-views while preserving
 * exact route order and role-aware cross-workspace links.
 */
export function buildLearnerWorkspaceNav(
  session: RoleAwareNavSession,
  activePath?: string,
): AppShellNavItem[] {
  const baseItems = buildRoleAwareWorkspaceNav(session, activePath).filter(
    (item) => item.href !== '/app' && item.href !== '/app/account',
  );

  return [
    {
      href: '/app',
      label: 'Learner Overview',
      shortLabel: 'OV',
      group: 'learning',
      iconId: 'home',
      keywords: ['today', 'hub', 'overview', 'dashboard', 'focus', 'daily'],
      description: 'Today Hub, active goals, focus blocks, and upcoming deadlines',
      active: activePath === '/app',
    },
    {
      href: '/app/goals',
      label: 'Personal Goals',
      shortLabel: 'GL',
      group: 'learning',
      iconId: 'target',
      keywords: ['goals', 'targets', 'milestones', 'personal'],
      description: 'Track personal study targets and progress',
      active: activePath === '/app/goals',
    },
    {
      href: '/app/planner',
      label: 'Study Planner',
      shortLabel: 'PL',
      group: 'learning',
      iconId: 'calendar',
      keywords: [
        'planner',
        'schedule',
        'calendar',
        'reminders',
        'recurrence',
        'error notebook',
      ],
      description: 'Living study schedule, source diffs, and calendar sync',
      active: activePath === '/app/planner',
    },
    {
      href: '/app/syllabus',
      label: 'Syllabus',
      shortLabel: 'SY',
      group: 'learning',
      iconId: 'book',
      keywords: ['syllabus', 'syllabuses', 'topics', 'curriculum', 'tree'],
      description: 'Hierarchical syllabuses, verification provenance, and topics',
      active: activePath === '/app/syllabus',
    },
    {
      href: '/app/resources',
      label: 'Resource Library',
      shortLabel: 'RS',
      group: 'learning',
      iconId: 'library',
      keywords: ['resources', 'books', 'pdfs', 'links', 'notes', 'materials'],
      description: 'Reusable study materials mapped across topics',
      active: activePath === '/app/resources',
    },
    {
      href: '/app/prompt-studio',
      label: 'Prompt Studio',
      shortLabel: 'PS',
      badge: '0 Credits',
      group: 'learning',
      iconId: 'sparkles',
      keywords: [
        'prompt',
        'ai',
        'chatgpt',
        'gemini',
        'claude',
        'zero credit',
        'json',
      ],
      description: 'Zero-credit structured prompts for external AI tools',
      active: activePath === '/app/prompt-studio',
    },
    {
      href: '/app/imports',
      label: 'Import Centre',
      shortLabel: 'IM',
      group: 'learning',
      iconId: 'upload',
      keywords: ['import', 'json', 'schema', 'validate', 'draft', 'upload'],
      description: 'Validate and stage JSON drafts safely into your workspace',
      active: activePath === '/app/imports',
    },
    {
      href: '/app/question-bank',
      label: 'Question Bank',
      shortLabel: 'QB',
      group: 'assessments',
      iconId: 'database',
      keywords: ['question', 'bank', 'mcq', 'rubric', 'item', 'author'],
      description: 'Reusable question banks and versioned item snapshots',
      active: activePath === '/app/question-bank',
    },
    {
      href: '/app/tests',
      label: 'Test Builder',
      shortLabel: 'TB',
      group: 'assessments',
      iconId: 'sliders',
      keywords: ['test', 'builder', 'publish', 'snapshot', 'sections', 'exam'],
      description: 'Configure sections, timing rules, and immutable test snapshots',
      active: activePath === '/app/tests',
    },
    {
      href: '/app/exams',
      label: 'Exams & Practice',
      shortLabel: 'EX',
      group: 'assessments',
      iconId: 'timer',
      keywords: ['exam', 'practice', 'mock', 'timed', 'attempt', 'lobby'],
      description: 'Timed exam delivery, practice drills, and revision mode',
      active: activePath === '/app/exams',
    },
    {
      href: '/app/results',
      label: 'Results & Rankings',
      shortLabel: 'RR',
      group: 'assessments',
      iconId: 'award',
      keywords: [
        'results',
        'rankings',
        'scorecard',
        'grading',
        'evaluation',
        'marks',
      ],
      description: 'Scorecards, human-first evaluation, and official standings',
      active: activePath === '/app/results',
    },
    {
      href: '/app/progress',
      label: 'Progress & Loop',
      shortLabel: 'PR',
      group: 'assessments',
      iconId: 'chart',
      keywords: [
        'progress',
        'mastery',
        'error',
        'weak',
        'notebook',
        'coverage',
        'revision',
      ],
      description: 'Coverage vs mastery, Error Notebook, and weak-topic revision',
      active: activePath === '/app/progress',
    },
    {
      href: '/app/discover',
      label: 'Discover Community',
      shortLabel: 'DS',
      group: 'marketplace',
      iconId: 'compass',
      keywords: ['discover', 'marketplace', 'community', 'bundles', 'browse'],
      description: 'Browse verified syllabuses, mock series, and study packs',
      active: activePath === '/app/discover',
    },
    {
      href: '/app/creator',
      label: 'Creator Workspace',
      shortLabel: 'CW',
      group: 'marketplace',
      iconId: 'layers',
      keywords: ['creator', 'publish', 'listings', 'storefront'],
      description: 'Manage creator listings, visibility, and analytics',
      active: activePath === '/app/creator',
    },
    {
      href: '/app/checkout',
      label: 'Checkout & Plans',
      shortLabel: 'CO',
      group: 'marketplace',
      iconId: 'bag',
      keywords: ['checkout', 'plans', 'orders', 'subscriptions', 'purchase'],
      description: 'Manage bundle unlocks, orders, and subscriptions',
      active: activePath === '/app/checkout',
    },
    {
      href: '/app/creator/payouts',
      label: 'Creator Payouts',
      shortLabel: 'PY',
      group: 'marketplace',
      iconId: 'wallet',
      keywords: ['payouts', 'ledger', 'revenue', 'coupons', 'bundles'],
      description: 'Creator revenue ledger, coupons, and settlement history',
      active: activePath === '/app/creator/payouts',
    },
    {
      href: '/app/institutions',
      label: 'Institutions',
      shortLabel: 'IN',
      group: 'institution',
      iconId: 'building',
      keywords: ['institutions', 'cohorts', 'academy', 'school', 'consent'],
      description: 'Institution memberships, cohorts, and share consents',
      active: activePath === '/app/institutions',
    },
    {
      href: '/app/assignments',
      label: 'Assignments',
      shortLabel: 'AS',
      group: 'institution',
      iconId: 'clipboard',
      keywords: [
        'assignments',
        'homework',
        'notices',
        'grading',
        'faculty',
        'cohort',
      ],
      description: 'Selective cohort assignments, submissions, and grading',
      active: activePath === '/app/assignments',
    },
    {
      href: '/app/developers',
      label: 'Developer Portal',
      shortLabel: 'DV',
      group: 'platform',
      iconId: 'code',
      keywords: ['developer', 'api', 'oauth', 'webhook', 'sdk', 'keys'],
      description: 'API credentials, OAuth2 apps, and signed webhooks',
      active: activePath === '/app/developers',
    },
    {
      href: '/app/integrations',
      label: 'Partner Integrations',
      shortLabel: 'IG',
      group: 'platform',
      iconId: 'link',
      keywords: ['integrations', 'sso', 'dd-oodle', 'partner', 'webhook'],
      description: 'DD-oodle & coaching ecosystem SSO and dispatch links',
      active: activePath === '/app/integrations',
    },
    {
      href: '/app/live',
      label: 'Live Learning',
      shortLabel: 'LV',
      group: 'institution',
      iconId: 'radio',
      keywords: ['live', 'classes', 'sessions', 'attendance', 'recordings'],
      description: 'Live cohort sessions, attendance, and gated recordings',
      active: activePath === '/app/live',
    },
    {
      href: '/app/platform-ops',
      label: 'Platform Ops',
      shortLabel: 'PO',
      group: 'platform',
      iconId: 'shield',
      keywords: [
        'platform',
        'ops',
        'sre',
        'residency',
        'privacy',
        'slo',
        'release',
      ],
      description: 'SLOs, feature flags, residency, privacy jobs, and readiness',
      active: activePath === '/app/platform-ops',
    },
    {
      href: '/app/bookmarks',
      label: 'Bookmarks',
      shortLabel: 'BM',
      group: 'learning',
      iconId: 'bookmark',
      keywords: ['bookmarks', 'saved', 'favorites'],
      description: 'Saved personal study references and topics',
      active: activePath === '/app/bookmarks',
    },
    {
      href: '/app/history',
      label: 'Practice History',
      shortLabel: 'HI',
      group: 'learning',
      iconId: 'history',
      keywords: ['history', 'sessions', 'practice', 'log'],
      description: 'Personal study and practice session log',
      active: activePath === '/app/history',
    },
    {
      href: '/app/notes',
      label: 'Study Notes',
      shortLabel: 'NT',
      group: 'learning',
      iconId: 'notes',
      keywords: ['notes', 'private', 'reflections', 'personal'],
      description: 'Private personal study notes isolated from institutions',
      active: activePath === '/app/notes',
    },
    {
      href: '/app/account',
      label: 'Account & Preferences',
      shortLabel: 'AC',
      group: 'platform',
      iconId: 'user',
      keywords: ['account', 'profile', 'security', 'preferences', 'guardian'],
      description: 'Account identity, theme sync, and role summary',
      active: activePath === '/app/account',
    },
    {
      href: '/app/help',
      label: 'Help & Tutorials',
      shortLabel: 'HL',
      group: 'platform',
      iconId: 'help',
      keywords: [
        'help',
        'tutorials',
        'guides',
        'docs',
        'templates',
        'shortcuts',
        'faq',
        'onboarding',
        'markdown',
        'json',
      ],
      description: 'Searchable guides, printable Markdown docs, and sample templates',
      active: activePath === '/app/help',
    },
    ...baseItems,
  ];
}

export function inferGroupForPath(path: string | undefined): WorkspaceNavGroupId {
  if (!path) {
    return 'learning';
  }
  if (
    path.startsWith('/app/progress') ||
    path.startsWith('/app/exams') ||
    path.startsWith('/app/results') ||
    path.startsWith('/app/question-bank') ||
    path.startsWith('/app/tests')
  ) {
    return 'assessments';
  }
  if (
    path.startsWith('/app/discover') ||
    path.startsWith('/app/checkout') ||
    path.startsWith('/app/creator') ||
    path.startsWith('/creator')
  ) {
    return 'marketplace';
  }
  if (
    path.startsWith('/app/institutions') ||
    path.startsWith('/app/assignments') ||
    path.startsWith('/app/live') ||
    path.startsWith('/institution')
  ) {
    return 'institution';
  }
  if (
    path.startsWith('/app/developers') ||
    path.startsWith('/app/integrations') ||
    path.startsWith('/app/platform-ops') ||
    path.startsWith('/app/account') ||
    path.startsWith('/app/help') ||
    path.startsWith('/admin') ||
    path.startsWith('/theme')
  ) {
    return 'platform';
  }
  return 'learning';
}

/**
 * Pure UX helper determining which navigation groups start expanded based on
 * active route and user roles. Collapsed state is purely UX — never security.
 */
export function getDefaultExpandedGroups(
  activePath: string,
  roles?: readonly string[],
): WorkspaceNavGroupId[] {
  const expanded = new Set<WorkspaceNavGroupId>();
  expanded.add(inferGroupForPath(activePath));

  const roleSet = new Set(roles ?? []);
  if (
    roleSet.size === 0 ||
    roleSet.has('independent_learner') ||
    roleSet.has('student') ||
    roleSet.has('guardian_observer') ||
    roleSet.has('guardian')
  ) {
    expanded.add('learning');
  }

  if (
    roleSet.has('teacher') ||
    roleSet.has('evaluator') ||
    roleSet.has('institution_admin') ||
    roleSet.has('institution_staff') ||
    roleSet.has('institution_member')
  ) {
    expanded.add('assessments');
    expanded.add('institution');
  }

  if (roleSet.has('creator')) {
    expanded.add('marketplace');
  }

  if (
    roleSet.has('developer') ||
    roleSet.has('platform_operator') ||
    roleSet.has('platform_admin')
  ) {
    expanded.add('platform');
  }

  return Array.from(expanded);
}

const LEARNING_GROUP_ORDER = new Map<string, number>([
  ['/app', 0],
  ['/app/planner', 1],
  ['/app/goals', 2],
  ['/app/syllabus', 3],
  ['/app/resources', 4],
  ['/app/prompt-studio', 5],
  ['/app/imports', 6],
  ['/app/notes', 7],
  ['/app/bookmarks', 8],
  ['/app/history', 9],
]);

export function groupWorkspaceNavItems(
  items: readonly AppShellNavItem[],
): WorkspaceNavGroupSection[] {
  const hasExplicitGroups = items.some((item) => item.group !== undefined);
  if (!hasExplicitGroups) {
    return items.length > 0
      ? [
          {
            meta: {
              id: 'learning',
              label: 'Workspaces',
              shortLabel: 'Workspaces',
            },
            items,
          },
        ]
      : [];
  }

  // Keep /theme in the discreet sidebar footer when the shell displays full grouped nav
  const groupedCandidates =
    items.length > 6 ? items.filter((item) => item.href !== '/theme') : items;

  const sections: WorkspaceNavGroupSection[] = [];
  for (const meta of WORKSPACE_NAV_GROUPS) {
    const groupItems = groupedCandidates.filter(
      (item) => (item.group ?? inferGroupForPath(item.href)) === meta.id,
    );
    if (groupItems.length === 0) {
      continue;
    }

    const ordered =
      meta.id === 'learning'
        ? [...groupItems].sort((a, b) => {
            const rankA = LEARNING_GROUP_ORDER.get(a.href) ?? 99;
            const rankB = LEARNING_GROUP_ORDER.get(b.href) ?? 99;
            return rankA - rankB;
          })
        : groupItems;

    sections.push({ meta, items: ordered });
  }

  return sections;
}

const GROUP_LABEL_BY_ID = new Map<WorkspaceNavGroupId, string>(
  WORKSPACE_NAV_GROUPS.map((g) => [g.id, g.label]),
);

export function buildCommandEntries(
  navItems: readonly AppShellNavItem[],
  options: {
    readonly canToggleTheme: boolean;
    readonly isDark?: boolean;
    readonly canOpenWizard?: boolean;
    readonly canStartTour?: boolean;
    readonly canOpenPageGuide?: boolean;
    readonly canOpenCompanion?: boolean;
    readonly activeTourLabel?: string;
    readonly demoModeEnabled?: boolean;
  },
): CommandPaletteEntry[] {
  const seenHrefs = new Set<string>();
  const entries: CommandPaletteEntry[] = [];

  for (const item of navItems) {
    if (seenHrefs.has(item.href)) {
      continue;
    }
    seenHrefs.add(item.href);

    const groupId = item.group ?? inferGroupForPath(item.href);
    entries.push({
      id: `route:${item.href}`,
      kind: 'route',
      label: item.label,
      groupLabel: GROUP_LABEL_BY_ID.get(groupId) ?? 'Workspaces',
      description: item.description ?? item.href,
      href: item.href,
      iconId: item.iconId ?? 'compass',
      badge: item.badge,
      keywords: item.keywords ?? [item.label.toLowerCase(), item.href],
    });
  }

  if (options.canOpenCompanion) {
    entries.push(
      {
        id: 'action:open-companion',
        kind: 'action',
        actionId: 'open-companion',
        label: 'Open Study Buddy AI Companion',
        groupLabel: 'AI Companion',
        description: 'Open context-grounded Study Tutor & External-AI Copilot',
        iconId: 'companion',
        keywords: [
          'ai',
          'companion',
          'chat',
          'tutor',
          'assistant',
          'doubt',
          'study buddy',
        ],
      },
      {
        id: 'action:open-copilot',
        kind: 'action',
        actionId: 'open-copilot',
        label: 'Open Zero-Credit External-AI Copilot',
        groupLabel: 'AI Companion',
        badge: '0 Credits',
        description:
          'Generate grounded JSON prompts for ChatGPT, Gemini, or Claude at 0 credits',
        iconId: 'sparkles',
        keywords: [
          'copilot',
          'zero credit',
          'external ai',
          'prompt',
          'chatgpt',
          'gemini',
          'claude',
        ],
      },
    );
  }

  if (options.canToggleTheme) {
    entries.push({
      id: 'action:toggle-theme',
      kind: 'action',
      actionId: 'toggle-theme',
      label: options.isDark ? 'Switch to Light Theme' : 'Switch to Dark Theme',
      groupLabel: 'Quick Actions',
      description: 'Toggle workspace light or dark appearance',
      iconId: options.isDark ? 'sun' : 'moon',
      keywords: ['theme', 'dark', 'light', 'mode', 'appearance', 'toggle'],
    });
  }

  if (options.canOpenWizard) {
    entries.push({
      id: 'action:open-wizard',
      kind: 'action',
      actionId: 'open-wizard',
      label: 'Run 60-Second Setup Wizard',
      groupLabel: 'Guided Onboarding',
      description: 'Pick your primary goal, starter tracks, and role walkthrough',
      iconId: 'sparkles',
      keywords: ['onboarding', 'wizard', 'setup', 'start', 'tutorial', 'welcome'],
    });
  }

  if (options.canStartTour) {
    entries.push({
      id: 'action:start-tour',
      kind: 'action',
      actionId: 'start-tour',
      label: 'Start Guided Page Tour',
      groupLabel: 'Guided Onboarding',
      description: options.activeTourLabel
        ? `Launch interactive spotlight walkthrough (${options.activeTourLabel})`
        : 'Launch interactive spotlight walkthrough on this workspace',
      iconId: 'help',
      keywords: ['tour', 'walkthrough', 'guide', 'help', 'spotlight'],
    });
  }

  if (options.canOpenPageGuide) {
    entries.push({
      id: 'action:open-page-guide',
      kind: 'action',
      actionId: 'open-page-guide',
      label: 'Open Contextual Page Guide',
      groupLabel: 'Guided Onboarding',
      description: 'View how this screen works, key privacy rules, and shortcuts',
      iconId: 'book',
      keywords: ['guide', 'help', 'how', 'page', 'context', 'rules', 'shortcuts'],
    });
  }

  if (!seenHrefs.has('/app/help')) {
    entries.push({
      id: 'route:/app/help',
      kind: 'route',
      label: 'Help & Tutorials',
      groupLabel: 'Quick Actions',
      description: 'Searchable guides, printable Markdown docs, and sample templates',
      href: '/app/help',
      iconId: 'help',
      keywords: ['help', 'tutorials', 'guides', 'templates', 'shortcuts'],
    });
  }

  if (!seenHrefs.has('/theme')) {
    entries.push({
      id: 'route:/theme',
      kind: 'route',
      label: 'Open Theme Studio',
      groupLabel: 'Quick Actions',
      description: 'Customise three primary brand colour channels',
      href: '/theme',
      iconId: 'palette',
      keywords: ['theme', 'studio', 'colors', 'palette', 'appearance'],
    });
  }

  if (!seenHrefs.has('/app')) {
    entries.push({
      id: 'route:/app',
      kind: 'route',
      label: 'Go to Today Hub',
      groupLabel: 'Quick Actions',
      description: 'Personal learner dashboard and daily study focus',
      href: '/app',
      iconId: 'home',
      keywords: ['today', 'hub', 'home', 'learner'],
    });
  }

  if (!seenHrefs.has('/app/account')) {
    entries.push({
      id: 'route:/app/account',
      kind: 'route',
      label: 'Open Account & Security',
      groupLabel: 'Quick Actions',
      description: 'Profile, privacy preferences, and role summary',
      href: '/app/account',
      iconId: 'user',
      keywords: ['account', 'security', 'profile', 'privacy'],
    });
  }

  if (options.demoModeEnabled && !seenHrefs.has('/auth/sign-in')) {
    entries.push({
      id: 'route:/auth/sign-in',
      kind: 'route',
      label: 'Switch Demo Role (Sign In)',
      groupLabel: 'Quick Actions',
      description: 'Pick any of the 8 interactive demo personas or reset demo data',
      href: '/auth/sign-in',
      iconId: 'user',
      keywords: ['demo', 'role', 'persona', 'switch', 'sign in'],
    });
  }

  return entries;
}

export function filterCommandEntries(
  entries: readonly CommandPaletteEntry[],
  rawQuery: string,
): CommandPaletteEntry[] {
  const query = rawQuery.trim().toLowerCase();
  if (!query) {
    return [...entries];
  }

  const tokens = query.split(/\s+/).filter(Boolean);
  const matched = entries.filter((entry) => {
    const haystack = [
      entry.label,
      entry.groupLabel,
      entry.description,
      entry.href ?? '',
      ...entry.keywords,
    ]
      .join(' ')
      .toLowerCase();

    return tokens.every((token) => haystack.includes(token));
  });

  // Prioritize entries whose label contains the full search phrase cleanly
  return matched.sort((a, b) => {
    const aExact = a.label.toLowerCase().includes(query) ? 0 : 1;
    const bExact = b.label.toLowerCase().includes(query) ? 0 : 1;
    return aExact - bExact;
  });
}
