import fs from 'node:fs';
import path from 'node:path';
import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import {
  GET as promptStudioGet,
  POST as promptStudioPost,
} from '@/app/api/workspace/prompt-studio/route';
import {
  GET as importsGet,
  POST as importsPost,
} from '@/app/api/workspace/imports/route';
import { buildLearnerWorkspaceNav } from '@/components/layout/AppShell';
import { ToastProvider } from '@/components/ui/Toast';
import { ImportCentreView } from '@/components/workspace/ImportCentreView';
import { PromptStudioView } from '@/components/workspace/PromptStudioView';
import { PROMPT_STUDIO_GUIDANCE_LIBRARY } from '@/components/workspace/promptStudioClientTypes';
import { AuthServiceError, type SessionAuthAdapter } from '@/server/auth/provider';
import {
  SESSION_COOKIE_NAME,
  createSessionService,
  setSessionServiceForTesting,
} from '@/server/auth/session-service';
import { CSRF_HEADER_NAME, CSRF_HEADER_VALUE } from '@/server/security/csrf';
import { setAuditRepositoryForTesting } from '@/server/audit/audit-service';
import { MemoryAuditRepository } from '@/server/audit/memory-audit-repository';
import { setLearnerWorkspaceRepositoryForTesting } from '@/server/learner-workspace/learner-workspace-service';
import { MemoryLearnerWorkspaceRepository } from '@/server/learner-workspace/memory-learner-workspace-repository';
import { setSyllabusResourceRepositoryForTesting } from '@/server/syllabus-resources/syllabus-resource-service';
import { MemorySyllabusResourceRepository } from '@/server/syllabus-resources/memory-syllabus-resource-repository';
import { buildExternalAiPrompt } from '@/server/prompt-studio/prompt-builder';
import { validateImportPayload } from '@/server/prompt-studio/import-pipeline';
import { MemoryImportRepository } from '@/server/prompt-studio/memory-import-repository';
import { FirestoreImportRepository } from '@/server/prompt-studio/firestore-import-repository';
import {
  PromptImportService,
  approveDraftImport,
  listImportJobsForOwner,
  materializeApprovedImportDraft,
  setImportRepositoryForTesting,
  stageImportDraft,
} from '@/server/prompt-studio/import-service';
import {
  PromptImportRepositoryError,
  assertValidImportJobId,
  type PromptTaskKind,
} from '@/server/prompt-studio/types';

describe('Prompt Studio — Zero-Credit External AI Prompt Generator', () => {
  it('generates structured prompts across all supported task kinds with zero credits consumed', () => {
    const taskKinds: PromptTaskKind[] = [
      'syllabus_extraction',
      'syllabus_hierarchy',
      'book_toc_extraction',
      'book_syllabus_mapping',
      'study_plan_generation',
      'resource_mapping',
      'batch_continuation',
    ];

    for (const taskKind of taskKinds) {
      const spec = buildExternalAiPrompt({
        taskKind,
        subject: 'Physics',
        examination: 'A-Level',
        syllabusTitle: 'Cambridge Physics 9702',
        bookTitle: 'University Physics',
        bookEdition: '15th Edition',
        chapterRange: 'Chapters 1-3',
        sourceNotes: 'Mechanics and kinematics outline',
        batchSize: 15,
        continuationHint: 'Chapter 3 Section 3.4',
      });

      expect(spec.taskKind).toBe(taskKind);
      expect(spec.creditsConsumed).toBe(0);
      expect(spec.zeroCreditExternalAi).toBe(true);
      expect(spec.expectedSchemaVersion).toBe('1.0.0');
      expect(spec.guidanceChecklist.length).toBeGreaterThanOrEqual(3);
      expect(spec.promptText).toContain('"schema_version": "1.0.0"');
      expect(spec.promptText).toContain('Do NOT invent official syllabus points');
      expect(spec.promptText).toContain('Generate at most 15 items in this response.');
      expect(spec.promptText).toContain('Resume strictly after: Chapter 3 Section 3.4.');
      expect(spec.promptText).toContain('Never claim "officially_verified"');
    }
  });

  it('embeds draft-only and no-auto-schedule rules for study_plan_generation', () => {
    const spec = buildExternalAiPrompt({
      taskKind: 'study_plan_generation',
      subject: 'Mathematics',
    });

    expect(spec.promptText).toContain('"artifact_type": "study_plan"');
    expect(spec.promptText).toContain('"status": "draft"');
    expect(spec.promptText).toContain('"auto_schedule": false');
  });
});

describe('JSON Import Centre — Versioned Schemas under docs/schemas/', () => {
  it('ships valid JSON Schema 2020-12 files pinned to schema_version 1.0.0 with additionalProperties preserved', () => {
    const schemaFiles = [
      'docs/schemas/syllabus/syllabus-import.v1.schema.json',
      'docs/schemas/syllabus/book-syllabus-mapping.v1.schema.json',
      'docs/schemas/resource-manifest/resource-manifest.v1.schema.json',
      'docs/schemas/study-plan/study-plan-draft.v1.schema.json',
    ];

    for (const relPath of schemaFiles) {
      const fullPath = path.join(process.cwd(), relPath);
      expect(fs.existsSync(fullPath)).toBe(true);
      const parsed = JSON.parse(fs.readFileSync(fullPath, 'utf8')) as {
        $schema?: string;
        additionalProperties?: boolean;
        properties?: {
          schema_version?: { const?: string };
          artifact_type?: { const?: string };
        };
      };

      expect(parsed.$schema).toContain('2020-12');
      expect(parsed.additionalProperties).toBe(true);
      expect(parsed.properties?.schema_version?.const).toBe('1.0.0');
      expect(typeof parsed.properties?.artifact_type?.const).toBe('string');
    }
  });
});

describe('JSON Import Centre — Multi-Stage Validation Pipeline', () => {
  it('accepts valid syllabus, book_syllabus_mapping, resource_manifest, and study_plan drafts', () => {
    const syllabusReport = validateImportPayload(
      JSON.stringify({
        schema_version: '1.0.0',
        artifact_type: 'syllabus',
        title: 'Organic Chemistry Core',
        metadata: {
          ai_generated: true,
          official_evidence_verified: false,
          verification_status: 'ai_generated_unverified',
        },
        subjects: [
          {
            name: 'Chemistry',
            units: [{ title: 'Alkanes and Alkenes' }],
          },
        ],
      }),
      'syllabus',
    );
    expect(syllabusReport.valid).toBe(true);
    expect(syllabusReport.errorsCount).toBe(0);
    expect(syllabusReport.previewSummary).toEqual({
      title: 'Organic Chemistry Core',
      itemCount: 1,
      draftOnly: true,
      requiresApproval: true,
    });

    const mappingReport = validateImportPayload(
      JSON.stringify({
        schema_version: '1.0.0',
        artifact_type: 'book_syllabus_mapping',
        metadata: { book_title: 'Clayden Organic Chemistry' },
        mappings: [
          {
            syllabus_topic: 'Nucleophilic Substitution',
            book_chapter: 'Chapter 15',
            chapter_title: 'Nucleophilic substitution at saturated carbon',
            page_reference: null,
            verification_status: 'requires_review',
          },
        ],
      }),
      'book_syllabus_mapping',
    );
    expect(mappingReport.valid).toBe(true);
    expect(mappingReport.previewSummary.itemCount).toBe(1);

    const resourceReport = validateImportPayload(
      JSON.stringify({
        schema_version: '1.0.0',
        artifact_type: 'resource_manifest',
        metadata: { title: 'Chemistry Pack' },
        resources: [
          {
            title: 'Reaction Mechanisms Sheet',
            resource_kind: 'document',
            media_filename: 'mechanisms-v1.pdf',
            syllabus_mappings: [{ syllabus_id: 'syl-chem-1', topic_id: 'top-1' }],
          },
        ],
      }),
      'resource_manifest',
    );
    expect(resourceReport.valid).toBe(true);

    const planReport = validateImportPayload(
      JSON.stringify({
        schema_version: '1.0.0',
        artifact_type: 'study_plan',
        title: '6-Week Chemistry Plan',
        status: 'draft',
        auto_schedule: false,
        sessions: [
          {
            title: 'Review Alkanes',
            day_offset: 0,
            estimated_minutes: 45,
          },
        ],
      }),
      'study_plan',
    );
    expect(planReport.valid).toBe(true);
    expect(planReport.previewSummary.draftOnly).toBe(true);
    expect(planReport.previewSummary.requiresApproval).toBe(true);
  });

  it('rejects empty, invalid syntax, non-object roots, and unsupported schema versions', () => {
    const empty = validateImportPayload('   ');
    expect(empty.valid).toBe(false);
    expect(empty.issues[0]?.code).toBe('EMPTY_INPUT');

    const badJson = validateImportPayload('{ "schema_version": "1.0.0", ');
    expect(badJson.valid).toBe(false);
    expect(badJson.issues[0]?.stage).toBe('syntax');
    expect(badJson.issues[0]?.code).toBe('INVALID_JSON_SYNTAX');

    const arrayRoot = validateImportPayload('[]');
    expect(arrayRoot.valid).toBe(false);
    expect(arrayRoot.issues[0]?.code).toBe('ROOT_MUST_BE_OBJECT');

    const oldVersion = validateImportPayload(
      JSON.stringify({
        schema_version: '0.9.0',
        artifact_type: 'syllabus',
        title: 'Legacy',
        subjects: [{ name: 'Math' }],
      }),
    );
    expect(oldVersion.valid).toBe(false);
    expect(oldVersion.issues.some((i) => i.code === 'UNSUPPORTED_SCHEMA_VERSION')).toBe(true);

    const wrongKind = validateImportPayload(
      JSON.stringify({
        schema_version: '1.0.0',
        artifact_type: 'resource_manifest',
        resources: [{ title: 'Notes', resource_kind: 'guide' }],
      }),
      'syllabus',
    );
    expect(wrongKind.valid).toBe(false);
    expect(wrongKind.issues.some((i) => i.code === 'ARTIFACT_TYPE_MISMATCH')).toBe(true);
  });

  it('detects duplicate subjects, mappings, resources, and study plan sessions', () => {
    const dupSubject = validateImportPayload(
      JSON.stringify({
        schema_version: '1.0.0',
        artifact_type: 'syllabus',
        title: 'Biology',
        subjects: [{ name: 'Genetics' }, { name: 'genetics' }],
      }),
    );
    expect(dupSubject.valid).toBe(false);
    expect(dupSubject.issues.some((i) => i.code === 'DUPLICATE_SUBJECT')).toBe(true);

    const dupMapping = validateImportPayload(
      JSON.stringify({
        schema_version: '1.0.0',
        artifact_type: 'book_syllabus_mapping',
        metadata: { book_title: 'Campbell' },
        mappings: [
          { syllabus_topic: 'DNA', book_chapter: 'Ch 16', chapter_title: 'Molecular Basis' },
          { syllabus_topic: 'dna', book_chapter: 'ch 16', chapter_title: 'Duplicate Entry' },
        ],
      }),
    );
    expect(dupMapping.valid).toBe(false);
    expect(dupMapping.issues.some((i) => i.code === 'DUPLICATE_MAPPING')).toBe(true);

    const dupResource = validateImportPayload(
      JSON.stringify({
        schema_version: '1.0.0',
        artifact_type: 'resource_manifest',
        resources: [
          { title: 'Formula Sheet', resource_kind: 'guide' },
          { title: 'formula sheet', resource_kind: 'document' },
        ],
      }),
    );
    expect(dupResource.valid).toBe(false);
    expect(dupResource.issues.some((i) => i.code === 'DUPLICATE_RESOURCE')).toBe(true);

    const dupSession = validateImportPayload(
      JSON.stringify({
        schema_version: '1.0.0',
        artifact_type: 'study_plan',
        title: 'Sprint Plan',
        status: 'draft',
        sessions: [
          { title: 'Topic A', day_offset: 1, estimated_minutes: 30 },
          { title: 'topic a', day_offset: 1, estimated_minutes: 45 },
        ],
      }),
    );
    expect(dupSession.valid).toBe(false);
    expect(dupSession.issues.some((i) => i.code === 'DUPLICATE_PLAN_SESSION')).toBe(true);
  });

  it('enforces study plan draft-only & no-auto-schedule rules, anti-official AI claims, and no embedded base64', () => {
    const publishedPlan = validateImportPayload(
      JSON.stringify({
        schema_version: '1.0.0',
        artifact_type: 'study_plan',
        title: 'Auto Plan',
        status: 'published',
        auto_schedule: true,
        sessions: [{ title: 'Session 1', estimated_minutes: 900 }],
      }),
    );
    expect(publishedPlan.valid).toBe(false);
    expect(publishedPlan.issues.some((i) => i.code === 'STUDY_PLAN_MUST_BE_DRAFT')).toBe(true);
    expect(publishedPlan.issues.some((i) => i.code === 'AUTO_SCHEDULE_FORBIDDEN')).toBe(true);
    expect(publishedPlan.issues.some((i) => i.code === 'INVALID_SESSION_DURATION')).toBe(true);

    const fakeOfficialSyllabus = validateImportPayload(
      JSON.stringify({
        schema_version: '1.0.0',
        artifact_type: 'syllabus',
        title: 'Claimed Official',
        metadata: {
          ai_generated: true,
          official_evidence_verified: false,
          verification_status: 'officially_verified',
        },
        subjects: [{ name: 'History' }],
      }),
    );
    expect(fakeOfficialSyllabus.valid).toBe(false);
    expect(fakeOfficialSyllabus.issues.some((i) => i.code === 'UNVERIFIED_OFFICIAL_CLAIM')).toBe(
      true,
    );

    const fakeOfficialMapping = validateImportPayload(
      JSON.stringify({
        schema_version: '1.0.0',
        artifact_type: 'book_syllabus_mapping',
        metadata: { book_title: 'World History' },
        mappings: [
          {
            syllabus_topic: 'Revolutions',
            book_chapter: 'Ch 4',
            chapter_title: 'Industrial Era',
            verification_status: 'officially_verified',
          },
        ],
      }),
    );
    expect(fakeOfficialMapping.valid).toBe(false);
    expect(fakeOfficialMapping.issues.some((i) => i.code === 'UNVERIFIED_OFFICIAL_CLAIM')).toBe(
      true,
    );

    const embeddedBase64 = validateImportPayload(
      JSON.stringify({
        schema_version: '1.0.0',
        artifact_type: 'resource_manifest',
        resources: [
          {
            title: 'Large Embedded PDF',
            resource_kind: 'document',
            source_url_or_ref: `data:application/pdf;base64,${'A'.repeat(600)}`,
            syllabus_mappings: [{ syllabus_id: '' }],
          },
        ],
      }),
    );
    expect(embeddedBase64.valid).toBe(false);
    expect(embeddedBase64.issues.some((i) => i.code === 'EMBEDDED_BASE64_DISALLOWED')).toBe(true);
    expect(embeddedBase64.issues.some((i) => i.code === 'INVALID_SYLLABUS_REFERENCE')).toBe(true);
  });

  it('preserves unrecognized extension fields as warnings in unsupportedFields without blocking valid drafts', () => {
    const report = validateImportPayload(
      JSON.stringify({
        schema_version: '1.0.0',
        artifact_type: 'syllabus',
        title: 'Extended Syllabus',
        custom_exam_note: 'Learner kept custom pacing tags',
        subjects: [
          {
            name: 'Economics',
            custom_weight: 0.4,
            units: [{ title: 'Microeconomics' }],
          },
        ],
      }),
    );

    expect(report.valid).toBe(true);
    expect(report.errorsCount).toBe(0);
    expect(report.warningsCount).toBe(2);
    expect(report.unsupportedFields).toEqual([
      '$.custom_exam_note',
      '$.subjects[0].custom_weight',
    ]);
    expect(report.issues.every((i) => i.code === 'UNSUPPORTED_FIELD_PRESERVED')).toBe(true);
  });
});

describe('JSON Import Centre — Import Draft Service, Approval & Fail-Closed Firestore', () => {
  let repo: MemoryImportRepository;

  beforeEach(() => {
    repo = new MemoryImportRepository();
    setImportRepositoryForTesting(repo);
  });

  afterEach(() => {
    setImportRepositoryForTesting(null);
  });

  it('stages drafts with owner/scope boundaries, enforces idempotency, and approves valid drafts only for owner', async () => {
    const validPlanJson = JSON.stringify({
      schema_version: '1.0.0',
      artifact_type: 'study_plan',
      title: 'Calculus Practice Draft',
      status: 'draft',
      auto_schedule: false,
      sessions: [{ title: 'Limits', day_offset: 0, estimated_minutes: 45 }],
    });

    const staged = await stageImportDraft({
      ownerUserId: 'user-learner-1',
      workspaceScope: 'personal',
      rawInput: validPlanJson,
      expectedKind: 'study_plan',
      idempotencyKey: 'import-calc-001',
    });

    expect(staged.status).toBe('validated_draft');
    expect(staged.workspaceScope).toBe('personal');
    expect(staged.tenantId).toBeNull();
    expect(staged.rawInputSnapshot).toBe(validPlanJson);

    // Idempotent replay returns same record without duplicating
    const replayed = await stageImportDraft({
      ownerUserId: 'user-learner-1',
      workspaceScope: 'personal',
      rawInput: validPlanJson,
      expectedKind: 'study_plan',
      idempotencyKey: 'import-calc-001',
    });
    expect(replayed.id).toBe(staged.id);
    expect((await listImportJobsForOwner({ ownerUserId: 'user-learner-1' })).length).toBe(1);

    // Cross-user approval fails closed
    await expect(
      approveDraftImport({
        jobId: staged.id,
        approvedByUserId: 'user-attacker-2',
      }),
    ).rejects.toMatchObject({ code: 'IMPORT_ACCESS_DENIED' });

    // Workspace scope mismatch fails closed
    await expect(
      approveDraftImport({
        jobId: staged.id,
        approvedByUserId: 'user-learner-1',
        workspaceScope: 'institution',
      }),
    ).rejects.toMatchObject({ code: 'IMPORT_ACCESS_DENIED' });

    // Owner approval transitions draft to approved_imported and replays idempotently
    const approved = await PromptImportService.approveDraftImport({
      jobId: staged.id,
      approvedByUserId: 'user-learner-1',
      workspaceScope: 'personal',
    });
    expect(approved.status).toBe('approved_imported');
    expect(approved.approvedByUserId).toBe('user-learner-1');
    expect(typeof approved.approvedAt).toBe('string');

    const approvedReplay = await approveDraftImport({
      jobId: staged.id,
      approvedByUserId: 'user-learner-1',
    });
    expect(approvedReplay.approvedAt).toBe(approved.approvedAt);
  });

  it('rejects personal imports carrying tenantId, institutional imports missing tenantId, and approval of invalid drafts', async () => {
    await expect(
      stageImportDraft({
        ownerUserId: 'user-1',
        workspaceScope: 'personal',
        tenantId: 'inst-1',
        rawInput: '{}',
      }),
    ).rejects.toMatchObject({ code: 'INVALID_IMPORT_INPUT' });

    await expect(
      stageImportDraft({
        ownerUserId: 'user-1',
        workspaceScope: 'institution',
        tenantId: null,
        rawInput: '{}',
      }),
    ).rejects.toMatchObject({ code: 'INVALID_IMPORT_INPUT' });

    const invalidJob = await stageImportDraft({
      ownerUserId: 'user-1',
      workspaceScope: 'institution',
      tenantId: 'inst-99',
      rawInput: '{ invalid json',
    });
    expect(invalidJob.status).toBe('rejected_invalid');
    expect(invalidJob.report.valid).toBe(false);

    await expect(
      approveDraftImport({
        jobId: invalidJob.id,
        approvedByUserId: 'user-1',
      }),
    ).rejects.toMatchObject({ code: 'IMPORT_NOT_VALID' });

    expect(() => assertValidImportJobId('bad/id')).toThrow(PromptImportRepositoryError);
  });

  it('fails closed when FirestoreImportRepository is unconfigured across all operations', async () => {
    const fsRepo = new FirestoreImportRepository();
    if (!fsRepo.isConfigured()) {
      await expect(
        fsRepo.createJob({
          workspaceScope: 'personal',
          ownerUserId: 'user-1',
          tenantId: null,
          artifactKind: 'syllabus',
          sourceSchemaVersion: '1.0.0',
          status: 'validated_draft',
          report: validateImportPayload(
            JSON.stringify({
              schema_version: '1.0.0',
              artifact_type: 'syllabus',
              title: 'Test',
              subjects: [{ name: 'Bio' }],
            }),
          ),
          rawInputSnapshot: '{}',
        }),
      ).rejects.toMatchObject({ code: 'PERSISTENCE_NOT_CONFIGURED' });

      await expect(fsRepo.getJobById('job-1')).rejects.toMatchObject({
        code: 'PERSISTENCE_NOT_CONFIGURED',
      });
      await expect(
        fsRepo.findByIdempotencyKey('user-1', 'personal', 'key-1'),
      ).rejects.toMatchObject({ code: 'PERSISTENCE_NOT_CONFIGURED' });
      await expect(
        fsRepo.updateJob('job-1', { status: 'approved_imported' }),
      ).rejects.toMatchObject({ code: 'PERSISTENCE_NOT_CONFIGURED' });
      await expect(fsRepo.listJobs({ ownerUserId: 'user-1' })).rejects.toMatchObject({
        code: 'PERSISTENCE_NOT_CONFIGURED',
      });
    }
  });
});

function createMockSessionAdapter(): SessionAuthAdapter {
  const nowSeconds = Math.floor(Date.now() / 1000);
  return {
    providerName: 'mock-prompt-studio-session-adapter',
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
      if (sessionCookie === 'cookie-user-2') {
        return {
          uid: 'user-2',
          email: 'learner2@studybuddy.test',
          emailVerified: true,
          displayName: 'Learner Two',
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

describe('Prompt Studio API Routes (/api/workspace/prompt-studio)', () => {
  beforeEach(() => {
    setSessionServiceForTesting(createSessionService(createMockSessionAdapter()));
  });

  afterEach(() => {
    setSessionServiceForTesting(null);
  });

  it('enforces auth (401), CSRF/origin (403), validation (400), zero AI credits, and no-store', async () => {
    const unauthGet = await promptStudioGet(
      new Request('http://localhost:3000/api/workspace/prompt-studio'),
    );
    expect(unauthGet.status).toBe(401);
    expect(unauthGet.headers.get('cache-control')).toBe('no-store');

    const badGet = await promptStudioGet(
      new Request('http://localhost:3000/api/workspace/prompt-studio?batchSize=999', {
        headers: { cookie: `${SESSION_COOKIE_NAME}=cookie-user-1` },
      }),
    );
    expect(badGet.status).toBe(400);
    expect(badGet.headers.get('cache-control')).toBe('no-store');

    const okGet = await promptStudioGet(
      new Request(
        'http://localhost:3000/api/workspace/prompt-studio?taskKind=book_syllabus_mapping&subject=Polity',
        { headers: { cookie: `${SESSION_COOKIE_NAME}=cookie-user-1` } },
      ),
    );
    expect(okGet.status).toBe(200);
    expect(okGet.headers.get('cache-control')).toBe('no-store');
    const getBody = (await okGet.json()) as {
      promptSpec: { creditsConsumed: number; zeroCreditExternalAi: boolean; promptText: string };
      guidanceGuides: unknown[];
    };
    expect(getBody.promptSpec.creditsConsumed).toBe(0);
    expect(getBody.promptSpec.zeroCreditExternalAi).toBe(true);
    expect(getBody.promptSpec.promptText).toContain('Polity');
    expect(getBody.guidanceGuides.length).toBeGreaterThanOrEqual(6);

    const noCsrfPost = await promptStudioPost(
      new Request('http://localhost:3000/api/workspace/prompt-studio', {
        method: 'POST',
        headers: {
          origin: 'http://localhost:3000',
          host: 'localhost:3000',
          'Content-Type': 'application/json',
          cookie: `${SESSION_COOKIE_NAME}=cookie-user-1`,
        },
        body: JSON.stringify({ taskKind: 'study_plan_generation' }),
      }),
    );
    expect(noCsrfPost.status).toBe(403);

    const badPost = await promptStudioPost(
      new Request('http://localhost:3000/api/workspace/prompt-studio', {
        method: 'POST',
        headers: {
          origin: 'http://localhost:3000',
          host: 'localhost:3000',
          'Content-Type': 'application/json',
          [CSRF_HEADER_NAME]: CSRF_HEADER_VALUE,
          cookie: `${SESSION_COOKIE_NAME}=cookie-user-1`,
        },
        body: JSON.stringify({ taskKind: 'unsupported_kind' }),
      }),
    );
    expect(badPost.status).toBe(400);

    const okPost = await promptStudioPost(
      new Request('http://localhost:3000/api/workspace/prompt-studio', {
        method: 'POST',
        headers: {
          origin: 'http://localhost:3000',
          host: 'localhost:3000',
          'Content-Type': 'application/json',
          [CSRF_HEADER_NAME]: CSRF_HEADER_VALUE,
          cookie: `${SESSION_COOKIE_NAME}=cookie-user-1`,
        },
        body: JSON.stringify({
          taskKind: 'batch_continuation',
          bookTitle: 'Linear Algebra Done Right',
          continuationHint: 'After Chapter 5',
          batchSize: 12,
        }),
      }),
    );
    expect(okPost.status).toBe(200);
    expect(okPost.headers.get('cache-control')).toBe('no-store');
    const postBody = (await okPost.json()) as {
      promptSpec: { creditsConsumed: number; promptText: string };
    };
    expect(postBody.promptSpec.creditsConsumed).toBe(0);
    expect(postBody.promptSpec.promptText).toContain('Linear Algebra Done Right');
    expect(postBody.promptSpec.promptText).toContain('After Chapter 5');
  });
});

describe('JSON Import Centre API Routes (/api/workspace/imports)', () => {
  let memoryRepo: MemoryImportRepository;

  beforeEach(() => {
    setSessionServiceForTesting(createSessionService(createMockSessionAdapter()));
    memoryRepo = new MemoryImportRepository();
    setImportRepositoryForTesting(memoryRepo);
  });

  afterEach(() => {
    setSessionServiceForTesting(null);
    setImportRepositoryForTesting(null);
  });

  it('enforces auth (401), CSRF (403), validation (400), staging (201/200), owner-gated approval (404/400/200), and fail-closed 503', async () => {
    const unauthGet = await importsGet(
      new Request('http://localhost:3000/api/workspace/imports'),
    );
    expect(unauthGet.status).toBe(401);
    expect(unauthGet.headers.get('cache-control')).toBe('no-store');

    const missingCsrf = await importsPost(
      new Request('http://localhost:3000/api/workspace/imports', {
        method: 'POST',
        headers: {
          origin: 'http://localhost:3000',
          host: 'localhost:3000',
          'Content-Type': 'application/json',
          cookie: `${SESSION_COOKIE_NAME}=cookie-user-1`,
        },
        body: JSON.stringify({ action: 'stage', rawPayload: '{}' }),
      }),
    );
    expect(missingCsrf.status).toBe(403);

    // Clean valid draft -> 201
    const cleanStage = await importsPost(
      new Request('http://localhost:3000/api/workspace/imports', {
        method: 'POST',
        headers: {
          origin: 'http://localhost:3000',
          host: 'localhost:3000',
          'Content-Type': 'application/json',
          [CSRF_HEADER_NAME]: CSRF_HEADER_VALUE,
          cookie: `${SESSION_COOKIE_NAME}=cookie-user-1`,
        },
        body: JSON.stringify({
          action: 'stage',
          expectedKind: 'study_plan',
          rawPayload: JSON.stringify({
            schema_version: '1.0.0',
            artifact_type: 'study_plan',
            title: 'API Staged Plan',
            status: 'draft',
            auto_schedule: false,
            sessions: [{ title: 'Week 1', day_offset: 0, estimated_minutes: 45 }],
          }),
        }),
      }),
    );
    expect(cleanStage.status).toBe(201);
    expect(cleanStage.headers.get('cache-control')).toBe('no-store');
    const cleanBody = (await cleanStage.json()) as {
      record: { id: string; status: string };
    };
    expect(cleanBody.record.status).toBe('validated_draft');

    // Invalid draft -> 200 rejected_invalid, and approval rejected -> 400
    const invalidStage = await importsPost(
      new Request('http://localhost:3000/api/workspace/imports', {
        method: 'POST',
        headers: {
          origin: 'http://localhost:3000',
          host: 'localhost:3000',
          'Content-Type': 'application/json',
          [CSRF_HEADER_NAME]: CSRF_HEADER_VALUE,
          cookie: `${SESSION_COOKIE_NAME}=cookie-user-1`,
        },
        body: JSON.stringify({
          action: 'stage',
          rawPayload: JSON.stringify({
            schema_version: '1.0.0',
            artifact_type: 'study_plan',
            title: 'Auto Schedule Bad',
            status: 'published',
            auto_schedule: true,
            sessions: [{ title: 'S1' }],
          }),
        }),
      }),
    );
    expect(invalidStage.status).toBe(200);
    const invalidBody = (await invalidStage.json()) as {
      record: { id: string; status: string };
    };
    expect(invalidBody.record.status).toBe('rejected_invalid');

    const approveInvalid = await importsPost(
      new Request('http://localhost:3000/api/workspace/imports', {
        method: 'POST',
        headers: {
          origin: 'http://localhost:3000',
          host: 'localhost:3000',
          'Content-Type': 'application/json',
          [CSRF_HEADER_NAME]: CSRF_HEADER_VALUE,
          cookie: `${SESSION_COOKIE_NAME}=cookie-user-1`,
        },
        body: JSON.stringify({
          action: 'approve',
          jobId: invalidBody.record.id,
        }),
      }),
    );
    expect(approveInvalid.status).toBe(400);

    // Cross-user approve -> 404 (fail closed without leaking existence)
    const crossUserApprove = await importsPost(
      new Request('http://localhost:3000/api/workspace/imports', {
        method: 'POST',
        headers: {
          origin: 'http://localhost:3000',
          host: 'localhost:3000',
          'Content-Type': 'application/json',
          [CSRF_HEADER_NAME]: CSRF_HEADER_VALUE,
          cookie: `${SESSION_COOKIE_NAME}=cookie-user-2`,
        },
        body: JSON.stringify({
          action: 'approve',
          jobId: cleanBody.record.id,
        }),
      }),
    );
    expect(crossUserApprove.status).toBe(404);

    // Unknown ID approve -> 404
    const missingApprove = await importsPost(
      new Request('http://localhost:3000/api/workspace/imports', {
        method: 'POST',
        headers: {
          origin: 'http://localhost:3000',
          host: 'localhost:3000',
          'Content-Type': 'application/json',
          [CSRF_HEADER_NAME]: CSRF_HEADER_VALUE,
          cookie: `${SESSION_COOKIE_NAME}=cookie-user-1`,
        },
        body: JSON.stringify({
          action: 'approve',
          jobId: 'does-not-exist',
        }),
      }),
    );
    expect(missingApprove.status).toBe(404);

    // Owner approve valid draft -> 200 approved_imported
    const ownerApprove = await importsPost(
      new Request('http://localhost:3000/api/workspace/imports', {
        method: 'POST',
        headers: {
          origin: 'http://localhost:3000',
          host: 'localhost:3000',
          'Content-Type': 'application/json',
          [CSRF_HEADER_NAME]: CSRF_HEADER_VALUE,
          cookie: `${SESSION_COOKIE_NAME}=cookie-user-1`,
        },
        body: JSON.stringify({
          action: 'approve',
          jobId: cleanBody.record.id,
        }),
      }),
    );
    expect(ownerApprove.status).toBe(200);
    const approvedBody = (await ownerApprove.json()) as {
      record: { status: string; approvedByUserId: string };
    };
    expect(approvedBody.record.status).toBe('approved_imported');
    expect(approvedBody.record.approvedByUserId).toBe('user-1');

    // Institutional staging without active membership -> 403
    const instForbidden = await importsPost(
      new Request('http://localhost:3000/api/workspace/imports', {
        method: 'POST',
        headers: {
          origin: 'http://localhost:3000',
          host: 'localhost:3000',
          'Content-Type': 'application/json',
          [CSRF_HEADER_NAME]: CSRF_HEADER_VALUE,
          cookie: `${SESSION_COOKIE_NAME}=cookie-user-1`,
        },
        body: JSON.stringify({
          action: 'stage',
          workspaceScope: 'institution',
          tenantId: 'inst-99',
          rawPayload: '{}',
        }),
      }),
    );
    expect(instForbidden.status).toBe(403);

    // GET lists owner jobs only
    const listRes = await importsGet(
      new Request('http://localhost:3000/api/workspace/imports', {
        headers: { cookie: `${SESSION_COOKIE_NAME}=cookie-user-1` },
      }),
    );
    expect(listRes.status).toBe(200);
    const listBody = (await listRes.json()) as { imports: unknown[] };
    expect(listBody.imports.length).toBe(2);

    // Fail-closed 503 when Firestore unconfigured
    const fsRepo = new FirestoreImportRepository();
    if (!fsRepo.isConfigured()) {
      setImportRepositoryForTesting(fsRepo);
      const unconfiguredGet = await importsGet(
        new Request('http://localhost:3000/api/workspace/imports', {
          headers: { cookie: `${SESSION_COOKIE_NAME}=cookie-user-1` },
        }),
      );
      expect(unconfiguredGet.status).toBe(503);
      expect(unconfiguredGet.headers.get('cache-control')).toBe('no-store');
    }
  });
});

describe('Prompt Studio & Import Centre UI, AppShell Navigation & Token Safety', () => {
  it('wires /app/prompt-studio and /app/imports into buildLearnerWorkspaceNav', () => {
    const nav = buildLearnerWorkspaceNav(
      { roles: ['independent_learner'] },
      '/app/prompt-studio',
    );
    const promptItem = nav.find((i) => i.href === '/app/prompt-studio');
    const importItem = nav.find((i) => i.href === '/app/imports');
    expect(promptItem?.label).toBe('Prompt Studio');
    expect(promptItem?.active).toBe(true);
    expect(importItem?.label).toBe('Import Centre');
  });

  it('renders PromptStudioView and ImportCentreView cleanly via SSR with zero #hex or @/server/ leaks', () => {
    const spec = buildExternalAiPrompt({ taskKind: 'syllabus_extraction' });
    const promptHtml = renderToStaticMarkup(
      createElement(
        ToastProvider,
        null,
        createElement(PromptStudioView, {
          initialPromptSpec: spec,
          guidanceGuides: PROMPT_STUDIO_GUIDANCE_LIBRARY,
        }),
      ),
    );
    expect(promptHtml).toContain('0 Study Buddy AI credits');
    expect(promptHtml).toContain('Prompt Studio');
    expect(promptHtml).toContain('Copy prompt');
    expect(promptHtml).toContain('Download .txt');
    expect(promptHtml).toContain('Guidance Library');

    const emptyImportsHtml = renderToStaticMarkup(
      createElement(
        ToastProvider,
        null,
        createElement(ImportCentreView, {
          initialImports: [],
          persistenceConfigured: true,
        }),
      ),
    );
    expect(emptyImportsHtml).toContain('JSON Import Centre');
    expect(emptyImportsHtml).toContain('Validate &amp; Stage Draft');
    expect(emptyImportsHtml).toContain('No imports staged yet');

    const unconfiguredImportsHtml = renderToStaticMarkup(
      createElement(
        ToastProvider,
        null,
        createElement(ImportCentreView, {
          initialImports: null,
          persistenceConfigured: false,
        }),
      ),
    );
    expect(unconfiguredImportsHtml).toContain(
      'Import persistence is not configured in this environment',
    );

    const stagedAndMaterializedHtml = renderToStaticMarkup(
      createElement(
        ToastProvider,
        null,
        createElement(ImportCentreView, {
          persistenceConfigured: true,
          initialImports: [
            {
              id: 'imp-staged-1',
              schemaVersion: 1,
              workspaceScope: 'personal',
              ownerUserId: 'user-1',
              tenantId: null,
              artifactKind: 'syllabus',
              sourceSchemaVersion: '1.0.0',
              status: 'validated_draft',
              report: {
                valid: true,
                artifactKind: 'syllabus',
                schemaVersion: '1.0.0',
                issues: [],
                warningsCount: 0,
                errorsCount: 0,
                unsupportedFields: [],
                previewSummary: {
                  title: 'Organic Chemistry Draft',
                  itemCount: 1,
                  draftOnly: true,
                  requiresApproval: true,
                },
              },
              rawInputSnapshot: '{}',
              createdAt: '2026-12-01T00:00:00.000Z',
              updatedAt: '2026-12-01T00:00:00.000Z',
            },
            {
              id: 'imp-mat-1',
              schemaVersion: 1,
              workspaceScope: 'personal',
              ownerUserId: 'user-1',
              tenantId: null,
              artifactKind: 'study_plan',
              sourceSchemaVersion: '1.0.0',
              status: 'approved_imported',
              materializedTargetType: 'personal_goal_draft',
              materializedTargetIds: ['goal-101'],
              materializedAt: '2026-12-01T01:00:00.000Z',
              materializedSummary: 'Materialised personal goal draft.',
              report: {
                valid: true,
                artifactKind: 'study_plan',
                schemaVersion: '1.0.0',
                issues: [],
                warningsCount: 0,
                errorsCount: 0,
                unsupportedFields: [],
                previewSummary: {
                  title: 'Revision Draft',
                  itemCount: 1,
                  draftOnly: true,
                  requiresApproval: true,
                },
              },
              rawInputSnapshot: '{}',
              createdAt: '2026-12-01T00:00:00.000Z',
              updatedAt: '2026-12-01T01:00:00.000Z',
            },
          ],
        }),
      ),
    );
    expect(stagedAndMaterializedHtml).toContain('Approve &amp; stage draft');
    expect(stagedAndMaterializedHtml).toContain('Materialise to workspace');

    const materializedPanelHtml = renderToStaticMarkup(
      createElement(
        ToastProvider,
        null,
        createElement(ImportCentreView, {
          persistenceConfigured: true,
          initialImports: [
            {
              id: 'imp-mat-only',
              schemaVersion: 1,
              workspaceScope: 'personal',
              ownerUserId: 'user-1',
              tenantId: null,
              artifactKind: 'study_plan',
              sourceSchemaVersion: '1.0.0',
              status: 'approved_imported',
              materializedTargetType: 'personal_goal_draft',
              materializedTargetIds: ['goal-101'],
              materializedAt: '2026-12-01T01:00:00.000Z',
              materializedSummary: 'Materialised personal goal draft.',
              report: {
                valid: true,
                artifactKind: 'study_plan',
                schemaVersion: '1.0.0',
                issues: [],
                warningsCount: 0,
                errorsCount: 0,
                unsupportedFields: [],
                previewSummary: {
                  title: 'Revision Draft',
                  itemCount: 1,
                  draftOnly: true,
                  requiresApproval: true,
                },
              },
              rawInputSnapshot: '{}',
              createdAt: '2026-12-01T00:00:00.000Z',
              updatedAt: '2026-12-01T01:00:00.000Z',
            },
          ],
        }),
      ),
    );
    expect(materializedPanelHtml).toContain('Personal draft materialised');
    expect(materializedPanelHtml).toContain(
      'NOT auto-published or auto-scheduled',
    );
    expect(materializedPanelHtml).toContain('Open personal draft');

    const clientFiles = [
      'src/components/workspace/promptStudioClientTypes.ts',
      'src/components/workspace/PromptStudioView.tsx',
      'src/components/workspace/ImportCentreView.tsx',
    ];
    for (const rel of clientFiles) {
      const content = fs.readFileSync(path.join(process.cwd(), rel), 'utf8');
      expect(content).not.toMatch(/#[0-9a-fA-F]{3,8}/);
      expect(content).not.toContain('@/server/');
    }
  });
});

describe('P5-03 Approved Draft Materialisation & Error Recovery', () => {
  let importRepo: MemoryImportRepository;
  let syllabusRepo: MemorySyllabusResourceRepository;
  let learnerRepo: MemoryLearnerWorkspaceRepository;
  let auditRepo: MemoryAuditRepository;

  beforeEach(() => {
    setSessionServiceForTesting(createSessionService(createMockSessionAdapter()));
    importRepo = new MemoryImportRepository();
    syllabusRepo = new MemorySyllabusResourceRepository(false);
    learnerRepo = new MemoryLearnerWorkspaceRepository();
    auditRepo = new MemoryAuditRepository();
    setImportRepositoryForTesting(importRepo);
    setSyllabusResourceRepositoryForTesting(syllabusRepo);
    setLearnerWorkspaceRepositoryForTesting(learnerRepo);
    setAuditRepositoryForTesting(auditRepo);
  });

  afterEach(() => {
    setSessionServiceForTesting(null);
    setImportRepositoryForTesting(null);
    setSyllabusResourceRepositoryForTesting(null);
    setLearnerWorkspaceRepositoryForTesting(null);
    setAuditRepositoryForTesting(null);
  });

  it('materialises syllabus, resource_manifest, and study_plan drafts into personal workspace without auto-publishing or auto-scheduling', async () => {
    // 1. Syllabus draft materialisation -> personal draft with imported_unverified provenance
    const sylJob = await stageImportDraft({
      ownerUserId: 'user-1',
      workspaceScope: 'personal',
      rawInput: JSON.stringify({
        schema_version: '1.0.0',
        artifact_type: 'syllabus',
        title: 'Modern World History',
        version_label: '2026-draft',
        metadata: { ai_generated: true, issuer_authority: 'Learner Outline' },
        subjects: [
          {
            name: 'Twentieth Century History',
            units: [
              {
                title: 'Post-1945 Settlements',
                topics: [{ title: 'Bretton Woods' }],
              },
            ],
          },
        ],
      }),
    });

    const sylMaterialized = await materializeApprovedImportDraft(sylJob.id, 'user-1');
    expect(sylMaterialized.draftOnly).toBe(true);
    expect(sylMaterialized.autoPublished).toBe(false);
    expect(sylMaterialized.autoScheduled).toBe(false);
    expect(sylMaterialized.targetType).toBe('syllabus_draft');
    expect(sylMaterialized.createdIds.length).toBe(1);

    const createdSyllabus = await syllabusRepo.getSyllabusById(
      sylMaterialized.createdIds[0]!,
    );
    expect(createdSyllabus).not.toBeNull();
    expect(createdSyllabus?.workspaceScope).toBe('personal');
    expect(createdSyllabus?.ownerUserId).toBe('user-1');
    expect(createdSyllabus?.verificationStatus).toBe('ai_generated_unverified');

    // Idempotent second materialisation does not duplicate syllabus drafts
    const sylReplay = await materializeApprovedImportDraft(sylJob.id, 'user-1');
    expect(sylReplay.createdIds).toEqual(sylMaterialized.createdIds);
    expect((await syllabusRepo.listSyllabuses()).length).toBe(1);

    // 2. Resource manifest materialisation -> forced private draft visibility (not auto-published)
    const resJob = await stageImportDraft({
      ownerUserId: 'user-1',
      workspaceScope: 'personal',
      rawInput: JSON.stringify({
        schema_version: '1.0.0',
        artifact_type: 'resource_manifest',
        resources: [
          {
            title: 'Bretton Woods Primary Notes',
            resource_kind: 'guide',
            visibility: 'public_free',
            syllabus_mappings: [{ syllabus_id: createdSyllabus!.id }],
          },
        ],
      }),
    });

    const resMaterialized = await materializeApprovedImportDraft(resJob.id, 'user-1');
    expect(resMaterialized.targetType).toBe('learning_resource_draft');
    expect(resMaterialized.autoPublished).toBe(false);
    const createdResource = await syllabusRepo.getResourceById(
      resMaterialized.createdIds[0]!,
    );
    expect(createdResource?.visibility).toBe('private');
    expect(createdResource?.workspaceScope).toBe('personal');
    expect(createdResource?.provenanceNote).toContain('draft unverified');

    // 3. Study plan materialisation -> personal goal draft ONLY, zero calendar/focus items added
    const beforeDashboard = await learnerRepo.getDashboardData('user-1', {
      displayName: 'Learner One',
      roles: ['independent_learner'],
      activeTenantId: null,
      activeMembershipCount: 0,
    });
    const focusCountBefore = beforeDashboard.todayFocus.length;
    const deadlineCountBefore = beforeDashboard.deadlines.length;

    const planJob = await stageImportDraft({
      ownerUserId: 'user-1',
      workspaceScope: 'personal',
      rawInput: JSON.stringify({
        schema_version: '1.0.0',
        artifact_type: 'study_plan',
        title: 'History Revision Cadence',
        status: 'draft',
        auto_schedule: false,
        sessions: [
          { title: 'Session A', day_offset: 0, estimated_minutes: 40 },
          { title: 'Session B', day_offset: 2, estimated_minutes: 35 },
        ],
      }),
    });

    const planMaterialized = await materializeApprovedImportDraft(planJob.id, 'user-1');
    expect(planMaterialized.targetType).toBe('personal_goal_draft');
    expect(planMaterialized.draftOnly).toBe(true);
    expect(planMaterialized.autoScheduled).toBe(false);

    const goals = await learnerRepo.listGoals('user-1');
    const createdGoal = goals.find((g) => g.id === planMaterialized.createdIds[0]);
    expect(createdGoal).toBeDefined();
    expect(createdGoal?.title).toContain('History Revision Cadence');
    expect(createdGoal?.targetLabel).toContain('manual scheduling only');

    const afterDashboard = await learnerRepo.getDashboardData('user-1', {
      displayName: 'Learner One',
      roles: ['independent_learner'],
      activeTenantId: null,
      activeMembershipCount: 0,
    });
    expect(afterDashboard.todayFocus.length).toBe(focusCountBefore);
    expect(afterDashboard.deadlines.length).toBe(deadlineCountBefore);

    const events = await auditRepo.listRecent(10);
    expect(events.some((e) => e.eventType === 'import.draft.materialized')).toBe(true);
  });

  it('enforces API materialize guards (400 invalid draft, 404 cross-user, 503 unconfigured) and supports recovery after validation errors', async () => {
    // Stage invalid study plan (auto_schedule: true)
    const invalidStageRes = await importsPost(
      new Request('http://localhost:3000/api/workspace/imports', {
        method: 'POST',
        headers: {
          origin: 'http://localhost:3000',
          host: 'localhost:3000',
          'Content-Type': 'application/json',
          [CSRF_HEADER_NAME]: CSRF_HEADER_VALUE,
          cookie: `${SESSION_COOKIE_NAME}=cookie-user-1`,
        },
        body: JSON.stringify({
          action: 'stage',
          rawPayload: JSON.stringify({
            schema_version: '1.0.0',
            artifact_type: 'study_plan',
            title: 'Broken Auto Plan',
            status: 'published',
            auto_schedule: true,
            sessions: [{ title: 'Review' }],
          }),
        }),
      }),
    );
    expect(invalidStageRes.status).toBe(200);
    const invalidBody = (await invalidStageRes.json()) as {
      record: { id: string; status: string };
    };
    expect(invalidBody.record.status).toBe('rejected_invalid');

    // Materialising invalid draft -> 400 IMPORT_NOT_VALID
    const invalidMatRes = await importsPost(
      new Request('http://localhost:3000/api/workspace/imports', {
        method: 'POST',
        headers: {
          origin: 'http://localhost:3000',
          host: 'localhost:3000',
          'Content-Type': 'application/json',
          [CSRF_HEADER_NAME]: CSRF_HEADER_VALUE,
          cookie: `${SESSION_COOKIE_NAME}=cookie-user-1`,
        },
        body: JSON.stringify({
          action: 'materialize',
          jobId: invalidBody.record.id,
        }),
      }),
    );
    expect(invalidMatRes.status).toBe(400);
    expect(invalidMatRes.headers.get('cache-control')).toBe('no-store');

    // Recovery: fix payload -> stage -> materialize -> 200
    const fixedStageRes = await importsPost(
      new Request('http://localhost:3000/api/workspace/imports', {
        method: 'POST',
        headers: {
          origin: 'http://localhost:3000',
          host: 'localhost:3000',
          'Content-Type': 'application/json',
          [CSRF_HEADER_NAME]: CSRF_HEADER_VALUE,
          cookie: `${SESSION_COOKIE_NAME}=cookie-user-1`,
        },
        body: JSON.stringify({
          action: 'stage',
          rawPayload: JSON.stringify({
            schema_version: '1.0.0',
            artifact_type: 'study_plan',
            title: 'Recovered Draft Plan',
            status: 'draft',
            auto_schedule: false,
            sessions: [{ title: 'Review', day_offset: 0, estimated_minutes: 30 }],
          }),
        }),
      }),
    );
    expect(fixedStageRes.status).toBe(201);
    const fixedBody = (await fixedStageRes.json()) as {
      record: { id: string };
    };

    // Cross-user materialize -> 404 (fail closed, non-leaking)
    const crossUserMat = await importsPost(
      new Request('http://localhost:3000/api/workspace/imports', {
        method: 'POST',
        headers: {
          origin: 'http://localhost:3000',
          host: 'localhost:3000',
          'Content-Type': 'application/json',
          [CSRF_HEADER_NAME]: CSRF_HEADER_VALUE,
          cookie: `${SESSION_COOKIE_NAME}=cookie-user-2`,
        },
        body: JSON.stringify({
          action: 'materialize',
          jobId: fixedBody.record.id,
        }),
      }),
    );
    expect(crossUserMat.status).toBe(404);
    expect(crossUserMat.headers.get('cache-control')).toBe('no-store');

    // Owner materialize -> 200
    const ownerMat = await importsPost(
      new Request('http://localhost:3000/api/workspace/imports', {
        method: 'POST',
        headers: {
          origin: 'http://localhost:3000',
          host: 'localhost:3000',
          'Content-Type': 'application/json',
          [CSRF_HEADER_NAME]: CSRF_HEADER_VALUE,
          cookie: `${SESSION_COOKIE_NAME}=cookie-user-1`,
        },
        body: JSON.stringify({
          action: 'materialize',
          jobId: fixedBody.record.id,
        }),
      }),
    );
    expect(ownerMat.status).toBe(200);
    expect(ownerMat.headers.get('cache-control')).toBe('no-store');
    const matBody = (await ownerMat.json()) as {
      record: { status: string; materializedTargetType: string };
      materialization: {
        draftOnly: boolean;
        autoPublished: boolean;
        autoScheduled: boolean;
        createdIds: string[];
      };
    };
    expect(matBody.record.status).toBe('approved_imported');
    expect(matBody.record.materializedTargetType).toBe('personal_goal_draft');
    expect(matBody.materialization.draftOnly).toBe(true);
    expect(matBody.materialization.autoPublished).toBe(false);
    expect(matBody.materialization.autoScheduled).toBe(false);
    expect(matBody.materialization.createdIds.length).toBe(1);

    // Fail-closed 503 when Firestore unconfigured
    const fsRepo = new FirestoreImportRepository();
    if (!fsRepo.isConfigured()) {
      setImportRepositoryForTesting(fsRepo);
      const unconfiguredMat = await importsPost(
        new Request('http://localhost:3000/api/workspace/imports', {
          method: 'POST',
          headers: {
            origin: 'http://localhost:3000',
            host: 'localhost:3000',
            'Content-Type': 'application/json',
            [CSRF_HEADER_NAME]: CSRF_HEADER_VALUE,
            cookie: `${SESSION_COOKIE_NAME}=cookie-user-1`,
          },
          body: JSON.stringify({
            action: 'materialize',
            jobId: fixedBody.record.id,
          }),
        }),
      );
      expect(unconfiguredMat.status).toBe(503);
      expect(unconfiguredMat.headers.get('cache-control')).toBe('no-store');
    }
  });
});

