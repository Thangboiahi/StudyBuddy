export type DemoPersonaId =
  | 'independent_learner'
  | 'student'
  | 'teacher'
  | 'institution_admin'
  | 'guardian_observer'
  | 'creator'
  | 'developer'
  | 'platform_operator';

export interface PublicDemoPersonaMeta {
  readonly id: DemoPersonaId;
  readonly displayName: string;
  readonly badge: string;
  readonly defaultRoute: string;
}

export const PUBLIC_DEMO_PERSONAS: Readonly<
  Record<DemoPersonaId, PublicDemoPersonaMeta>
> = {
  independent_learner: {
    id: 'independent_learner',
    displayName: 'Maya Sen',
    badge: 'Independent Learner',
    defaultRoute: '/app',
  },
  student: {
    id: 'student',
    displayName: 'Arjun Verma',
    badge: 'Student · Apex Academy',
    defaultRoute: '/app',
  },
  teacher: {
    id: 'teacher',
    displayName: 'Dr. Kavita Rao',
    badge: 'Physics Faculty · Apex Academy',
    defaultRoute: '/app/assignments',
  },
  institution_admin: {
    id: 'institution_admin',
    displayName: 'Rohan Mehta',
    badge: 'Institution Admin · Apex Academy',
    defaultRoute: '/institution',
  },
  guardian_observer: {
    id: 'guardian_observer',
    displayName: 'Sunita Verma',
    badge: 'Guardian Observer',
    defaultRoute: '/app',
  },
  creator: {
    id: 'creator',
    displayName: 'Devika Nair',
    badge: 'Verified Creator',
    defaultRoute: '/creator',
  },
  developer: {
    id: 'developer',
    displayName: 'Nikhil Joshi',
    badge: 'Integration Engineer',
    defaultRoute: '/app/developers',
  },
  platform_operator: {
    id: 'platform_operator',
    displayName: 'Aarav Kapoor',
    badge: 'Platform SRE / Operator',
    defaultRoute: '/app/platform-ops',
  },
} as const;
