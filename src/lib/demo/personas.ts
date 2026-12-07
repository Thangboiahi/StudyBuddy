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
      'UPSC & CS self-learner with active study plan, Error Notebook, completed mocks, and unlocked + locked marketplace items.',
    defaultRoute: '/app',
  },
  student: {
    id: 'student',
    displayName: 'Arjun Verma',
    badge: 'Student · Apex Academy',
    description:
      'Class 12 Science student at Apex Academy with pending institutional assignments, upcoming live class, guardian link, and private personal notes.',
    defaultRoute: '/app',
  },
  teacher: {
    id: 'teacher',
    displayName: 'Dr. Kavita Rao',
    badge: 'Physics Faculty · Apex Academy',
    description:
      'Senior Physics faculty and evaluator at Apex Academy with published tests, descriptive grading queue, and selective cohort distributions.',
    defaultRoute: '/app/assignments',
  },
  institution_admin: {
    id: 'institution_admin',
    displayName: 'Rohan Mehta',
    badge: 'Institution Admin · Apex Academy',
    description:
      'Academic Director at Apex Academy managing cohorts, memberships, selective distributions, and institutional data residency.',
    defaultRoute: '/institution',
  },
  guardian_observer: {
    id: 'guardian_observer',
    displayName: 'Sunita Verma',
    badge: 'Guardian Observer',
    description:
      'Verified parent/guardian of Arjun Verma with scoped summary progress & institutional deadlines only (private notes hidden).',
    defaultRoute: '/app',
  },
  creator: {
    id: 'creator',
    displayName: 'Devika Nair',
    badge: 'Verified Creator',
    description:
      'Verified Edu-Creator with published syllabuses, paid test series & resource bundles, and commerce payout ledger.',
    defaultRoute: '/creator',
  },
  developer: {
    id: 'developer',
    displayName: 'Nikhil Joshi',
    badge: 'Integration Engineer',
    description:
      'EdTech Integration Engineer with active /api/v1/* credentials, HMAC-SHA256 webhooks, and DD-oodle partner SSO config.',
    defaultRoute: '/app/developers',
  },
  platform_operator: {
    id: 'platform_operator',
    displayName: 'Aarav Kapoor',
    badge: 'Platform SRE / Operator',
    description:
      'Allowlisted Platform SRE / Operator with access to SLOs, feature flags, kill switches, incidents, DR drills, and Release Readiness.',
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
