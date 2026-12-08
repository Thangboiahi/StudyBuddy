export type DemoPersonaId =
  | 'independent_learner'
  | 'student'
  | 'teacher'
  | 'institution_admin'
  | 'guardian_observer'
  | 'creator'
  | 'developer'
  | 'platform_operator';

export const DEMO_UPDATED_EVENT = 'studybuddy:demo-updated';

export interface PublicDemoPersonaMeta {
  readonly id: DemoPersonaId;
  readonly displayName: string;
  readonly badge: string;
  readonly description: string;
  readonly defaultRoute: string;
}

export const PUBLIC_DEMO_PERSONAS: Readonly<
  Record<DemoPersonaId, PublicDemoPersonaMeta>
> = {
  independent_learner: {
    id: 'independent_learner',
    displayName: 'Maya Sen',
    badge: 'Independent Learner',
    description:
      'Self-learner with a daily study plan, Error Notebook, practice exams, and marketplace courses.',
    defaultRoute: '/app',
  },
  student: {
    id: 'student',
    displayName: 'Arjun Verma',
    badge: 'Student · Apex Academy',
    description:
      'Class 12 student with school assignments, live classes, parent progress link, and private notes.',
    defaultRoute: '/app',
  },
  teacher: {
    id: 'teacher',
    displayName: 'Dr. Kavita Rao',
    badge: 'Physics Faculty · Apex Academy',
    description:
      'Physics faculty managing published tests, descriptive grading queue, and class assignments.',
    defaultRoute: '/app/assignments',
  },
  institution_admin: {
    id: 'institution_admin',
    displayName: 'Rohan Mehta',
    badge: 'Institution Admin · Apex Academy',
    description:
      'School director managing batches, staff & student memberships, announcements, and reports.',
    defaultRoute: '/institution',
  },
  guardian_observer: {
    id: 'guardian_observer',
    displayName: 'Sunita Verma',
    badge: 'Guardian Observer',
    description:
      'Parent viewing summary progress and upcoming deadlines while private student notes stay hidden.',
    defaultRoute: '/app',
  },
  creator: {
    id: 'creator',
    displayName: 'Devika Nair',
    badge: 'Verified Creator',
    description:
      'Course creator publishing syllabuses, mock test series, study plans, and tracking payouts.',
    defaultRoute: '/creator',
  },
  developer: {
    id: 'developer',
    displayName: 'Nikhil Joshi',
    badge: 'Integration Engineer',
    description:
      'Partner engineer managing API keys, signed webhooks, and single sign-on integrations.',
    defaultRoute: '/app/developers',
  },
  platform_operator: {
    id: 'platform_operator',
    displayName: 'Aarav Kapoor',
    badge: 'Platform SRE / Operator',
    description:
      'Operations engineer monitoring service health, feature flags, incidents, and release readiness.',
    defaultRoute: '/app/platform-ops',
  },
} as const;

export const PUBLIC_DEMO_PERSONA_LIST: readonly PublicDemoPersonaMeta[] = [
  PUBLIC_DEMO_PERSONAS.independent_learner,
  PUBLIC_DEMO_PERSONAS.student,
  PUBLIC_DEMO_PERSONAS.teacher,
  PUBLIC_DEMO_PERSONAS.institution_admin,
  PUBLIC_DEMO_PERSONAS.guardian_observer,
  PUBLIC_DEMO_PERSONAS.creator,
  PUBLIC_DEMO_PERSONAS.developer,
  PUBLIC_DEMO_PERSONAS.platform_operator,
] as const;
