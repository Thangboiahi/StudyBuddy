import 'server-only';
import { createDefaultThemePreference } from '@/lib/theme';
import { DEMO_INSTITUTION_ID, DEMO_PERSONAS } from '../personas';
import type { DemoSeedContext } from '../seed-context';

export async function seedIdentityAndInstitutions(
  ctx: DemoSeedContext,
): Promise<void> {
  const { repos, nowIso } = ctx;
  const nowMs = Date.parse(nowIso);
  const plusDaysIso = (days: number) =>
    new Date(nowMs + days * 24 * 60 * 60 * 1000).toISOString();
  const minusDaysIso = (days: number) =>
    new Date(nowMs - days * 24 * 60 * 60 * 1000).toISOString();

  // 1. Account Profiles & Theme Preferences for all 8 personas
  for (const persona of DEMO_PERSONAS) {
    await repos.account.getOrCreateProfile({
      uid: persona.userId,
      email: persona.email,
      emailVerified: true,
      displayName: persona.displayName,
      photoURL: null,
      authTime: Math.floor(nowMs / 1000),
      expiresAt: Math.floor(nowMs / 1000) + 86400,
    });

    await repos.account.updateProfile(persona.userId, {
      displayName: persona.displayName,
      preferredLocale: 'en',
      timezone: 'Asia/Kolkata',
    });

    await repos.account.saveThemePreference(persona.userId, {
      ...createDefaultThemePreference(),
      updatedAt: nowIso,
    });
  }

  // 2. Institution Summary & Access Control (Memberships != Admin)
  repos.access.seedInstitution({
    id: DEMO_INSTITUTION_ID,
    name: 'Apex Academy',
    slug: 'apex-academy',
    status: 'active',
  });

  await repos.access.upsertMembership({
    institutionId: DEMO_INSTITUTION_ID,
    userId: 'demo_arjun_verma',
    membershipStatus: 'active',
    joinedAt: minusDaysIso(45),
    departedAt: null,
  });

  await repos.access.upsertMembership({
    institutionId: DEMO_INSTITUTION_ID,
    userId: 'demo_kavita_rao',
    membershipStatus: 'active',
    joinedAt: minusDaysIso(120),
    departedAt: null,
  });

  await repos.access.upsertMembership({
    institutionId: DEMO_INSTITUTION_ID,
    userId: 'demo_rohan_mehta',
    membershipStatus: 'active',
    joinedAt: minusDaysIso(180),
    departedAt: null,
  });

  // Scoped Role Assignments
  const roleGrants = [
    {
      userId: 'demo_maya_sen',
      role: 'independent_learner' as const,
      scopeType: 'global' as const,
      scopeId: 'global',
      tenantId: null,
    },
    {
      userId: 'demo_arjun_verma',
      role: 'student' as const,
      scopeType: 'institution' as const,
      scopeId: DEMO_INSTITUTION_ID,
      tenantId: DEMO_INSTITUTION_ID,
    },
    {
      userId: 'demo_kavita_rao',
      role: 'teacher' as const,
      scopeType: 'institution' as const,
      scopeId: DEMO_INSTITUTION_ID,
      tenantId: DEMO_INSTITUTION_ID,
    },
    {
      userId: 'demo_rohan_mehta',
      role: 'institution_admin' as const,
      scopeType: 'institution' as const,
      scopeId: DEMO_INSTITUTION_ID,
      tenantId: DEMO_INSTITUTION_ID,
    },
    {
      userId: 'demo_sunita_verma',
      role: 'parent_guardian' as const,
      scopeType: 'global' as const,
      scopeId: 'global',
      tenantId: null,
    },
    {
      userId: 'demo_devika_nair',
      role: 'creator' as const,
      scopeType: 'global' as const,
      scopeId: 'global',
      tenantId: null,
    },
    {
      userId: 'demo_nikhil_joshi',
      role: 'developer' as const,
      scopeType: 'global' as const,
      scopeId: 'global',
      tenantId: null,
    },
    {
      userId: 'demo_aarav_kapoor',
      role: 'platform_admin' as const,
      scopeType: 'global' as const,
      scopeId: 'global',
      tenantId: null,
    },
  ];

  for (const grant of roleGrants) {
    await repos.access.grantRoleAssignment({
      userId: grant.userId,
      role: grant.role,
      scopeType: grant.scopeType,
      scopeId: grant.scopeId,
      tenantId: grant.tenantId,
      status: 'active',
      grantedBy: 'demo_system_seed',
      grantedAt: minusDaysIso(30),
    });
  }

  // 3. Guardian Supervision Link (Sunita Verma -> Arjun Verma, ADR-0008 scoped)
  await repos.guardian.createLink({
    id: 'glink_sunita_arjun',
    guardianUserId: 'demo_sunita_verma',
    learnerUserId: 'demo_arjun_verma',
    relationshipType: 'parent',
    jurisdictionCode: 'IN',
    ageBandPolicyKey: 'minor_16_17_class12',
    legalReviewSignedOff: true,
    status: 'active',
    consentMethod: 'verified_parental_otp',
    consentVersion: '2026-11-v1',
    consentVerifiedAt: minusDaysIso(25),
    visibilityPermissions: {
      viewSummaryProgress: true,
      viewInstitutionalDeadlines: true,
      viewScheduledSessions: true,
      viewOfficialTestResults: true,
      receiveSafetyAlerts: true,
    },
    approvalGates: {
      approvePaidPurchases: true,
      approvePublicSharing: true,
      approveExternalIntegrations: false,
    },
  });

  // 4. Central Entitlements (ADR-0009: unlocked items + intentionally absent locked items)
  await repos.entitlements.grantEntitlement({
    principalUserId: 'demo_maya_sen',
    resourceType: 'test',
    resourceId: 'test_devika_upsc_csat',
    grantSource: 'purchase',
    grantedBy: 'demo_devika_nair',
    tenantId: null,
    status: 'active',
    startsAt: minusDaysIso(14),
    endsAt: plusDaysIso(180),
    usageLimit: 5,
    usageCount: 1,
    idempotencyKey: 'demo_ent_maya_upsc_csat',
  });

  await repos.entitlements.grantEntitlement({
    principalUserId: 'demo_maya_sen',
    resourceType: 'study_plan',
    resourceId: 'plan_devika_upsc_sprint',
    grantSource: 'subscription',
    grantedBy: 'demo_devika_nair',
    tenantId: null,
    status: 'active',
    startsAt: minusDaysIso(14),
    endsAt: plusDaysIso(90),
    usageLimit: null,
    usageCount: 0,
    idempotencyKey: 'demo_ent_maya_upsc_plan',
  });

  await repos.entitlements.grantEntitlement({
    principalUserId: 'demo_maya_sen',
    resourceType: 'resource',
    resourceId: 'res_devika_polity_handbook',
    grantSource: 'complimentary_promo',
    grantedBy: 'demo_devika_nair',
    tenantId: null,
    status: 'active',
    startsAt: minusDaysIso(10),
    endsAt: null,
    usageLimit: null,
    usageCount: 0,
    idempotencyKey: 'demo_ent_maya_polity_handbook',
  });

  await repos.entitlements.grantEntitlement({
    principalUserId: 'demo_arjun_verma',
    resourceType: 'test',
    resourceId: 'test_apex_physics_midterm',
    grantSource: 'institution_enrolment',
    grantedBy: 'demo_rohan_mehta',
    tenantId: DEMO_INSTITUTION_ID,
    status: 'active',
    startsAt: minusDaysIso(7),
    endsAt: plusDaysIso(30),
    usageLimit: 1,
    usageCount: 1,
    idempotencyKey: 'demo_ent_arjun_apex_midterm',
  });

  await repos.entitlements.grantEntitlement({
    principalUserId: 'demo_arjun_verma',
    resourceType: 'live_session',
    resourceId: 'live_apex_electrostatics',
    grantSource: 'institution_enrolment',
    grantedBy: 'demo_kavita_rao',
    tenantId: DEMO_INSTITUTION_ID,
    status: 'active',
    startsAt: minusDaysIso(5),
    endsAt: plusDaysIso(14),
    usageLimit: null,
    usageCount: 0,
    idempotencyKey: 'demo_ent_arjun_live_electrostatics',
  });
  // Intentionally NOT granting `test_devika_locked_premium` or `res_devika_locked_pack`
  // to Maya or Arjun so ADR-0009 locked-item isolation holds.

  // 5. Institutions, Cohorts, Distributions, Assignments & Consents
  await repos.institutions.saveInstitution({
    id: DEMO_INSTITUTION_ID,
    schemaVersion: 1,
    slug: 'apex-academy',
    name: 'Apex Academy',
    description:
      'Class 11-12 Science & Competitive Exam Institution powered by Study Buddy.',
    status: 'active',
    createdByUserId: 'demo_rohan_mehta',
    createdAt: minusDaysIso(180),
    updatedAt: nowIso,
  });

  await repos.institutions.saveMembership({
    id: 'inst_mem_rohan',
    schemaVersion: 1,
    institutionId: DEMO_INSTITUTION_ID,
    userId: 'demo_rohan_mehta',
    roles: ['institution_admin'],
    status: 'active',
    invitedByUserId: 'demo_rohan_mehta',
    joinedAt: minusDaysIso(180),
    leftAt: null,
    createdAt: minusDaysIso(180),
    updatedAt: nowIso,
  });

  await repos.institutions.saveMembership({
    id: 'inst_mem_kavita',
    schemaVersion: 1,
    institutionId: DEMO_INSTITUTION_ID,
    userId: 'demo_kavita_rao',
    roles: ['teacher', 'evaluator'],
    status: 'active',
    invitedByUserId: 'demo_rohan_mehta',
    joinedAt: minusDaysIso(120),
    leftAt: null,
    createdAt: minusDaysIso(120),
    updatedAt: nowIso,
  });

  await repos.institutions.saveMembership({
    id: 'inst_mem_arjun',
    schemaVersion: 1,
    institutionId: DEMO_INSTITUTION_ID,
    userId: 'demo_arjun_verma',
    roles: ['student'],
    status: 'active',
    invitedByUserId: 'demo_rohan_mehta',
    joinedAt: minusDaysIso(45),
    leftAt: null,
    createdAt: minusDaysIso(45),
    updatedAt: nowIso,
  });

  await repos.institutions.saveCohort({
    id: 'cohort_apex_phy12',
    schemaVersion: 1,
    institutionId: DEMO_INSTITUTION_ID,
    kind: 'batch',
    name: 'Class 12 Physics — Batch A',
    code: 'PHY-12A',
    description:
      'Electrostatics, Current Electricity & Wave Optics honours cohort.',
    academicTerm: '2026-27 Term 2',
    teacherUserIds: ['demo_kavita_rao'],
    studentUserIds: ['demo_arjun_verma'],
    status: 'active',
    createdAt: minusDaysIso(40),
    updatedAt: nowIso,
  });

  await repos.institutions.saveDistribution({
    id: 'dist_apex_electrostatics_guide',
    schemaVersion: 1,
    institutionId: DEMO_INSTITUTION_ID,
    publishedByUserId: 'demo_kavita_rao',
    title: 'Electrostatics Gauss Law Derivation Pack & Viva Schedule',
    body: 'Distributed selectively to Class 12 Physics Batch A. Personal Study Buddy schedules remain untouched.',
    resourceKind: 'resource_ref',
    referenceResourceId: 'res_apex_gauss_notes',
    target: {
      scope: 'cohort',
      cohortIds: ['cohort_apex_phy12'],
      learnerUserIds: [],
    },
    publishedAt: minusDaysIso(3),
    createdAt: minusDaysIso(3),
  });

  await repos.institutions.saveAssignment({
    id: 'assign_apex_electrostatics',
    schemaVersion: 1,
    institutionId: DEMO_INSTITUTION_ID,
    cohortId: 'cohort_apex_phy12',
    assignedByUserId: 'demo_kavita_rao',
    evaluatorUserIds: ['demo_kavita_rao'],
    title: 'Electrostatics & Gauss Law Diagnostic Assessment',
    instructions:
      'Complete the timed midterm check and submit your derivation justification for Question 3.',
    referenceKind: 'test',
    referenceResourceId: 'test_apex_physics_midterm',
    externalResourceUrl: null,
    permittedCompletionMethods: ['test_attempt', 'written_response'],
    dueAt: plusDaysIso(2),
    lateSubmissionAllowed: false,
    maxPoints: 25,
    distributionTarget: {
      scope: 'cohort',
      cohortIds: ['cohort_apex_phy12'],
      learnerUserIds: [],
    },
    status: 'distributed',
    distributedAt: minusDaysIso(5),
    createdAt: minusDaysIso(5),
    updatedAt: minusDaysIso(1),
  });

  await repos.institutions.saveAssignment({
    id: 'assign_apex_optics_derivations',
    schemaVersion: 1,
    institutionId: DEMO_INSTITUTION_ID,
    cohortId: 'cohort_apex_phy12',
    assignedByUserId: 'demo_kavita_rao',
    evaluatorUserIds: ['demo_kavita_rao'],
    title: 'Wave Optics Interference Fringe Derivation Sheet',
    instructions:
      'Derive Young double-slit fringe width and contrast ratio for unequal slit amplitudes.',
    referenceKind: 'document',
    referenceResourceId: 'res_apex_gauss_notes',
    externalResourceUrl: null,
    permittedCompletionMethods: ['written_response', 'pdf_upload_ref'],
    dueAt: plusDaysIso(6),
    lateSubmissionAllowed: true,
    maxPoints: 20,
    distributionTarget: {
      scope: 'cohort',
      cohortIds: ['cohort_apex_phy12'],
      learnerUserIds: [],
    },
    status: 'distributed',
    distributedAt: minusDaysIso(1),
    createdAt: minusDaysIso(1),
    updatedAt: minusDaysIso(1),
  });

  await repos.institutions.saveSubmission({
    id: 'sub_arjun_electrostatics',
    schemaVersion: 1,
    institutionId: DEMO_INSTITUTION_ID,
    assignmentId: 'assign_apex_electrostatics',
    learnerUserId: 'demo_arjun_verma',
    completionMethod: 'test_attempt',
    linkedAttemptId: 'att_arjun_apex_midterm',
    writtenResponse:
      'Applied cylindrical Gaussian surface of radius r and length L; enclosed charge equals lambda * L.',
    artifactRef: null,
    status: 'submitted',
    submittedAt: minusDaysIso(1),
    evaluatorUserId: null,
    awardedPoints: null,
    evaluatorFeedback: null,
    evaluatedAt: null,
    history: [
      {
        action: 'created',
        actorUserId: 'demo_arjun_verma',
        timestamp: minusDaysIso(2),
      },
      {
        action: 'submitted',
        actorUserId: 'demo_arjun_verma',
        timestamp: minusDaysIso(1),
        note: 'Submitted midterm attempt + derivation summary.',
      },
    ],
    createdAt: minusDaysIso(2),
    updatedAt: minusDaysIso(1),
  });

  await repos.institutions.saveConsent({
    id: 'consent_arjun_mastery',
    schemaVersion: 1,
    institutionId: DEMO_INSTITUTION_ID,
    learnerUserId: 'demo_arjun_verma',
    scope: 'topic_mastery_summary',
    status: 'active',
    grantedAt: minusDaysIso(20),
    revokedAt: null,
    updatedAt: minusDaysIso(20),
  });

  await repos.institutions.saveConsent({
    id: 'consent_arjun_study_plan',
    schemaVersion: 1,
    institutionId: DEMO_INSTITUTION_ID,
    learnerUserId: 'demo_arjun_verma',
    scope: 'study_plan_progress',
    status: 'revoked',
    grantedAt: minusDaysIso(20),
    revokedAt: minusDaysIso(5),
    updatedAt: minusDaysIso(5),
  });

  // 6. Redacted Audit Trail Seed
  await repos.audit.append({
    eventType: 'access.role.granted',
    actorUserId: 'demo_rohan_mehta',
    actorRoleContext: 'institution_admin',
    tenantId: DEMO_INSTITUTION_ID,
    targetResourceType: 'cohort',
    targetResourceId: 'cohort_apex_phy12',
    outcome: 'success',
    reasonCode: 'GRANTED_SCOPED_ROLE',
    requestId: 'demo-seed-req-1',
    metadata: { action: 'cohort_created', cohortCode: 'PHY-12A' },
  });

  await repos.audit.append({
    eventType: 'entitlement.granted',
    actorUserId: 'demo_devika_nair',
    actorRoleContext: 'creator',
    tenantId: null,
    targetResourceType: 'test',
    targetResourceId: 'test_devika_upsc_csat',
    outcome: 'success',
    reasonCode: 'GRANTED_ENTITLEMENT',
    requestId: 'demo-seed-req-2',
    metadata: { grantSource: 'purchase' },
  });
}
