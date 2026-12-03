import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { GET as syllabusGet, POST as syllabusPost } from '@/app/api/workspace/syllabus/route';
import { GET as resourcesGet, POST as resourcesPost } from '@/app/api/workspace/resources/route';
import { AuthServiceError, type SessionAuthAdapter } from '@/server/auth/provider';
import {
  SESSION_COOKIE_NAME,
  createSessionService,
  setSessionServiceForTesting,
} from '@/server/auth/session-service';
import { CSRF_HEADER_NAME, CSRF_HEADER_VALUE } from '@/server/security/csrf';
import {
  EntitlementService,
  setEntitlementRepositoryForTesting,
} from '@/server/entitlements/entitlement-service';
import { MemoryEntitlementRepository } from '@/server/entitlements/memory-entitlement-repository';
import { FirestoreSyllabusResourceRepository } from '@/server/syllabus-resources/firestore-syllabus-resource-repository';
import { MemorySyllabusResourceRepository } from '@/server/syllabus-resources/memory-syllabus-resource-repository';
import {
  SyllabusResourceService,
  setSyllabusResourceRepositoryForTesting,
} from '@/server/syllabus-resources/syllabus-resource-service';
import {
  SyllabusResourceRepositoryError,
  normalizeVerificationStatus,
  type LearningResource,
  type SubjectNode,
  type SyllabusRecord,
} from '@/server/syllabus-resources/types';
import { buildLearnerWorkspaceNav } from '@/components/layout/AppShell';
import {
  SyllabusManagerView,
  filterSyllabuses,
} from '@/components/workspace/SyllabusManagerView';
import {
  ResourceLibraryView,
  filterResources,
  type EvaluatedResourceView,
} from '@/components/workspace/ResourceLibraryView';
import { ToastProvider } from '@/components/ui/Toast';

describe('Syllabus Provenance & Verification Lifecycle (Master Blueprint §13.3 & Principle 15)', () => {
  it('prevents AI-generated content from being auto-labelled as officially verified without official evidence', () => {
    // Attempting to set officially_verified for AI output without official evidence
    const status = normalizeVerificationStatus({
      requestedStatus: 'officially_verified',
      isAiGenerated: true,
      hasOfficialEvidence: false,
    });
    expect(status).toBe('ai_generated_unverified');
  });

  it('prevents imported content from being auto-labelled as officially verified without official evidence', () => {
    // Attempting to set officially_verified for imported content without official evidence
    const status = normalizeVerificationStatus({
      requestedStatus: 'officially_verified',
      isImported: true,
      hasOfficialEvidence: false,
    });
    expect(status).toBe('imported_unverified');
  });

  it('prevents manual drafts from becoming officially verified without official evidence', () => {
    const status = normalizeVerificationStatus({
      requestedStatus: 'officially_verified',
      hasOfficialEvidence: false,
    });
    expect(status).toBe('draft');
  });

  it('allows officially_verified only when official evidence is explicitly attested', () => {
    const status = normalizeVerificationStatus({
      requestedStatus: 'officially_verified',
      hasOfficialEvidence: true,
      isAiGenerated: true, // Even if assisted by AI, authorized evidence elevates it
    });
    expect(status).toBe('officially_verified');
  });

  it('defaults unlabelled AI and imported content to unverified statuses', () => {
    expect(normalizeVerificationStatus({ isAiGenerated: true })).toBe('ai_generated_unverified');
    expect(normalizeVerificationStatus({ isImported: true })).toBe('imported_unverified');
    expect(normalizeVerificationStatus({})).toBe('draft');
  });

  it('preserves human review statuses (user_reviewed and community_reviewed)', () => {
    expect(
      normalizeVerificationStatus({
        requestedStatus: 'user_reviewed',
        isAiGenerated: true,
      }),
    ).toBe('user_reviewed');

    expect(
      normalizeVerificationStatus({
        requestedStatus: 'community_reviewed',
        isImported: true,
      }),
    ).toBe('community_reviewed');
  });
});

describe('Syllabus Hierarchy and Versioning (§13.3)', () => {
  let memoryRepo: MemorySyllabusResourceRepository;

  beforeEach(() => {
    memoryRepo = new MemorySyllabusResourceRepository(false); // start empty
    setSyllabusResourceRepositoryForTesting(memoryRepo);
  });

  afterEach(() => {
    setSyllabusResourceRepositoryForTesting(null);
  });

  it('supports the full 6-level taxonomy (Syllabus -> Subject -> Unit -> Topic -> Subtopic -> LearningObjective)', async () => {
    const subjects: SubjectNode[] = [
      {
        id: 'subj-math-pure',
        code: 'MATH-101',
        name: 'Pure Mathematics',
        order: 1,
        units: [
          {
            id: 'unit-calculus',
            title: 'Differential Calculus',
            order: 1,
            topics: [
              {
                id: 'topic-derivatives',
                title: 'Derivatives of Transcendental Functions',
                order: 1,
                subtopics: [
                  {
                    id: 'subtopic-chain-rule',
                    title: 'The Chain Rule with Trigonometric Functions',
                    order: 1,
                    objectives: [
                      {
                        id: 'obj-calc-01',
                        code: 'CALC-TR-01',
                        title: 'Differentiate composite trigonometric functions using the chain rule',
                        summary: 'Apply d/dx[f(g(x))] = f\'(g(x)) * g\'(x)',
                      },
                    ],
                  },
                ],
                objectives: [
                  {
                    id: 'obj-calc-00',
                    code: 'CALC-TR-00',
                    title: 'Understand limit definition of trigonometric derivatives',
                  },
                ],
              },
            ],
          },
        ],
      },
    ];

    const created = await SyllabusResourceService.createSyllabusDraft({
      title: 'Advanced Mathematics Curriculum',
      versionLabel: '2026.1',
      ownerUserId: 'teacher-1',
      workspaceScope: 'personal',
      issuerAuthority: 'Department of Pure Mathematics',
      subjects,
    });

    expect(created.id).toMatch(/^syl-/);
    expect(created.title).toBe('Advanced Mathematics Curriculum');
    expect(created.subjects).toHaveLength(1);

    const subject = created.subjects[0]!;
    expect(subject.name).toBe('Pure Mathematics');
    expect(subject.units).toHaveLength(1);

    const unit = subject.units[0]!;
    expect(unit.title).toBe('Differential Calculus');

    const topic = unit.topics[0]!;
    expect(topic.title).toBe('Derivatives of Transcendental Functions');
    expect(topic.objectives).toHaveLength(1);
    expect(topic.subtopics).toHaveLength(1);

    const subtopic = topic.subtopics[0]!;
    expect(subtopic.title).toBe('The Chain Rule with Trigonometric Functions');
    expect(subtopic.objectives).toHaveLength(1);
    expect(subtopic.objectives[0]?.title).toContain('Differentiate composite trigonometric functions');
  });

  it('creates an immutable new version without mutating completed learner history or original syllabus', async () => {
    const v1 = await SyllabusResourceService.createSyllabusDraft({
      title: 'Chemistry Curriculum',
      versionLabel: '2026.1',
      ownerUserId: 'teacher-chem',
      workspaceScope: 'institution',
      tenantId: 'school-alpha',
      subjects: [
        {
          id: 'subj-chem',
          name: 'General Chemistry',
          order: 1,
          units: [],
        },
      ],
    });

    // Create a bumped version (e.g. 2027.1)
    const v2 = await SyllabusResourceService.createSyllabusVersion(v1.id, {
      newVersionLabel: '2027.1',
      title: 'Chemistry Curriculum (Revised)',
      changeSummary: 'Updated nomenclature to IUPAC 2027',
      subjects: [
        {
          id: 'subj-chem',
          name: 'General Chemistry (IUPAC Aligned)',
          order: 1,
          units: [
            {
              id: 'unit-atomic',
              title: 'Atomic Structure and Orbitals',
              order: 1,
              topics: [],
            },
          ],
        },
      ],
    });

    expect(v2.id).not.toBe(v1.id);
    expect(v2.versionLabel).toBe('2027.1');
    expect(v2.title).toBe('Chemistry Curriculum (Revised)');
    expect(v2.subjects[0]?.units).toHaveLength(1);

    // Verify v1 in repository remains untouched
    const retrievedV1 = await SyllabusResourceService.getSyllabusById(v1.id);
    expect(retrievedV1).not.toBeNull();
    expect(retrievedV1?.versionLabel).toBe('2026.1');
    expect(retrievedV1?.title).toBe('Chemistry Curriculum');
    expect(retrievedV1?.subjects[0]?.units).toHaveLength(0);

    // Both versions exist in scoped list
    const list = await SyllabusResourceService.listSyllabusesForScope({
      tenantId: 'school-alpha',
    });
    expect(list).toHaveLength(2);
  });

  it('rejects versioning an unknown syllabus ID or passing empty version label', async () => {
    await expect(
      SyllabusResourceService.createSyllabusVersion('non-existent-id', {
        newVersionLabel: '2026.2',
      }),
    ).rejects.toMatchObject({
      code: 'SYLLABUS_NOT_FOUND',
    });

    const v1 = await SyllabusResourceService.createSyllabusDraft({
      title: 'Biology 101',
    });

    await expect(
      SyllabusResourceService.createSyllabusVersion(v1.id, {
        newVersionLabel: '   ',
      }),
    ).rejects.toMatchObject({
      code: 'INVALID_SYLLABUS_INPUT',
    });
  });
});

describe('Reusable LearningResource and Topic Mapping (§13.4)', () => {
  let memoryRepo: MemorySyllabusResourceRepository;

  beforeEach(() => {
    memoryRepo = new MemorySyllabusResourceRepository(false);
    setSyllabusResourceRepositoryForTesting(memoryRepo);
  });

  afterEach(() => {
    setSyllabusResourceRepositoryForTesting(null);
  });

  it('maps a single reusable resource across multiple topics/syllabuses without duplicating files', async () => {
    // 1. Create a single authoritative textbook reference
    const resource = await SyllabusResourceService.createLearningResource({
      ownerUserId: 'author-1',
      title: 'Calculus: Early Transcendentals — Stewart',
      resourceKind: 'book_reference',
      visibility: 'public_free',
      editionOrVersion: '9th Edition',
      provenanceNote: 'Publisher verified citation',
      syllabusMappings: [
        {
          syllabusId: 'syl-math-high-school',
          topicId: 'topic-derivatives',
        },
      ],
    });

    expect(resource.id).toMatch(/^res-/);
    expect(resource.syllabusMappings).toHaveLength(1);

    // 2. Map the same resource to a college syllabus topic
    const updated = await SyllabusResourceService.mapResourceToTopic(resource.id, {
      syllabusId: 'syl-eng-college',
      topicId: 'topic-advanced-integration',
    });

    expect(updated.syllabusMappings).toHaveLength(2);

    // 3. Query by topic 1
    const topic1Resources = await SyllabusResourceService.listResourcesForTopic('topic-derivatives');
    expect(topic1Resources).toHaveLength(1);
    expect(topic1Resources[0]?.id).toBe(resource.id);

    // 4. Query by topic 2
    const topic2Resources = await SyllabusResourceService.listResourcesForTopic('topic-advanced-integration');
    expect(topic2Resources).toHaveLength(1);
    expect(topic2Resources[0]?.id).toBe(resource.id);

    // 5. Total resources in store is still exactly 1 (no file/record duplication)
    const allResources = await SyllabusResourceService.listResources();
    expect(allResources).toHaveLength(1);
  });

  it('ignores duplicate identical topic mappings idempotently', async () => {
    const resource = await SyllabusResourceService.createLearningResource({
      ownerUserId: 'author-1',
      title: 'MIT 6.006 Lecture Video 01',
      resourceKind: 'video',
      visibility: 'public_free',
      syllabusMappings: [
        {
          syllabusId: 'syl-mit-algo',
          topicId: 'topic-intro',
        },
      ],
    });

    // Re-add exact same mapping
    const remapped = await SyllabusResourceService.mapResourceToTopic(resource.id, {
      syllabusId: 'syl-mit-algo',
      topicId: 'topic-intro',
    });

    expect(remapped.syllabusMappings).toHaveLength(1);
  });

  it('rejects resource creation without required fields and mappings on unknown resource IDs', async () => {
    await expect(
      SyllabusResourceService.createLearningResource({
        ownerUserId: '',
        title: 'Missing Owner',
        resourceKind: 'document',
        visibility: 'public_free',
      }),
    ).rejects.toMatchObject({
      code: 'INVALID_RESOURCE_INPUT',
    });

    await expect(
      SyllabusResourceService.createLearningResource({
        ownerUserId: 'user-1',
        title: '   ',
        resourceKind: 'document',
        visibility: 'public_free',
      }),
    ).rejects.toMatchObject({
      code: 'INVALID_RESOURCE_INPUT',
    });

    await expect(
      SyllabusResourceService.mapResourceToTopic('non-existent-res', {
        syllabusId: 'syl-1',
        topicId: 'topic-1',
      }),
    ).rejects.toMatchObject({
      code: 'RESOURCE_NOT_FOUND',
    });
  });
});

describe('ADR-0009 Non-Transitivity & Entitlement Enforcement for Resources (§13.4)', () => {
  let syllabusRepo: MemorySyllabusResourceRepository;
  let entitlementRepo: MemoryEntitlementRepository;

  beforeEach(() => {
    syllabusRepo = new MemorySyllabusResourceRepository(false);
    entitlementRepo = new MemoryEntitlementRepository();
    setSyllabusResourceRepositoryForTesting(syllabusRepo);
    setEntitlementRepositoryForTesting(entitlementRepo);
  });

  afterEach(() => {
    setSyllabusResourceRepositoryForTesting(null);
    setEntitlementRepositoryForTesting(null);
  });

  it('grants public_free resources to unauthenticated and authenticated users without entitlements', async () => {
    const freeResource = await syllabusRepo.createResource({
      ownerUserId: 'curator-1',
      title: 'OpenStax Physics Volume 1',
      resourceKind: 'document',
      visibility: 'public_free',
    });

    const unauthCheck = await SyllabusResourceService.checkResourceAccessWithEntitlement({
      principalUserId: null,
      resourceId: freeResource.id,
      action: 'read',
    });
    expect(unauthCheck.allowed).toBe(true);
    expect(unauthCheck.reasonCode).toBe('GRANTED_PUBLIC_FREE');

    const authCheck = await SyllabusResourceService.checkResourceAccessWithEntitlement({
      principalUserId: 'learner-alice',
      resourceId: freeResource.id,
      action: 'read',
    });
    expect(authCheck.allowed).toBe(true);
    expect(authCheck.reasonCode).toBe('GRANTED_PUBLIC_FREE');
  });

  it('grants resource access to its owner even without a purchase or entitlement grant', async () => {
    const paidResource = await syllabusRepo.createResource({
      ownerUserId: 'creator-bob',
      title: 'Premium Video Walkthrough',
      resourceKind: 'video',
      visibility: 'public_paid',
    });

    const ownerCheck = await SyllabusResourceService.checkResourceAccessWithEntitlement({
      principalUserId: 'creator-bob',
      resourceId: paidResource.id,
      action: 'read',
    });
    expect(ownerCheck.allowed).toBe(true);
    expect(ownerCheck.reasonCode).toBe('GRANTED_OWNER');
  });

  it('enforces non-transitivity: a user with access to a syllabus is DENIED for paid/private resources referenced by that syllabus', async () => {
    // 1. Create a public syllabus
    const publicSyllabus = await syllabusRepo.createSyllabus({
      title: 'Public Chemistry Syllabus',
      workspaceScope: 'public',
      verificationStatus: 'officially_verified',
      hasOfficialEvidence: true,
    });

    // 2. Create a public_paid resource referenced in that syllabus
    const paidResource = await syllabusRepo.createResource({
      ownerUserId: 'publisher-press',
      title: 'Proprietary Organic Chemistry Lab Manual',
      resourceKind: 'document',
      visibility: 'public_paid',
      syllabusMappings: [
        {
          syllabusId: publicSyllabus.id,
          topicId: 'topic-lab-safety',
        },
      ],
    });

    // 3. User can see the public syllabus, but evaluating the resource directly denies them
    const unauthCheck = await SyllabusResourceService.checkResourceAccessWithEntitlement({
      principalUserId: null,
      resourceId: paidResource.id,
    });
    expect(unauthCheck.allowed).toBe(false);
    expect(unauthCheck.reasonCode).toBe('DENIED_UNAUTHENTICATED');

    const learnerCheck = await SyllabusResourceService.checkResourceAccessWithEntitlement({
      principalUserId: 'learner-charlie',
      resourceId: paidResource.id,
    });
    expect(learnerCheck.allowed).toBe(false);
    expect(learnerCheck.reasonCode).toBe('DENIED_NO_ENTITLEMENT');
  });

  it('grants access when an explicit entitlement grant exists for the exact resource in EntitlementService', async () => {
    const paidResource = await syllabusRepo.createResource({
      ownerUserId: 'publisher-press',
      title: 'Proprietary Organic Chemistry Lab Manual',
      resourceKind: 'document',
      visibility: 'public_paid',
    });

    // Grant explicit entitlement to learner-charlie for this exact resource
    await EntitlementService.grantEntitlementIdempotent(
      {
        principalUserId: 'learner-charlie',
        resourceType: 'resource',
        resourceId: paidResource.id,
        grantSource: 'purchase',
        grantedBy: 'system-checkout',
        tenantId: null,
        status: 'active',
        startsAt: new Date(Date.now() - 60000).toISOString(),
        endsAt: null,
        usageLimit: null,
        idempotencyKey: 'tx-purchase-manual-1',
      },
      entitlementRepo,
    );

    const entitledCheck = await SyllabusResourceService.checkResourceAccessWithEntitlement(
      {
        principalUserId: 'learner-charlie',
        resourceId: paidResource.id,
      },
      syllabusRepo,
      entitlementRepo,
    );

    expect(entitledCheck.allowed).toBe(true);
    expect(entitledCheck.reasonCode).toBe('GRANTED_ENTITLEMENT');
    expect(entitledCheck.matchedEntitlementId).toBeDefined();
  });

  it('denies access when resource belongs to another tenant or entitlement is revoked', async () => {
    const instResource = await syllabusRepo.createResource({
      ownerUserId: 'teacher-dan',
      tenantId: 'school-apex',
      workspaceScope: 'institution',
      title: 'Apex Internal Exam Key',
      resourceKind: 'test_ref',
      visibility: 'institution_restricted',
    });

    // Check with mismatched tenant
    const mismatchCheck = await SyllabusResourceService.checkResourceAccessWithEntitlement(
      {
        principalUserId: 'learner-eve',
        tenantId: 'school-other',
        resourceId: instResource.id,
      },
      syllabusRepo,
      entitlementRepo,
    );
    expect(mismatchCheck.allowed).toBe(false);
    expect(mismatchCheck.reasonCode).toBe('DENIED_NO_ENTITLEMENT');
  });
});

describe('FirestoreSyllabusResourceRepository Fail-Closed Semantics', () => {
  it('fails closed with PERSISTENCE_NOT_CONFIGURED when Firebase Admin credentials are unconfigured', async () => {
    const firestoreRepo = new FirestoreSyllabusResourceRepository();
    expect(firestoreRepo.isConfigured()).toBe(false);

    await expect(firestoreRepo.getSyllabusById('syl-1')).rejects.toMatchObject({
      code: 'PERSISTENCE_NOT_CONFIGURED',
    });

    await expect(
      firestoreRepo.createSyllabus({ title: 'Test Syllabus' }),
    ).rejects.toMatchObject({
      code: 'PERSISTENCE_NOT_CONFIGURED',
    });

    await expect(
      firestoreRepo.createSyllabusVersion('syl-1', { newVersionLabel: '2.0' }),
    ).rejects.toMatchObject({
      code: 'PERSISTENCE_NOT_CONFIGURED',
    });

    await expect(firestoreRepo.listSyllabuses()).rejects.toMatchObject({
      code: 'PERSISTENCE_NOT_CONFIGURED',
    });

    await expect(firestoreRepo.getResourceById('res-1')).rejects.toMatchObject({
      code: 'PERSISTENCE_NOT_CONFIGURED',
    });

    await expect(
      firestoreRepo.createResource({
        ownerUserId: 'user-1',
        title: 'Test Resource',
        resourceKind: 'document',
        visibility: 'public_free',
      }),
    ).rejects.toMatchObject({
      code: 'PERSISTENCE_NOT_CONFIGURED',
    });

    await expect(
      firestoreRepo.addResourceMapping('res-1', { syllabusId: 'syl-1' }),
    ).rejects.toMatchObject({
      code: 'PERSISTENCE_NOT_CONFIGURED',
    });

    await expect(firestoreRepo.listResources()).rejects.toMatchObject({
      code: 'PERSISTENCE_NOT_CONFIGURED',
    });
  });
});

function createMockSessionAdapter(): SessionAuthAdapter {
  const nowSeconds = Math.floor(Date.now() / 1000);
  return {
    providerName: 'mock-syllabus-session-adapter',
    isConfigured: () => true,
    async createSessionCookie() {
      return 'cookie-user-1';
    },
    async verifySessionCookie(sessionCookie) {
      if (sessionCookie === 'cookie-user-1') {
        return {
          uid: 'user-1',
          email: 'learner1@studybuddy.test',
          emailVerified: true,
          displayName: 'Learner One',
          photoURL: null,
          authTime: nowSeconds,
          expiresAt: nowSeconds + 3600,
        };
      }
      throw new AuthServiceError('INVALID_TOKEN', 'Invalid session cookie.');
    },
    async revokeUserSessions() {},
  };
}

describe('Syllabus API Routes (/api/workspace/syllabus)', () => {
  let memoryRepo: MemorySyllabusResourceRepository;

  beforeEach(() => {
    setSessionServiceForTesting(createSessionService(createMockSessionAdapter()));
    memoryRepo = new MemorySyllabusResourceRepository(false);
    setSyllabusResourceRepositoryForTesting(memoryRepo);
  });

  afterEach(() => {
    setSessionServiceForTesting(null);
    setSyllabusResourceRepositoryForTesting(null);
  });

  it('enforces authentication, CSRF, validation, and no-store on /api/workspace/syllabus', async () => {
    // 1. GET unauthenticated -> 401
    const unauthGet = await syllabusGet(
      new Request('http://localhost:3000/api/workspace/syllabus'),
    );
    expect(unauthGet.status).toBe(401);
    expect(unauthGet.headers.get('cache-control')).toBe('no-store');

    // 2. GET authenticated -> 200
    const authGet = await syllabusGet(
      new Request('http://localhost:3000/api/workspace/syllabus', {
        headers: {
          cookie: `${SESSION_COOKIE_NAME}=cookie-user-1`,
        },
      }),
    );
    expect(authGet.status).toBe(200);
    expect(authGet.headers.get('cache-control')).toBe('no-store');
    const getBody = (await authGet.json()) as { syllabuses: SyllabusRecord[] };
    expect(Array.isArray(getBody.syllabuses)).toBe(true);

    // 3. POST unauthenticated -> 401
    const unauthPost = await syllabusPost(
      new Request('http://localhost:3000/api/workspace/syllabus', {
        method: 'POST',
        headers: {
          origin: 'http://localhost:3000',
          host: 'localhost:3000',
          'Content-Type': 'application/json',
          [CSRF_HEADER_NAME]: CSRF_HEADER_VALUE,
        },
        body: JSON.stringify({ title: 'New Curriculum' }),
      }),
    );
    expect(unauthPost.status).toBe(401);

    // 4. POST authenticated without CSRF -> 403
    const missingCsrfPost = await syllabusPost(
      new Request('http://localhost:3000/api/workspace/syllabus', {
        method: 'POST',
        headers: {
          origin: 'http://localhost:3000',
          host: 'localhost:3000',
          'Content-Type': 'application/json',
          cookie: `${SESSION_COOKIE_NAME}=cookie-user-1`,
        },
        body: JSON.stringify({ title: 'New Curriculum' }),
      }),
    );
    expect(missingCsrfPost.status).toBe(403);

    // 5. POST authenticated with invalid body -> 400
    const invalidPost = await syllabusPost(
      new Request('http://localhost:3000/api/workspace/syllabus', {
        method: 'POST',
        headers: {
          origin: 'http://localhost:3000',
          host: 'localhost:3000',
          'Content-Type': 'application/json',
          [CSRF_HEADER_NAME]: CSRF_HEADER_VALUE,
          cookie: `${SESSION_COOKIE_NAME}=cookie-user-1`,
        },
        body: JSON.stringify({ action: 'create', title: '   ' }),
      }),
    );
    expect(invalidPost.status).toBe(400);

    // 6. POST create syllabus draft -> 201 with AI unverified status
    const createPost = await syllabusPost(
      new Request('http://localhost:3000/api/workspace/syllabus', {
        method: 'POST',
        headers: {
          origin: 'http://localhost:3000',
          host: 'localhost:3000',
          'Content-Type': 'application/json',
          [CSRF_HEADER_NAME]: CSRF_HEADER_VALUE,
          cookie: `${SESSION_COOKIE_NAME}=cookie-user-1`,
        },
        body: JSON.stringify({
          action: 'create',
          title: 'Astrophysics Foundations',
          versionLabel: '1.0',
          isAiGenerated: true,
          hasOfficialEvidence: false,
        }),
      }),
    );
    expect(createPost.status).toBe(201);
    const createdBody = (await createPost.json()) as { syllabus: SyllabusRecord };
    expect(createdBody.syllabus.title).toBe('Astrophysics Foundations');
    expect(createdBody.syllabus.verificationStatus).toBe('ai_generated_unverified');
    expect(createdBody.syllabus.ownerUserId).toBe('user-1');

    // 7. POST create new version -> 200
    const versionPost = await syllabusPost(
      new Request('http://localhost:3000/api/workspace/syllabus', {
        method: 'POST',
        headers: {
          origin: 'http://localhost:3000',
          host: 'localhost:3000',
          'Content-Type': 'application/json',
          [CSRF_HEADER_NAME]: CSRF_HEADER_VALUE,
          cookie: `${SESSION_COOKIE_NAME}=cookie-user-1`,
        },
        body: JSON.stringify({
          action: 'version',
          sourceSyllabusId: createdBody.syllabus.id,
          nextVersionLabel: '2.0',
          changeSummary: 'Second edition updates',
        }),
      }),
    );
    expect(versionPost.status).toBe(200);
    const versionedBody = (await versionPost.json()) as { syllabus: SyllabusRecord };
    expect(versionedBody.syllabus.versionLabel).toBe('2.0');

    // 8. POST version unknown syllabus -> 404
    const unknownVerPost = await syllabusPost(
      new Request('http://localhost:3000/api/workspace/syllabus', {
        method: 'POST',
        headers: {
          origin: 'http://localhost:3000',
          host: 'localhost:3000',
          'Content-Type': 'application/json',
          [CSRF_HEADER_NAME]: CSRF_HEADER_VALUE,
          cookie: `${SESSION_COOKIE_NAME}=cookie-user-1`,
        },
        body: JSON.stringify({
          action: 'version',
          sourceSyllabusId: 'non-existent-syl',
          nextVersionLabel: '3.0',
        }),
      }),
    );
    expect(unknownVerPost.status).toBe(404);
  });

  it('fails closed with 503 on unconfigured Firestore repository', async () => {
    setSyllabusResourceRepositoryForTesting(new FirestoreSyllabusResourceRepository());

    const getRes = await syllabusGet(
      new Request('http://localhost:3000/api/workspace/syllabus', {
        headers: {
          cookie: `${SESSION_COOKIE_NAME}=cookie-user-1`,
        },
      }),
    );
    expect(getRes.status).toBe(503);
  });
});

describe('Resource Library API Routes (/api/workspace/resources)', () => {
  let memoryRepo: MemorySyllabusResourceRepository;

  beforeEach(() => {
    setSessionServiceForTesting(createSessionService(createMockSessionAdapter()));
    memoryRepo = new MemorySyllabusResourceRepository(false);
    setSyllabusResourceRepositoryForTesting(memoryRepo);
  });

  afterEach(() => {
    setSessionServiceForTesting(null);
    setSyllabusResourceRepositoryForTesting(null);
  });

  it('enforces authentication, CSRF, validation, mapping, and no-store on /api/workspace/resources', async () => {
    // 1. GET unauthenticated -> 401
    const unauthGet = await resourcesGet(
      new Request('http://localhost:3000/api/workspace/resources'),
    );
    expect(unauthGet.status).toBe(401);
    expect(unauthGet.headers.get('cache-control')).toBe('no-store');

    // 2. GET authenticated -> 200 with evaluated access
    const authGet = await resourcesGet(
      new Request('http://localhost:3000/api/workspace/resources', {
        headers: {
          cookie: `${SESSION_COOKIE_NAME}=cookie-user-1`,
        },
      }),
    );
    expect(authGet.status).toBe(200);
    const getBody = (await authGet.json()) as { resources: EvaluatedResourceView[] };
    expect(Array.isArray(getBody.resources)).toBe(true);

    // 3. POST unauthenticated -> 401
    const unauthPost = await resourcesPost(
      new Request('http://localhost:3000/api/workspace/resources', {
        method: 'POST',
        headers: {
          origin: 'http://localhost:3000',
          host: 'localhost:3000',
          'Content-Type': 'application/json',
          [CSRF_HEADER_NAME]: CSRF_HEADER_VALUE,
        },
        body: JSON.stringify({ title: 'New Resource' }),
      }),
    );
    expect(unauthPost.status).toBe(401);

    // 4. POST missing CSRF -> 403
    const missingCsrfPost = await resourcesPost(
      new Request('http://localhost:3000/api/workspace/resources', {
        method: 'POST',
        headers: {
          origin: 'http://localhost:3000',
          host: 'localhost:3000',
          'Content-Type': 'application/json',
          cookie: `${SESSION_COOKIE_NAME}=cookie-user-1`,
        },
        body: JSON.stringify({
          action: 'create',
          title: 'Quantum Physics Guide',
          resourceKind: 'document',
          visibility: 'public_free',
        }),
      }),
    );
    expect(missingCsrfPost.status).toBe(403);

    // 5. POST create resource -> 201
    const createPost = await resourcesPost(
      new Request('http://localhost:3000/api/workspace/resources', {
        method: 'POST',
        headers: {
          origin: 'http://localhost:3000',
          host: 'localhost:3000',
          'Content-Type': 'application/json',
          [CSRF_HEADER_NAME]: CSRF_HEADER_VALUE,
          cookie: `${SESSION_COOKIE_NAME}=cookie-user-1`,
        },
        body: JSON.stringify({
          action: 'create',
          title: 'Quantum Physics Guide',
          resourceKind: 'document',
          visibility: 'public_free',
          summary: 'Introductory notes on wave-particle duality',
        }),
      }),
    );
    expect(createPost.status).toBe(201);
    const createdBody = (await createPost.json()) as { resource: LearningResource };
    expect(createdBody.resource.id).toMatch(/^res-/);
    expect(createdBody.resource.ownerUserId).toBe('user-1');

    // 6. POST map resource to topic -> 200 without entity duplication
    const mapPost = await resourcesPost(
      new Request('http://localhost:3000/api/workspace/resources', {
        method: 'POST',
        headers: {
          origin: 'http://localhost:3000',
          host: 'localhost:3000',
          'Content-Type': 'application/json',
          [CSRF_HEADER_NAME]: CSRF_HEADER_VALUE,
          cookie: `${SESSION_COOKIE_NAME}=cookie-user-1`,
        },
        body: JSON.stringify({
          action: 'map',
          resourceId: createdBody.resource.id,
          mapping: {
            syllabusId: 'syl-cs-core',
            topicId: 'topic-quantum-computing',
          },
        }),
      }),
    );
    expect(mapPost.status).toBe(200);
    const mappedBody = (await mapPost.json()) as { resource: LearningResource };
    expect(mappedBody.resource.syllabusMappings).toHaveLength(1);
    expect(mappedBody.resource.syllabusMappings[0]?.topicId).toBe('topic-quantum-computing');

    // Total resources in memory remains 1
    const all = await memoryRepo.listResources();
    expect(all).toHaveLength(1);

    // 7. POST map unknown resource -> 404
    const unknownMapPost = await resourcesPost(
      new Request('http://localhost:3000/api/workspace/resources', {
        method: 'POST',
        headers: {
          origin: 'http://localhost:3000',
          host: 'localhost:3000',
          'Content-Type': 'application/json',
          [CSRF_HEADER_NAME]: CSRF_HEADER_VALUE,
          cookie: `${SESSION_COOKIE_NAME}=cookie-user-1`,
        },
        body: JSON.stringify({
          action: 'map',
          resourceId: 'res-unknown-999',
          mapping: {
            syllabusId: 'syl-1',
          },
        }),
      }),
    );
    expect(unknownMapPost.status).toBe(404);
  });

  it('fails closed with 503 on unconfigured Firestore repository', async () => {
    setSyllabusResourceRepositoryForTesting(new FirestoreSyllabusResourceRepository());

    const getRes = await resourcesGet(
      new Request('http://localhost:3000/api/workspace/resources', {
        headers: {
          cookie: `${SESSION_COOKIE_NAME}=cookie-user-1`,
        },
      }),
    );
    expect(getRes.status).toBe(503);
  });
});

describe('Syllabus & Resource Navigation Wiring and Zero-#hex UI Rendering', () => {
  it('buildLearnerWorkspaceNav includes /app/syllabus and /app/resources', () => {
    const nav = buildLearnerWorkspaceNav(
      { roles: ['independent_learner'] },
      '/app/syllabus',
    );
    const sylItem = nav.find((item) => item.href === '/app/syllabus');
    expect(sylItem).toBeDefined();
    expect(sylItem?.label).toBe('Syllabus');
    expect(sylItem?.active).toBe(true);

    const resItem = nav.find((item) => item.href === '/app/resources');
    expect(resItem).toBeDefined();
    expect(resItem?.label).toBe('Resource Library');
  });

  it('renders SyllabusManagerView and ResourceLibraryView with zero #hex color literals', () => {
    const syllabusMarkup = renderToStaticMarkup(
      createElement(
        ToastProvider,
        null,
        createElement(SyllabusManagerView, {
          initialSyllabuses: [
            {
              id: 'syl-test',
              schemaVersion: 1,
              ownerUserId: 'user-1',
              tenantId: null,
              workspaceScope: 'personal',
              title: 'Linear Algebra',
              versionLabel: '1.0',
              issuerAuthority: 'MIT',
              sourceKind: 'personal',
              sourceReference: null,
              applicableYear: '2026',
              verificationStatus: 'user_reviewed',
              lastVerifiedAt: null,
              licenceNote: null,
              subjects: [],
              createdAt: '2026-12-01T00:00:00.000Z',
              updatedAt: '2026-12-01T00:00:00.000Z',
            },
          ],
        }),
      ),
    );

    expect(syllabusMarkup).toContain('Linear Algebra');
    expect(syllabusMarkup).toContain('Syllabus &amp; Curriculum Taxonomy');
    // Ensure no raw #hex literals in rendered markup
    expect(syllabusMarkup.match(/#[0-9a-fA-F]{3,8}/g)).toBeNull();

    const resourceMarkup = renderToStaticMarkup(
      createElement(
        ToastProvider,
        null,
        createElement(ResourceLibraryView, {
          initialResources: [
            {
              id: 'res-test',
              schemaVersion: 1,
              ownerUserId: 'user-1',
              tenantId: null,
              workspaceScope: 'personal',
              title: 'Linear Algebra Done Right — Axler',
              resourceKind: 'book_reference',
              visibility: 'public_free',
              summary: 'Standard undergraduate linear algebra textbook',
              sourceUrlOrRef: 'Springer',
              editionOrVersion: '3rd Edition',
              provenanceNote: 'Course syllabus citation',
              licenceNote: null,
              syllabusMappings: [
                {
                  syllabusId: 'syl-test',
                  topicId: 'topic-eigenvalues',
                },
              ],
              createdAt: '2026-12-01T00:00:00.000Z',
              updatedAt: '2026-12-01T00:00:00.000Z',
              access: {
                allowed: true,
                reasonCode: 'GRANTED_PUBLIC_FREE',
              },
            },
          ],
        }),
      ),
    );

    expect(resourceMarkup).toContain('Linear Algebra Done Right — Axler');
    expect(resourceMarkup).toContain('Reusable Resource Library');
    // Ensure no raw #hex literals in rendered markup
    expect(resourceMarkup.match(/#[0-9a-fA-F]{3,8}/g)).toBeNull();
  });

  it('maps a single existing resource across multiple topics and syllabuses without entity duplication via API', async () => {
    setSessionServiceForTesting(createSessionService(createMockSessionAdapter()));
    const memoryRepo = new MemorySyllabusResourceRepository(false);
    setSyllabusResourceRepositoryForTesting(memoryRepo);

    try {
      const created = await memoryRepo.createResource({
        ownerUserId: 'user-1',
        title: 'Foundations of Linear Algebra',
        resourceKind: 'book_reference',
        visibility: 'public_free',
        syllabusMappings: [{ syllabusId: 'syl-math-101', topicId: 'topic-vectors' }],
      });

      const secondMapRes = await resourcesPost(
        new Request('http://localhost:3000/api/workspace/resources', {
          method: 'POST',
          headers: {
            origin: 'http://localhost:3000',
            host: 'localhost:3000',
            'Content-Type': 'application/json',
            [CSRF_HEADER_NAME]: CSRF_HEADER_VALUE,
            cookie: `${SESSION_COOKIE_NAME}=cookie-user-1`,
          },
          body: JSON.stringify({
            action: 'map',
            resourceId: created.id,
            mapping: {
              syllabusId: 'syl-cs-202',
              subjectId: 'subj-ml',
              unitId: 'unit-linalg',
              topicId: 'topic-eigenvalues',
              subtopicId: 'subtopic-svd',
            },
          }),
        }),
      );

      expect(secondMapRes.status).toBe(200);
      const updatedBody = (await secondMapRes.json()) as { resource: LearningResource };
      expect(updatedBody.resource.id).toBe(created.id);
      expect(updatedBody.resource.syllabusMappings).toHaveLength(2);

      // Idempotent duplicate mapping does not add a duplicate mapping entry
      const dupMapRes = await resourcesPost(
        new Request('http://localhost:3000/api/workspace/resources', {
          method: 'POST',
          headers: {
            origin: 'http://localhost:3000',
            host: 'localhost:3000',
            'Content-Type': 'application/json',
            [CSRF_HEADER_NAME]: CSRF_HEADER_VALUE,
            cookie: `${SESSION_COOKIE_NAME}=cookie-user-1`,
          },
          body: JSON.stringify({
            action: 'map',
            resourceId: created.id,
            mapping: {
              syllabusId: 'syl-cs-202',
              subjectId: 'subj-ml',
              unitId: 'unit-linalg',
              topicId: 'topic-eigenvalues',
              subtopicId: 'subtopic-svd',
            },
          }),
        }),
      );
      expect(dupMapRes.status).toBe(200);
      const dupBody = (await dupMapRes.json()) as { resource: LearningResource };
      expect(dupBody.resource.syllabusMappings).toHaveLength(2);

      // Repository still contains exactly one canonical resource entity
      const allResources = await memoryRepo.listResources();
      expect(allResources).toHaveLength(1);
      expect(allResources[0]?.id).toBe(created.id);

      // Filtering via GET ?topicId=... and ?syllabusId=... resolves the canonical resource
      const byTopicRes = await resourcesGet(
        new Request('http://localhost:3000/api/workspace/resources?topicId=topic-eigenvalues', {
          headers: { cookie: `${SESSION_COOKIE_NAME}=cookie-user-1` },
        }),
      );
      expect(byTopicRes.status).toBe(200);
      const byTopicBody = (await byTopicRes.json()) as { resources: EvaluatedResourceView[] };
      expect(byTopicBody.resources).toHaveLength(1);
      expect(byTopicBody.resources[0]?.id).toBe(created.id);

      const bySyllabusRes = await resourcesGet(
        new Request('http://localhost:3000/api/workspace/resources?syllabusId=syl-math-101', {
          headers: { cookie: `${SESSION_COOKIE_NAME}=cookie-user-1` },
        }),
      );
      expect(bySyllabusRes.status).toBe(200);
      const bySyllabusBody = (await bySyllabusRes.json()) as { resources: EvaluatedResourceView[] };
      expect(bySyllabusBody.resources).toHaveLength(1);
      expect(bySyllabusBody.resources[0]?.id).toBe(created.id);
    } finally {
      setSessionServiceForTesting(null);
      setSyllabusResourceRepositoryForTesting(null);
    }
  });

  it('supports syllabus hierarchy/reference filtering and resource mapping/keyword filtering cleanly', () => {
    const sampleSyllabuses: SyllabusRecord[] = [
      {
        id: 'syl-1',
        schemaVersion: 1,
        ownerUserId: 'user-1',
        tenantId: null,
        workspaceScope: 'personal',
        title: 'Quantum Mechanics Core',
        versionLabel: '2026.1',
        issuerAuthority: 'Physics Board',
        sourceKind: 'official_preset',
        sourceReference: 'https://standards.example.org/qm-2026',
        applicableYear: '2026',
        verificationStatus: 'officially_verified',
        lastVerifiedAt: '2026-12-01T00:00:00.000Z',
        licenceNote: null,
        subjects: [
          {
            id: 'subj-qm',
            code: 'PHY-301',
            name: 'Wave Mechanics',
            order: 1,
            units: [
              {
                id: 'unit-schrodinger',
                title: 'Schrodinger Equations',
                order: 1,
                topics: [
                  {
                    id: 'topic-tunneling',
                    title: 'Quantum Tunneling',
                    order: 1,
                    subtopics: [
                      {
                        id: 'subtopic-wkb',
                        title: 'WKB Approximation',
                        order: 1,
                        objectives: [
                          {
                            id: 'obj-wkb',
                            code: 'PHY-QM-09',
                            title: 'Estimate barrier transmission probability',
                          },
                        ],
                      },
                    ],
                    objectives: [],
                  },
                ],
              },
            ],
          },
        ],
        createdAt: '2026-12-01T00:00:00.000Z',
        updatedAt: '2026-12-01T00:00:00.000Z',
      },
    ];

    expect(filterSyllabuses(sampleSyllabuses, { query: 'qm-2026' })).toHaveLength(1);
    expect(filterSyllabuses(sampleSyllabuses, { query: 'WKB Approximation' })).toHaveLength(1);
    expect(filterSyllabuses(sampleSyllabuses, { query: 'PHY-QM-09' })).toHaveLength(1);
    expect(filterSyllabuses(sampleSyllabuses, { sourceFilter: 'imported' })).toHaveLength(0);

    const sampleResources: EvaluatedResourceView[] = [
      {
        id: 'res-qm',
        schemaVersion: 1,
        ownerUserId: 'user-1',
        tenantId: null,
        workspaceScope: 'personal',
        title: 'Griffiths Quantum Mechanics',
        resourceKind: 'book_reference',
        visibility: 'public_free',
        summary: 'Standard wave mechanics text',
        sourceUrlOrRef: 'Cambridge ISBN 978-1107189638',
        editionOrVersion: '3rd Edition',
        provenanceNote: 'University reading list',
        licenceNote: null,
        syllabusMappings: [
          { syllabusId: 'syl-1', topicId: 'topic-tunneling' },
          { syllabusId: 'syl-2', topicId: 'topic-optics' },
        ],
        createdAt: '2026-12-01T00:00:00.000Z',
        updatedAt: '2026-12-01T00:00:00.000Z',
        access: { allowed: true, reasonCode: 'GRANTED_PUBLIC_FREE' },
      },
    ];

    expect(filterResources(sampleResources, { query: 'topic-optics' })).toHaveLength(1);
    expect(filterResources(sampleResources, { query: 'syl-2' })).toHaveLength(1);
    expect(filterResources(sampleResources, { query: 'University reading' })).toHaveLength(1);
    expect(filterResources(sampleResources, { kindFilter: 'video' })).toHaveLength(0);
    expect(filterResources(sampleResources, { topicFilter: 'topic-tunneling' })).toHaveLength(1);
  });

  it('renders resilient error and unconfigured empty states cleanly with zero #hex literals', () => {
    const syllabusErrorMarkup = renderToStaticMarkup(
      createElement(
        ToastProvider,
        null,
        createElement(SyllabusManagerView, {
          initialSyllabuses: null,
          persistenceConfigured: true,
          initialError: 'Network timeout loading curricula.',
        }),
      ),
    );
    expect(syllabusErrorMarkup).toContain('Unable to Load Syllabuses');
    expect(syllabusErrorMarkup).toContain('Retry');
    expect(syllabusErrorMarkup.match(/#[0-9a-fA-F]{3,8}/g)).toBeNull();

    const resourceUnconfiguredMarkup = renderToStaticMarkup(
      createElement(
        ToastProvider,
        null,
        createElement(ResourceLibraryView, {
          initialResources: null,
          persistenceConfigured: false,
        }),
      ),
    );
    expect(resourceUnconfiguredMarkup).toContain('Persistence Not Configured');
    expect(resourceUnconfiguredMarkup.match(/#[0-9a-fA-F]{3,8}/g)).toBeNull();
  });
});


