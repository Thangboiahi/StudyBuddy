import type {
  OnboardingGoalId,
  OnboardingGoalOption,
  OnboardingStarterTrack,
  OnboardingStorageState,
  TourId,
} from './types';
import { getAllTours, getTourById, getTourForPathname } from './tour-definitions';

export { getAllTours, getTourById, getTourForPathname };

const STORAGE_KEY_PREFIX = 'sb_onboarding_v1:';

export const DEFAULT_ONBOARDING_STATE: OnboardingStorageState = {
  completedWizard: false,
  dismissedBanner: false,
  completedTours: {},
};

export const ONBOARDING_GOAL_OPTIONS: readonly OnboardingGoalOption[] = [
  {
    id: 'competitive_exam',
    title: 'Competitive Exam Prep',
    description:
      'Build adaptive study plans, log mistakes in your Error Notebook, generate 0-credit external AI prompts, and track topic mastery.',
    audienceHint: 'UPSC, JEE, NEET, GATE, GRE & independent learners',
    iconId: 'target',
  },
  {
    id: 'school_mastery',
    title: 'School & University Mastery',
    description:
      'Organize syllabus topics, stay on top of institutional assignments, take timed mocks, and keep private study notes separated.',
    audienceHint: 'Students & guardian-supported learners',
    iconId: 'book',
  },
  {
    id: 'teaching_cohorts',
    title: 'Teaching & Cohort Delivery',
    description:
      'Distribute selective assignments, author immutable tests, grade descriptive answers fairly, and coordinate live cohort sessions.',
    audienceHint: 'Teachers, evaluators & institution admins',
    iconId: 'building',
  },
  {
    id: 'creator_publishing',
    title: 'Creator Publishing & Monetization',
    description:
      'Author structured question banks, bundle verified syllabuses or test series, manage marketplace visibility, and track payouts.',
    audienceHint: 'Edu-creators & curriculum publishers',
    iconId: 'layers',
  },
  {
    id: 'platform_integration',
    title: 'API Integration & Operations',
    description:
      'Provision OAuth2 PKCE apps and signed webhooks, configure DD-oodle partner SSO, and monitor platform SLOs & release gates.',
    audienceHint: 'Developers & platform operators',
    iconId: 'code',
  },
] as const;

const VALID_GOAL_IDS = new Set<OnboardingGoalId>(
  ONBOARDING_GOAL_OPTIONS.map((option) => option.id),
);

const VALID_TOUR_IDS = new Set<TourId>([
  'today_hub',
  'study_planner',
  'assessment_mastery',
  'prompt_studio',
]);

const STARTER_TRACKS_BY_GOAL: Record<
  OnboardingGoalId,
  readonly OnboardingStarterTrack[]
> = {
  competitive_exam: [
    {
      id: 'ce-planner',
      title: 'Open Active Study Plan',
      description:
        'Review daily focus blocks, pending source updates, and Error Notebook proposals without overwriting your schedule.',
      href: '/app/planner',
      routeLabel: 'Study Planner',
      iconId: 'calendar',
    },
    {
      id: 'ce-prompt',
      title: 'Generate a 0-Credit Plan Prompt',
      description:
        'Create schema-aligned prompts for your external AI assistant, then stage validated JSON drafts safely.',
      href: '/app/prompt-studio',
      routeLabel: 'Prompt Studio',
      iconId: 'sparkles',
      badge: '0 Credits',
    },
    {
      id: 'ce-progress',
      title: 'Inspect Weak Topics & Mastery',
      description:
        'Compare self-reported schedule coverage with measured test mastery and filter topics below 70%.',
      href: '/app/progress',
      routeLabel: 'Progress & Loop',
      iconId: 'chart',
    },
  ],
  school_mastery: [
    {
      id: 'sm-syllabus',
      title: 'Browse Structured Syllabuses',
      description:
        'Explore verified curriculum trees, provenance notes, and mapped topic resources.',
      href: '/app/syllabus',
      routeLabel: 'Syllabus Explorer',
      iconId: 'book',
    },
    {
      id: 'sm-exams',
      title: 'Enter Timed Practice & Mocks',
      description:
        'Try practice drills with immediate explanations or enter a timed exam lobby with server clocks.',
      href: '/app/exams',
      routeLabel: 'Exams & Practice',
      iconId: 'timer',
    },
    {
      id: 'sm-notes',
      title: 'Capture Private Study Notes',
      description:
        'Keep personal reflections strictly isolated from schools, cohorts, and guardian summary views.',
      href: '/app/notes',
      routeLabel: 'Study Notes',
      iconId: 'notes',
      badge: 'Private',
    },
  ],
  teaching_cohorts: [
    {
      id: 'tc-assignments',
      title: 'Review Pending Assignments',
      description:
        'Manage selective cohort assignments, candidate submissions, and non-destructive evaluation queues.',
      href: '/app/assignments',
      routeLabel: 'Assignments',
      iconId: 'clipboard',
    },
    {
      id: 'tc-tests',
      title: 'Build an Immutable Test Snapshot',
      description:
        'Configure sections, timing modes, and release policies before publishing candidate-safe snapshots.',
      href: '/app/tests',
      routeLabel: 'Test Builder',
      iconId: 'sliders',
    },
    {
      id: 'tc-institutions',
      title: 'Manage Cohorts & Consents',
      description:
        'Inspect institution memberships, selective distributions, and explicit learner data-share consents.',
      href: '/app/institutions',
      routeLabel: 'Institutions',
      iconId: 'building',
    },
  ],
  creator_publishing: [
    {
      id: 'cp-creator',
      title: 'Open Creator Workspace',
      description:
        'Publish study packs, configure marketplace visibility, and inspect zero-PII storefront analytics.',
      href: '/app/creator',
      routeLabel: 'Creator Workspace',
      iconId: 'layers',
    },
    {
      id: 'cp-qbank',
      title: 'Author Question Bank Items',
      description:
        'Build versioned 15-type questions and stage imported drafts safely before publishing to tests.',
      href: '/app/question-bank',
      routeLabel: 'Question Bank',
      iconId: 'database',
    },
    {
      id: 'cp-discover',
      title: 'Preview Marketplace Storefront',
      description:
        'Inspect how learners discover free, invite-only, and paid bundles across the community catalog.',
      href: '/app/discover',
      routeLabel: 'Discover Community',
      iconId: 'compass',
    },
  ],
  platform_integration: [
    {
      id: 'pi-developers',
      title: 'Provision API Apps & Webhooks',
      description:
        'Create OAuth2 PKCE credentials, inspect OpenAPI v1 scopes, and test HMAC-SHA256 webhooks.',
      href: '/app/developers',
      routeLabel: 'Developer Portal',
      iconId: 'code',
    },
    {
      id: 'pi-integrations',
      title: 'Configure Partner SSO & Links',
      description:
        'Inspect DD-oodle partner links, signed SSO handshakes, and consent-scoped reporting.',
      href: '/app/integrations',
      routeLabel: 'Integrations',
      iconId: 'link',
    },
    {
      id: 'pi-ops',
      title: 'Check SLOs & Release Readiness',
      description:
        'Review service burn rates, kill switches, residency policies, and fail-closed readiness gates.',
      href: '/app/platform-ops',
      routeLabel: 'Platform Ops',
      iconId: 'shield',
    },
  ],
};

export function normalizeOnboardingUserKey(userKey?: string | null): string {
  const cleaned = (userKey ?? '')
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9_-]+/g, '-')
    .replace(/^-+|-+$/g, '');
  return cleaned || 'anonymous';
}

export function buildOnboardingStorageKey(userKey?: string | null): string {
  return `${STORAGE_KEY_PREFIX}${normalizeOnboardingUserKey(userKey)}`;
}

export function getRecommendedGoalForRoles(
  roles: readonly string[],
): OnboardingGoalId {
  const roleSet = new Set(roles);

  if (
    roleSet.has('platform_operator') ||
    roleSet.has('platform_admin') ||
    roleSet.has('developer')
  ) {
    return 'platform_integration';
  }

  if (roleSet.has('creator')) {
    return 'creator_publishing';
  }

  if (
    roleSet.has('teacher') ||
    roleSet.has('evaluator') ||
    roleSet.has('institution_admin') ||
    roleSet.has('institution_staff')
  ) {
    return 'teaching_cohorts';
  }

  if (
    roleSet.has('student') ||
    roleSet.has('guardian_observer') ||
    roleSet.has('guardian') ||
    roleSet.has('parent')
  ) {
    return 'school_mastery';
  }

  return 'competitive_exam';
}

export function getStarterTracksForGoal(
  goal: OnboardingGoalId,
): readonly OnboardingStarterTrack[] {
  return STARTER_TRACKS_BY_GOAL[goal] ?? STARTER_TRACKS_BY_GOAL.competitive_exam;
}

export function parseOnboardingStorageState(
  rawValue: string | null,
): OnboardingStorageState {
  if (!rawValue) {
    return { ...DEFAULT_ONBOARDING_STATE, completedTours: {} };
  }

  try {
    const parsed = JSON.parse(rawValue) as Record<string, unknown>;
    const completedTours: Partial<Record<TourId, boolean>> = {};
    if (
      parsed.completedTours &&
      typeof parsed.completedTours === 'object' &&
      !Array.isArray(parsed.completedTours)
    ) {
      for (const [key, val] of Object.entries(
        parsed.completedTours as Record<string, unknown>,
      )) {
        if (VALID_TOUR_IDS.has(key as TourId) && val === true) {
          completedTours[key as TourId] = true;
        }
      }
    }

    const selectedGoal =
      typeof parsed.selectedGoal === 'string' &&
      VALID_GOAL_IDS.has(parsed.selectedGoal as OnboardingGoalId)
        ? (parsed.selectedGoal as OnboardingGoalId)
        : undefined;

    return {
      completedWizard: parsed.completedWizard === true,
      dismissedBanner: parsed.dismissedBanner === true,
      ...(selectedGoal ? { selectedGoal } : {}),
      completedTours,
    };
  } catch {
    return { ...DEFAULT_ONBOARDING_STATE, completedTours: {} };
  }
}

const ONBOARDING_STORAGE_EVENT = 'studybuddy:onboarding-updated';
const cachedSnapshotByStorageKey = new Map<
  string,
  { readonly raw: string | null; readonly parsed: OnboardingStorageState }
>();

function subscribeOnboardingStorage(listener: () => void): () => void {
  if (typeof window === 'undefined') {
    return () => {};
  }
  const onStorage = (event: StorageEvent) => {
    if (!event.key || event.key.startsWith(STORAGE_KEY_PREFIX)) {
      listener();
    }
  };
  window.addEventListener('storage', onStorage);
  window.addEventListener(ONBOARDING_STORAGE_EVENT, listener);
  return () => {
    window.removeEventListener('storage', onStorage);
    window.removeEventListener(ONBOARDING_STORAGE_EVENT, listener);
  };
}

export function subscribeOnboardingKey(listener: () => void): () => void {
  return subscribeOnboardingStorage(listener);
}

export function getOnboardingSnapshot(userKey?: string | null): OnboardingStorageState {
  if (typeof window === 'undefined') {
    return DEFAULT_ONBOARDING_STATE;
  }
  const storageKey = buildOnboardingStorageKey(userKey);
  try {
    const raw = window.localStorage.getItem(storageKey);
    const cached = cachedSnapshotByStorageKey.get(storageKey);
    if (cached && cached.raw === raw) {
      return cached.parsed;
    }
    const parsed = parseOnboardingStorageState(raw);
    cachedSnapshotByStorageKey.set(storageKey, { raw, parsed });
    return parsed;
  } catch {
    return DEFAULT_ONBOARDING_STATE;
  }
}

export function getServerOnboardingSnapshot(): OnboardingStorageState {
  return DEFAULT_ONBOARDING_STATE;
}

export function loadOnboardingState(
  userKey?: string | null,
): OnboardingStorageState {
  return getOnboardingSnapshot(userKey);
}

export function saveOnboardingState(
  userKey: string | null | undefined,
  state: OnboardingStorageState,
): void {
  if (typeof window === 'undefined') {
    return;
  }
  try {
    const storageKey = buildOnboardingStorageKey(userKey);
    const raw = JSON.stringify(state);
    window.localStorage.setItem(storageKey, raw);
    cachedSnapshotByStorageKey.set(storageKey, { raw, parsed: state });
    window.dispatchEvent(new Event(ONBOARDING_STORAGE_EVENT));
  } catch {
    // Ignore storage quota or private browsing errors gracefully.
  }
}

export function clearOnboardingState(userKey?: string | null): void {
  if (typeof window === 'undefined') {
    return;
  }
  try {
    const storageKey = buildOnboardingStorageKey(userKey);
    window.localStorage.removeItem(storageKey);
    cachedSnapshotByStorageKey.delete(storageKey);
    window.dispatchEvent(new Event(ONBOARDING_STORAGE_EVENT));
  } catch {
    // Ignore private browsing errors gracefully.
  }
}
