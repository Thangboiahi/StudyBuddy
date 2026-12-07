import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import {
  DELETE as demoPersonaDelete,
  POST as demoPersonaPost,
} from '@/app/api/demo/persona/route';
import { POST as demoResetPost } from '@/app/api/demo/reset/route';
import { GET as demoStatusGet } from '@/app/api/demo/status/route';
import {
  assertPersonalRecordAccess,
  buildUserAccessSnapshot,
  evaluateWorkspaceAccess,
} from '@/server/access/access-service';
import {
  DEMO_PERSONA_COOKIE_NAME,
  isDemoModeEnabled,
} from '@/server/demo/config';
import { DEMO_INSTITUTION_ID, DEMO_PERSONAS } from '@/server/demo/personas';
import {
  ensureDemoDataSeeded,
  resetDemoData,
} from '@/server/demo/seed-demo-data';
import { getDemoRepositories } from '@/server/demo/store';
import { EntitlementService } from '@/server/entitlements/entitlement-service';
import {
  loadLearnerNotes,
  saveLearnerNote,
} from '@/server/learner-workspace/learner-workspace-service';
import { isPlatformOperator } from '@/server/platform-ops/platform-ops-service';
import { CSRF_HEADER_NAME, CSRF_HEADER_VALUE } from '@/server/security/csrf';

const ORIGINAL_ENV = {
  NODE_ENV: process.env.NODE_ENV,
  STUDY_BUDDY_DEMO_MODE: process.env.STUDY_BUDDY_DEMO_MODE,
  ALLOW_DEMO_MODE_IN_PREVIEW: process.env.ALLOW_DEMO_MODE_IN_PREVIEW,
  FIREBASE_PROJECT_ID: process.env.FIREBASE_PROJECT_ID,
  FIREBASE_CLIENT_EMAIL: process.env.FIREBASE_CLIENT_EMAIL,
  FIREBASE_PRIVATE_KEY: process.env.FIREBASE_PRIVATE_KEY,
  PLATFORM_OPERATOR_USER_IDS: process.env.PLATFORM_OPERATOR_USER_IDS,
};

function setEnvValue(key: keyof typeof ORIGINAL_ENV, value: string | undefined) {
  const envRecord = process.env as Record<string, string | undefined>;
  if (value === undefined) {
    delete envRecord[key];
  } else {
    envRecord[key] = value;
  }
}

function restoreEnv() {
  for (const key of Object.keys(ORIGINAL_ENV) as Array<keyof typeof ORIGINAL_ENV>) {
    setEnvValue(key, ORIGINAL_ENV[key]);
  }
}

describe('Phase 20 — Gated Interactive Demo Mode & Security Invariants (P20-01)', () => {
  beforeEach(() => {
    restoreEnv();
    setEnvValue('NODE_ENV', 'test');
    setEnvValue('STUDY_BUDDY_DEMO_MODE', undefined);
    setEnvValue('ALLOW_DEMO_MODE_IN_PREVIEW', undefined);
    setEnvValue('FIREBASE_PROJECT_ID', undefined);
    setEnvValue('FIREBASE_CLIENT_EMAIL', undefined);
    setEnvValue('FIREBASE_PRIVATE_KEY', undefined);
    setEnvValue('PLATFORM_OPERATOR_USER_IDS', undefined);
  });

  afterEach(() => {
    restoreEnv();
  });

  it('fails closed when STUDY_BUDDY_DEMO_MODE is unset or "false" and returns 404 no-store on all /api/demo/* routes', async () => {
    expect(isDemoModeEnabled()).toBe(false);

    setEnvValue('STUDY_BUDDY_DEMO_MODE', 'false');
    expect(isDemoModeEnabled()).toBe(false);

    const statusRes = await demoStatusGet(
      new Request('http://localhost:3000/api/demo/status'),
    );
    expect(statusRes.status).toBe(404);
    expect(statusRes.headers.get('Cache-Control')).toBe('no-store');

    const postRes = await demoPersonaPost(
      new Request('http://localhost:3000/api/demo/persona', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Origin: 'http://localhost:3000',
          [CSRF_HEADER_NAME]: CSRF_HEADER_VALUE,
        },
        body: JSON.stringify({ personaId: 'independent_learner' }),
      }),
    );
    expect(postRes.status).toBe(404);
    expect(postRes.headers.get('Cache-Control')).toBe('no-store');

    const deleteRes = await demoPersonaDelete(
      new Request('http://localhost:3000/api/demo/persona', {
        method: 'DELETE',
        headers: {
          Origin: 'http://localhost:3000',
          [CSRF_HEADER_NAME]: CSRF_HEADER_VALUE,
        },
      }),
    );
    expect(deleteRes.status).toBe(404);
    expect(deleteRes.headers.get('Cache-Control')).toBe('no-store');

    const resetRes = await demoResetPost(
      new Request('http://localhost:3000/api/demo/reset', {
        method: 'POST',
        headers: {
          Origin: 'http://localhost:3000',
          [CSRF_HEADER_NAME]: CSRF_HEADER_VALUE,
        },
      }),
    );
    expect(resetRes.status).toBe(404);
    expect(resetRes.headers.get('Cache-Control')).toBe('no-store');
  });

  it('enforces the production fail-closed guard unless preview flag is set AND live Firebase Admin credentials are inactive', () => {
    setEnvValue('NODE_ENV', 'production');
    setEnvValue('STUDY_BUDDY_DEMO_MODE', 'true');

    // Without ALLOW_DEMO_MODE_IN_PREVIEW
    expect(isDemoModeEnabled()).toBe(false);

    // With ALLOW_DEMO_MODE_IN_PREVIEW but live Firebase Admin active -> still false
    setEnvValue('ALLOW_DEMO_MODE_IN_PREVIEW', 'true');
    setEnvValue('FIREBASE_PROJECT_ID', 'prod-studybuddy-123');
    setEnvValue(
      'FIREBASE_CLIENT_EMAIL',
      'firebase-adminsdk@prod-studybuddy-123.iam.gserviceaccount.com',
    );
    setEnvValue('FIREBASE_PRIVATE_KEY', '-----BEGIN PRIVATE KEY-----\nDEMO\n-----END PRIVATE KEY-----');
    expect(isDemoModeEnabled()).toBe(false);

    // With ALLOW_DEMO_MODE_IN_PREVIEW and no Firebase Admin credentials -> true
    setEnvValue('FIREBASE_PROJECT_ID', undefined);
    setEnvValue('FIREBASE_CLIENT_EMAIL', undefined);
    setEnvValue('FIREBASE_PRIVATE_KEY', undefined);
    expect(isDemoModeEnabled()).toBe(true);
  });

  it('enforces real server-side RBAC, tenant isolation, guardian privacy, ADR-0009 entitlements, and platform operator allowlist in Demo Mode', async () => {
    setEnvValue('STUDY_BUDDY_DEMO_MODE', 'true');
    expect(isDemoModeEnabled()).toBe(true);
    await resetDemoData();

    // 1. Arjun Verma (student): DENIED /admin, DENIED platform ops, DENIED institution_admin
    const arjunAdminDecision = await evaluateWorkspaceAccess({
      userId: 'demo_arjun_verma',
      workspace: 'admin',
    });
    expect(arjunAdminDecision.allowed).toBe(false);
    expect(isPlatformOperator('demo_arjun_verma')).toBe(false);

    const arjunInstAdminDecision = await evaluateWorkspaceAccess({
      userId: 'demo_arjun_verma',
      workspace: 'institution',
      tenantId: DEMO_INSTITUTION_ID,
      requireInstitutionAdmin: true,
    });
    expect(arjunInstAdminDecision.allowed).toBe(false);

    const arjunInstStudentDecision = await evaluateWorkspaceAccess({
      userId: 'demo_arjun_verma',
      workspace: 'institution',
      tenantId: DEMO_INSTITUTION_ID,
    });
    expect(arjunInstStudentDecision.allowed).toBe(true);

    // 2. Rohan Mehta (institution_admin): ALLOWED /institution for Apex Academy, DENIED /admin & platform ops
    const rohanInstAdminDecision = await evaluateWorkspaceAccess({
      userId: 'demo_rohan_mehta',
      workspace: 'institution',
      tenantId: DEMO_INSTITUTION_ID,
      requireInstitutionAdmin: true,
    });
    expect(rohanInstAdminDecision.allowed).toBe(true);

    const rohanOtherTenantDecision = await evaluateWorkspaceAccess({
      userId: 'demo_rohan_mehta',
      workspace: 'institution',
      tenantId: 'inst_other_academy',
    });
    expect(rohanOtherTenantDecision.allowed).toBe(false);
    expect(rohanOtherTenantDecision.reasonCode).toBe('DENIED_TENANT_MISMATCH');

    const rohanPlatformAdminDecision = await evaluateWorkspaceAccess({
      userId: 'demo_rohan_mehta',
      workspace: 'admin',
    });
    expect(rohanPlatformAdminDecision.allowed).toBe(false);
    expect(isPlatformOperator('demo_rohan_mehta')).toBe(false);

    // 3. Sunita Verma (guardian): DENIED Arjun's private personal records & notes
    const guardianPrivateNoteAccess = assertPersonalRecordAccess({
      actorUserId: 'demo_sunita_verma',
      ownerUserId: 'demo_arjun_verma',
    });
    expect(guardianPrivateNoteAccess.allowed).toBe(false);
    expect(guardianPrivateNoteAccess.reasonCode).toBe('DENIED_PERSONAL_BOUNDARY');

    const sunitaNotes = await loadLearnerNotes('demo_sunita_verma');
    const arjunNotes = await loadLearnerNotes('demo_arjun_verma');
    expect(arjunNotes.some((n) => n.id === 'note_arjun_private_1')).toBe(true);
    expect(sunitaNotes.some((n) => n.id === 'note_arjun_private_1')).toBe(false);

    // 4. ADR-0009 entitlement isolation for Maya Sen
    const unlockedCheck = await EntitlementService.evaluateAccess({
      principalUserId: 'demo_maya_sen',
      resourceType: 'test',
      resourceId: 'test_devika_upsc_csat',
      action: 'attempt',
      resourceOwnerUserId: 'demo_devika_nair',
      resourceVisibility: 'public_paid',
    });
    expect(unlockedCheck.allowed).toBe(true);

    const lockedCheck = await EntitlementService.evaluateAccess({
      principalUserId: 'demo_maya_sen',
      resourceType: 'test',
      resourceId: 'test_devika_locked_premium',
      action: 'attempt',
      resourceOwnerUserId: 'demo_devika_nair',
      resourceVisibility: 'public_paid',
    });
    expect(lockedCheck.allowed).toBe(false);
    expect(lockedCheck.reasonCode).toBe('DENIED_NO_ENTITLEMENT');

    // 5. Aarav Kapoor (platform_operator): ALLOWED /admin & isPlatformOperator ONLY when Demo Mode is active
    const aaravAdminDecision = await evaluateWorkspaceAccess({
      userId: 'demo_aarav_kapoor',
      workspace: 'admin',
    });
    expect(aaravAdminDecision.allowed).toBe(true);
    expect(isPlatformOperator('demo_aarav_kapoor')).toBe(true);

    const snapshot = await buildUserAccessSnapshot('demo_aarav_kapoor');
    expect(snapshot.allowedWorkspaces).toContain('admin');

    setEnvValue('STUDY_BUDDY_DEMO_MODE', 'false');
    expect(isPlatformOperator('demo_aarav_kapoor')).toBe(false);
  });

  it('seeds idempotently without duplicating records and restores clean baseline on resetDemoData()', async () => {
    setEnvValue('STUDY_BUDDY_DEMO_MODE', 'true');
    await resetDemoData();

    const repos = getDemoRepositories();
    const initialSyllabuses = await repos.syllabusResources.listSyllabuses();
    const initialPlans = await repos.learningPlanner.listPersonalPlanInstancesByOwner(
      'demo_maya_sen',
    );
    const initialNotes = await loadLearnerNotes('demo_maya_sen');

    expect(initialSyllabuses.length).toBe(3);
    expect(initialPlans.length).toBe(1);
    expect(initialNotes.length).toBe(1);

    // Repeated ensureDemoDataSeeded() calls must not duplicate records
    await ensureDemoDataSeeded();
    await ensureDemoDataSeeded();

    expect((await repos.syllabusResources.listSyllabuses()).length).toBe(3);
    expect(
      (await repos.learningPlanner.listPersonalPlanInstancesByOwner('demo_maya_sen'))
        .length,
    ).toBe(1);
    expect((await loadLearnerNotes('demo_maya_sen')).length).toBe(1);

    // Mutate state, then resetDemoData()
    await saveLearnerNote('demo_maya_sen', {
      title: 'Temporary mutated note',
      topicTag: 'Temp',
      body: 'Should disappear after reset.',
    });
    expect((await loadLearnerNotes('demo_maya_sen')).length).toBe(2);

    await resetDemoData();
    const restoredNotes = await loadLearnerNotes('demo_maya_sen');
    expect(restoredNotes.length).toBe(1);
    expect(restoredNotes[0]?.id).toBe('note_maya_1');
  });

  it('enforces CSRF, strict Zod validation, and cookie handling on /api/demo/* endpoints when enabled', async () => {
    setEnvValue('STUDY_BUDDY_DEMO_MODE', 'true');
    await resetDemoData();

    const csrfFailRes = await demoPersonaPost(
      new Request('http://localhost:3000/api/demo/persona', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Origin: 'http://localhost:3000',
        },
        body: JSON.stringify({ personaId: 'teacher' }),
      }),
    );
    expect(csrfFailRes.status).toBe(403);

    const invalidBodyRes = await demoPersonaPost(
      new Request('http://localhost:3000/api/demo/persona', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Origin: 'http://localhost:3000',
          [CSRF_HEADER_NAME]: CSRF_HEADER_VALUE,
        },
        body: JSON.stringify({ personaId: 'teacher', extraField: true }),
      }),
    );
    expect(invalidBodyRes.status).toBe(400);

    const selectRes = await demoPersonaPost(
      new Request('http://localhost:3000/api/demo/persona', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Origin: 'http://localhost:3000',
          [CSRF_HEADER_NAME]: CSRF_HEADER_VALUE,
        },
        body: JSON.stringify({ personaId: 'teacher' }),
      }),
    );
    expect(selectRes.status).toBe(200);
    const selectJson = (await selectRes.json()) as {
      ok: boolean;
      redirectTo: string;
      persona: { id: string; displayName: string };
    };
    expect(selectJson.ok).toBe(true);
    expect(selectJson.persona.id).toBe('teacher');
    expect(selectJson.redirectTo).toBe('/app/assignments');

    const setCookieHeader = selectRes.headers.get('set-cookie') ?? '';
    expect(setCookieHeader).toContain(`${DEMO_PERSONA_COOKIE_NAME}=teacher`);
    expect(setCookieHeader.toLowerCase()).toContain('httponly');
    expect(setCookieHeader.toLowerCase()).toContain('samesite=lax');

    const statusRes = await demoStatusGet(
      new Request('http://localhost:3000/api/demo/status', {
        headers: {
          Cookie: `${DEMO_PERSONA_COOKIE_NAME}=teacher`,
        },
      }),
    );
    expect(statusRes.status).toBe(200);
    const statusJson = (await statusRes.json()) as {
      enabled: boolean;
      activePersonaId: string | null;
      personas: Array<{ id: string }>;
    };
    expect(statusJson.enabled).toBe(true);
    expect(statusJson.activePersonaId).toBe('teacher');
    expect(statusJson.personas.length).toBe(DEMO_PERSONAS.length);

    const deleteRes = await demoPersonaDelete(
      new Request('http://localhost:3000/api/demo/persona', {
        method: 'DELETE',
        headers: {
          Origin: 'http://localhost:3000',
          [CSRF_HEADER_NAME]: CSRF_HEADER_VALUE,
        },
      }),
    );
    expect(deleteRes.status).toBe(200);
    const deleteCookie = (deleteRes.headers.get('set-cookie') ?? '').toLowerCase();
    expect(deleteCookie).toContain('max-age=0');
    expect(deleteCookie).toContain('samesite=lax');
    expect(deleteCookie).not.toContain('secure');
    expect(deleteCookie).not.toContain('partitioned');
  });

  it('emits CHIPS Partitioned SameSite=None Secure cookies on HTTPS (x-forwarded-proto) and SameSite=Lax on plain HTTP', async () => {
    setEnvValue('STUDY_BUDDY_DEMO_MODE', 'true');
    await resetDemoData();

    // 1. HTTPS proxy (cross-site iframe preview, e.g. AI Studio Preview)
    const httpsPostRes = await demoPersonaPost(
      new Request('http://localhost:3000/api/demo/persona', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Host: 'preview.studybuddy.example',
          'x-forwarded-host': 'preview.studybuddy.example',
          'x-forwarded-proto': 'https',
          Origin: 'https://preview.studybuddy.example',
          [CSRF_HEADER_NAME]: CSRF_HEADER_VALUE,
        },
        body: JSON.stringify({ personaId: 'independent_learner' }),
      }),
    );
    expect(httpsPostRes.status).toBe(200);
    const httpsPostCookie = (
      httpsPostRes.headers.get('set-cookie') ?? ''
    ).toLowerCase();
    expect(httpsPostCookie).toContain(
      `${DEMO_PERSONA_COOKIE_NAME}=independent_learner`,
    );
    expect(httpsPostCookie).toContain('httponly');
    expect(httpsPostCookie).toContain('secure');
    expect(httpsPostCookie).toContain('samesite=none');
    expect(httpsPostCookie).toContain('partitioned');

    const httpsDeleteRes = await demoPersonaDelete(
      new Request('http://localhost:3000/api/demo/persona', {
        method: 'DELETE',
        headers: {
          Host: 'preview.studybuddy.example',
          'x-forwarded-host': 'preview.studybuddy.example',
          'x-forwarded-proto': 'https, http',
          Origin: 'https://preview.studybuddy.example',
          [CSRF_HEADER_NAME]: CSRF_HEADER_VALUE,
        },
      }),
    );
    expect(httpsDeleteRes.status).toBe(200);
    const httpsDeleteCookie = (
      httpsDeleteRes.headers.get('set-cookie') ?? ''
    ).toLowerCase();
    expect(httpsDeleteCookie).toContain('max-age=0');
    expect(httpsDeleteCookie).toContain('httponly');
    expect(httpsDeleteCookie).toContain('secure');
    expect(httpsDeleteCookie).toContain('samesite=none');
    expect(httpsDeleteCookie).toContain('partitioned');

    // 2. Plain HTTP localhost -> SameSite=Lax, no Secure, no Partitioned
    const httpPostRes = await demoPersonaPost(
      new Request('http://127.0.0.1:3000/api/demo/persona', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Origin: 'http://127.0.0.1:3000',
          [CSRF_HEADER_NAME]: CSRF_HEADER_VALUE,
        },
        body: JSON.stringify({ personaId: 'student' }),
      }),
    );
    expect(httpPostRes.status).toBe(200);
    const httpPostCookie = (
      httpPostRes.headers.get('set-cookie') ?? ''
    ).toLowerCase();
    expect(httpPostCookie).toContain('httponly');
    expect(httpPostCookie).toContain('samesite=lax');
    expect(httpPostCookie).not.toContain('secure');
    expect(httpPostCookie).not.toContain('partitioned');
  });
});
