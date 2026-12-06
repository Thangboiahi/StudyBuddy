import 'server-only';

export type DemoPersonaId =
  | 'independent_learner'
  | 'student'
  | 'teacher'
  | 'institution_admin'
  | 'guardian_observer'
  | 'creator'
  | 'developer'
  | 'platform_operator';

export interface DemoPersona {
  readonly id: DemoPersonaId;
  readonly userId: string;
  readonly displayName: string;
  readonly email: string;
  readonly badge: string;
  readonly description: string;
  readonly defaultRoute: string;
}

export interface PublicDemoPersona {
  readonly id: DemoPersonaId;
  readonly displayName: string;
  readonly badge: string;
  readonly description: string;
  readonly defaultRoute: string;
}

export const DEFAULT_DEMO_PERSONA_ID: DemoPersonaId = 'independent_learner';
export const DEMO_PLATFORM_OPERATOR_USER_ID = 'demo_aarav_kapoor';
export const DEMO_INSTITUTION_ID = 'inst_apex_academy';

export const DEMO_PERSONAS: readonly DemoPersona[] = [
  {
    id: 'independent_learner',
    userId: 'demo_maya_sen',
    displayName: 'Maya Sen',
    email: 'maya.sen@demo.studybuddy.local',
    badge: 'Independent Learner',
    description:
      'UPSC & CS self-learner with active study plan, Error Notebook, completed mocks, and unlocked + locked marketplace items.',
    defaultRoute: '/app',
  },
  {
    id: 'student',
    userId: 'demo_arjun_verma',
    displayName: 'Arjun Verma',
    email: 'arjun.verma@demo.studybuddy.local',
    badge: 'Student · Apex Academy',
    description:
      'Class 12 Science student at Apex Academy with pending institutional assignments, upcoming live class, guardian link, and private personal notes.',
    defaultRoute: '/app',
  },
  {
    id: 'teacher',
    userId: 'demo_kavita_rao',
    displayName: 'Dr. Kavita Rao',
    email: 'kavita.rao@demo.studybuddy.local',
    badge: 'Physics Faculty · Apex Academy',
    description:
      'Senior Physics faculty and evaluator at Apex Academy with published tests, descriptive grading queue, and selective cohort distributions.',
    defaultRoute: '/app/assignments',
  },
  {
    id: 'institution_admin',
    userId: 'demo_rohan_mehta',
    displayName: 'Rohan Mehta',
    email: 'rohan.mehta@demo.studybuddy.local',
    badge: 'Institution Admin · Apex Academy',
    description:
      'Academic Director at Apex Academy managing cohorts, memberships, selective distributions, and institutional data residency.',
    defaultRoute: '/institution',
  },
  {
    id: 'guardian_observer',
    userId: 'demo_sunita_verma',
    displayName: 'Sunita Verma',
    email: 'sunita.verma@demo.studybuddy.local',
    badge: 'Guardian Observer',
    description:
      'Verified parent/guardian of Arjun Verma with scoped summary progress & institutional deadlines only (private notes hidden).',
    defaultRoute: '/app',
  },
  {
    id: 'creator',
    userId: 'demo_devika_nair',
    displayName: 'Devika Nair',
    email: 'devika.nair@demo.studybuddy.local',
    badge: 'Verified Creator',
    description:
      'Verified Edu-Creator with published syllabuses, paid test series & resource bundles, and commerce payout ledger.',
    defaultRoute: '/creator',
  },
  {
    id: 'developer',
    userId: 'demo_nikhil_joshi',
    displayName: 'Nikhil Joshi',
    email: 'nikhil.joshi@demo.studybuddy.local',
    badge: 'Integration Engineer',
    description:
      'EdTech Integration Engineer with active /api/v1/* credentials, HMAC-SHA256 webhooks, and DD-oodle partner SSO config.',
    defaultRoute: '/app/developers',
  },
  {
    id: 'platform_operator',
    userId: 'demo_aarav_kapoor',
    displayName: 'Aarav Kapoor',
    email: 'aarav.kapoor@demo.studybuddy.local',
    badge: 'Platform SRE / Operator',
    description:
      'Allowlisted Platform SRE / Operator with access to SLOs, feature flags, kill switches, incidents, DR drills, and Release Readiness.',
    defaultRoute: '/app/platform-ops',
  },
] as const;

const PERSONA_BY_ID: ReadonlyMap<string, DemoPersona> = new Map(
  DEMO_PERSONAS.map((persona) => [persona.id, persona]),
);

export function getDemoPersonaById(
  id: string | null | undefined,
): DemoPersona | null {
  if (!id) {
    return null;
  }
  return PERSONA_BY_ID.get(id.trim()) ?? null;
}

export function toPublicDemoPersona(persona: DemoPersona): PublicDemoPersona {
  return {
    id: persona.id,
    displayName: persona.displayName,
    badge: persona.badge,
    description: persona.description,
    defaultRoute: persona.defaultRoute,
  };
}
