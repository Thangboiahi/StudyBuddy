import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { createElement, type ComponentProps } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { NextRequest } from 'next/server';
import {
  GET as workspacesGet,
  POST as workspacesPost,
} from '@/app/api/workspace/institutions/workspaces/route';
import {
  GET as assignmentsGet,
  POST as assignmentsPost,
} from '@/app/api/workspace/institutions/assignments/route';
import {
  GET as consentsGet,
  POST as consentsPost,
} from '@/app/api/workspace/institutions/consents/route';
import { InstitutionWorkspaceView } from '@/components/workspace/InstitutionWorkspaceView';
import { AssignmentsWorkspaceView } from '@/components/workspace/AssignmentsWorkspaceView';
import { ToastProvider } from '@/components/ui/Toast';
import {
  SESSION_COOKIE_NAME,
  createSessionService,
  setSessionServiceForTesting,
} from '@/server/auth/session-service';
import { AuthServiceError, type SessionAuthAdapter } from '@/server/auth/provider';
import { CSRF_HEADER_NAME, CSRF_HEADER_VALUE } from '@/server/security/csrf';
import { MemoryAccessRepository } from '@/server/access/memory-access-repository';
import { setAccessRepositoryForTesting } from '@/server/access/access-service';
import { MemoryAuditRepository } from '@/server/audit/memory-audit-repository';
import { setAuditRepositoryForTesting } from '@/server/audit/audit-service';
import { MemoryEntitlementRepository } from '@/server/entitlements/memory-entitlement-repository';
import { setEntitlementRepositoryForTesting } from '@/server/entitlements/entitlement-service';
import {
  adoptStudyPlan,
  createStudyPlanSource,
  getPersonalPlanInstance,
  setPlannerRepositoryForTesting,
} from '@/server/learning-planner/planner-service';
import { MemoryPlannerRepository } from '@/server/learning-planner/memory-planner-repository';
import { FirestoreInstitutionRepository } from '@/server/institutions/firestore-institution-repository';
import { MemoryInstitutionRepository } from '@/server/institutions/memory-institution-repository';
import {
  createAcademicAssignment,
  createInstitutionCohort,
  createInstitutionWorkspace,
  distributeAcademicAssignment,
  evaluateAssignmentSubmission,
  getTeacherAuthorisedReport,
  grantPersonalShareConsent,
  leaveInstitutionWorkspace,
  listCohortsForActor,
  listInstitutionsForUser,
  listMembershipsForInstitution,
  listPersonalShareConsentsForLearner,
  listVisibleAssignmentsForLearner,
  listVisibleDistributionsForLearner,
  manageInstitutionMembership,
  publishSelectiveDistribution,
  revokePersonalShareConsent,
  setInstitutionRepositoryForTesting,
  submitAssignmentResponse,
  updateCohortRoster,
} from '@/server/institutions/institution-service';
import { InstitutionRepositoryError } from '@/server/institutions/types';

async function expectInstitutionError(
  promise: Promise<unknown>,
  expectedCode: InstitutionRepositoryError['code'],
): Promise<InstitutionRepositoryError> {
  try {
    await promise;
  } catch (error) {
    expect(error).toBeInstanceOf(InstitutionRepositoryError);
    expect((error as InstitutionRepositoryError).code).toBe(expectedCode);
    return error as InstitutionRepositoryError;
  }
  throw new Error(`Expected InstitutionRepositoryError(${expectedCode}) to be thrown.`);
}

describe('Phase 15 — Institutions & Academic Assignment Engine MVP (P15-01)', () => {
  let instRepo: MemoryInstitutionRepository;
  let auditRepo: MemoryAuditRepository;
  let plannerRepo: MemoryPlannerRepository;
  let entitlementRepo: MemoryEntitlementRepository;

  beforeEach(() => {
    instRepo = new MemoryInstitutionRepository();
    auditRepo = new MemoryAuditRepository();
    plannerRepo = new MemoryPlannerRepository();
    entitlementRepo = new MemoryEntitlementRepository();

    setInstitutionRepositoryForTesting(instRepo);
    setAuditRepositoryForTesting(auditRepo);
    setPlannerRepositoryForTesting(plannerRepo);
    setEntitlementRepositoryForTesting(entitlementRepo);
  });

  afterEach(() => {
    setInstitutionRepositoryForTesting(null);
    setAuditRepositoryForTesting(null);
    setPlannerRepositoryForTesting(null);
    setEntitlementRepositoryForTesting(null);
  });

  describe('1. Universal account, concurrent cross-institution roles & membership !== admin', () => {
    it('supports concurrent distinct roles on one universal userId across multiple institutions', async () => {
      const { institution: instA } = await createInstitutionWorkspace({
        name: 'Oakridge Academy',
        slug: 'oakridge-academy',
        description: 'STEM preparatory institute',
        createdByUserId: 'admin-a',
      });
      const { institution: instB } = await createInstitutionWorkspace({
        name: 'Harbor Conservatory',
        slug: 'harbor-conservatory',
        createdByUserId: 'admin-b',
      });

      // Same universal account `user-multi` is a teacher in Inst A and a student in Inst B
      await manageInstitutionMembership({
        institutionId: instA.id,
        actorUserId: 'admin-a',
        targetUserId: 'user-multi',
        roles: ['teacher'],
        status: 'active',
      });
      await manageInstitutionMembership({
        institutionId: instB.id,
        actorUserId: 'admin-b',
        targetUserId: 'user-multi',
        roles: ['student'],
        status: 'active',
      });

      const memberships = await listInstitutionsForUser('user-multi');
      expect(memberships).toHaveLength(2);

      const entryA = memberships.find((m) => m.institution.id === instA.id);
      const entryB = memberships.find((m) => m.institution.id === instB.id);
      expect(entryA?.membership.roles).toEqual(['teacher']);
      expect(entryB?.membership.roles).toEqual(['student']);
    });

    it('enforces membership !== admin, slug uniqueness, and last-admin protection', async () => {
      const { institution } = await createInstitutionWorkspace({
        name: 'Northgate School',
        slug: 'northgate-school',
        createdByUserId: 'admin-1',
      });

      // Duplicate slug rejected (case/whitespace insensitive normalization)
      await expectInstitutionError(
        createInstitutionWorkspace({
          name: 'Another Northgate',
          slug: 'Northgate-School',
          createdByUserId: 'admin-2',
        }),
        'CONFLICT',
      );

      await manageInstitutionMembership({
        institutionId: institution.id,
        actorUserId: 'admin-1',
        targetUserId: 'teacher-1',
        roles: ['teacher'],
        status: 'active',
      });
      await manageInstitutionMembership({
        institutionId: institution.id,
        actorUserId: 'admin-1',
        targetUserId: 'student-1',
        roles: ['student'],
        status: 'active',
      });

      // Teacher and student cannot administer memberships
      await expectInstitutionError(
        manageInstitutionMembership({
          institutionId: institution.id,
          actorUserId: 'teacher-1',
          targetUserId: 'student-1',
          roles: ['teacher'],
        }),
        'FORBIDDEN',
      );
      await expectInstitutionError(
        manageInstitutionMembership({
          institutionId: institution.id,
          actorUserId: 'student-1',
          targetUserId: 'student-2',
          roles: ['student'],
        }),
        'FORBIDDEN',
      );

      // Cannot strip or deactivate the last active institution_admin while institution is active
      await expectInstitutionError(
        manageInstitutionMembership({
          institutionId: institution.id,
          actorUserId: 'admin-1',
          targetUserId: 'admin-1',
          roles: ['teacher'],
          status: 'active',
        }),
        'CONFLICT',
      );
      await expectInstitutionError(
        manageInstitutionMembership({
          institutionId: institution.id,
          actorUserId: 'admin-1',
          targetUserId: 'admin-1',
          roles: ['institution_admin'],
          status: 'suspended',
        }),
        'CONFLICT',
      );
      await expectInstitutionError(
        leaveInstitutionWorkspace({
          institutionId: institution.id,
          userId: 'admin-1',
        }),
        'CONFLICT',
      );
    });
  });

  describe('2. Strict cross-tenant isolation', () => {
    it('blocks Institution A admins and teachers from reading or mutating Institution B resources', async () => {
      const { institution: instA } = await createInstitutionWorkspace({
        name: 'Institute Alpha',
        slug: 'institute-alpha',
        createdByUserId: 'admin-alpha',
      });
      const { institution: instB } = await createInstitutionWorkspace({
        name: 'Institute Beta',
        slug: 'institute-beta',
        createdByUserId: 'admin-beta',
      });

      await manageInstitutionMembership({
        institutionId: instB.id,
        actorUserId: 'admin-beta',
        targetUserId: 'teacher-beta',
        roles: ['teacher'],
      });
      await manageInstitutionMembership({
        institutionId: instB.id,
        actorUserId: 'admin-beta',
        targetUserId: 'student-beta',
        roles: ['student'],
      });

      const cohortB = await createInstitutionCohort({
        institutionId: instB.id,
        actorUserId: 'teacher-beta',
        kind: 'class',
        name: 'Beta Physics 101',
        code: 'PHY-101',
        academicTerm: '2026-Q4',
        teacherUserIds: ['teacher-beta'],
        studentUserIds: ['student-beta'],
      });

      const assignmentB = await createAcademicAssignment({
        institutionId: instB.id,
        actorUserId: 'teacher-beta',
        cohortId: cohortB.id,
        title: 'Kinematics Lab',
        instructions: 'Submit lab report.',
        referenceKind: 'custom_task',
        permittedCompletionMethods: ['written_response'],
        maxPoints: 50,
      });

      // Inst A admin blocked across Inst B membership, cohort, assignment, and report operations
      await expectInstitutionError(
        listMembershipsForInstitution(instB.id, 'admin-alpha'),
        'FORBIDDEN',
      );
      await expectInstitutionError(
        manageInstitutionMembership({
          institutionId: instB.id,
          actorUserId: 'admin-alpha',
          targetUserId: 'student-alpha',
          roles: ['student'],
        }),
        'FORBIDDEN',
      );
      await expectInstitutionError(
        createInstitutionCohort({
          institutionId: instB.id,
          actorUserId: 'admin-alpha',
          kind: 'group',
          name: 'Rogue Cohort',
          code: 'ROGUE-1',
          academicTerm: '2026-Q4',
        }),
        'FORBIDDEN',
      );
      await expectInstitutionError(
        updateCohortRoster({
          institutionId: instB.id,
          cohortId: cohortB.id,
          actorUserId: 'admin-alpha',
          name: 'Tampered',
        }),
        'FORBIDDEN',
      );
      await expectInstitutionError(
        listCohortsForActor(instB.id, 'admin-alpha'),
        'FORBIDDEN',
      );
      await expectInstitutionError(
        distributeAcademicAssignment({
          institutionId: instB.id,
          assignmentId: assignmentB.id,
          actorUserId: 'admin-alpha',
          distributionTarget: {
            scope: 'cohort',
            cohortIds: [cohortB.id],
            learnerUserIds: [],
          },
        }),
        'FORBIDDEN',
      );
      await expectInstitutionError(
        getTeacherAuthorisedReport({
          institutionId: instB.id,
          assignmentId: assignmentB.id,
          actorUserId: 'admin-alpha',
        }),
        'FORBIDDEN',
      );

      // Inst A cannot reference Cohort B inside Inst A assignment creation/distribution
      const assignmentA = await createAcademicAssignment({
        institutionId: instA.id,
        actorUserId: 'admin-alpha',
        title: 'Alpha Task',
        instructions: 'Read chapter 1.',
        referenceKind: 'document',
        permittedCompletionMethods: ['written_response'],
      });
      await expectInstitutionError(
        distributeAcademicAssignment({
          institutionId: instA.id,
          assignmentId: assignmentA.id,
          actorUserId: 'admin-alpha',
          distributionTarget: {
            scope: 'cohort',
            cohortIds: [cohortB.id],
            learnerUserIds: [],
          },
        }),
        'FORBIDDEN',
      );
      // Inst B assignment ID queried under Inst A yields NOT_FOUND
      await expectInstitutionError(
        distributeAcademicAssignment({
          institutionId: instA.id,
          assignmentId: assignmentB.id,
          actorUserId: 'admin-alpha',
          distributionTarget: {
            scope: 'selected_learners',
            cohortIds: [],
            learnerUserIds: ['admin-alpha'],
          },
        }),
        'NOT_FOUND',
      );
    });
  });

  describe('3. Selective distribution & zero personal-plan takeover (Principles 5 & 6)', () => {
    it('delivers assignments and notices only to targeted cohorts without mutating learner PersonalPlanInstance', async () => {
      const { institution } = await createInstitutionWorkspace({
        name: 'Summit College',
        slug: 'summit-college',
        createdByUserId: 'admin-summit',
      });
      await manageInstitutionMembership({
        institutionId: institution.id,
        actorUserId: 'admin-summit',
        targetUserId: 'teacher-summit',
        roles: ['teacher'],
      });
      await manageInstitutionMembership({
        institutionId: institution.id,
        actorUserId: 'admin-summit',
        targetUserId: 'learner-a',
        roles: ['student'],
      });
      await manageInstitutionMembership({
        institutionId: institution.id,
        actorUserId: 'admin-summit',
        targetUserId: 'learner-b',
        roles: ['student'],
      });

      const cohort1 = await createInstitutionCohort({
        institutionId: institution.id,
        actorUserId: 'teacher-summit',
        kind: 'batch',
        name: 'Batch 1',
        code: 'B1',
        academicTerm: '2026-Q4',
        teacherUserIds: ['teacher-summit'],
        studentUserIds: ['learner-a'],
      });
      await createInstitutionCohort({
        institutionId: institution.id,
        actorUserId: 'teacher-summit',
        kind: 'batch',
        name: 'Batch 2',
        code: 'B2',
        academicTerm: '2026-Q4',
        teacherUserIds: ['teacher-summit'],
        studentUserIds: ['learner-b'],
      });

      // Learner A maintains an independent personal study plan before institutional distribution
      const sourcePlan = await createStudyPlanSource({
        ownerUserId: 'learner-a',
        workspaceScope: 'personal',
        tenantId: null,
        title: 'Learner A Independent Calculus Plan',
        objective: 'Master integration techniques independently.',
        visibility: 'private',
        startDate: '2026-12-01',
        endDate: '2026-12-31',
        dailyTargetMinutes: 45,
        sourceItems: [
          {
            itemId: 'calc-1',
            title: 'Integration by Parts',
            scheduledDate: '2026-12-05',
            durationMinutes: 45,
            recurrence: 'none',
          },
        ],
      });
      const personalInstanceBefore = await adoptStudyPlan(
        sourcePlan.id,
        'learner-a',
      );

      // Broad un-targeted distributions must be rejected
      const draftAssignment = await createAcademicAssignment({
        institutionId: institution.id,
        actorUserId: 'teacher-summit',
        title: 'Cohort 1 Essay',
        instructions: 'Write 500 words on thermodynamics.',
        referenceKind: 'custom_task',
        permittedCompletionMethods: ['written_response'],
        maxPoints: 20,
      });

      await expectInstitutionError(
        distributeAcademicAssignment({
          institutionId: institution.id,
          assignmentId: draftAssignment.id,
          actorUserId: 'teacher-summit',
          distributionTarget: {
            scope: 'cohort',
            cohortIds: [],
            learnerUserIds: [],
          },
        }),
        'VALIDATION_ERROR',
      );
      await expectInstitutionError(
        publishSelectiveDistribution({
          institutionId: institution.id,
          publishedByUserId: 'teacher-summit',
          title: 'Global Spam',
          body: 'Should fail',
          resourceKind: 'notice',
          target: {
            scope: 'selected_learners',
            cohortIds: [],
            learnerUserIds: [],
          },
        }),
        'VALIDATION_ERROR',
      );

      // Selectively distribute assignment and notice to Cohort 1 only
      const distributedAssignment = await distributeAcademicAssignment({
        institutionId: institution.id,
        assignmentId: draftAssignment.id,
        actorUserId: 'teacher-summit',
        cohortId: cohort1.id,
        distributionTarget: {
          scope: 'cohort',
          cohortIds: [cohort1.id],
          learnerUserIds: [],
        },
      });
      await publishSelectiveDistribution({
        institutionId: institution.id,
        publishedByUserId: 'teacher-summit',
        title: 'Batch 1 Lab Room Change',
        body: 'Meet in Room 204.',
        resourceKind: 'schedule_notice',
        target: {
          scope: 'cohort',
          cohortIds: [cohort1.id],
          learnerUserIds: [],
        },
      });

      const visibleToA = await listVisibleAssignmentsForLearner(
        institution.id,
        'learner-a',
      );
      const visibleToB = await listVisibleAssignmentsForLearner(
        institution.id,
        'learner-b',
      );
      expect(visibleToA.map((a) => a.id)).toEqual([distributedAssignment.id]);
      expect(visibleToB).toEqual([]);

      const noticesA = await listVisibleDistributionsForLearner(
        institution.id,
        'learner-a',
      );
      const noticesB = await listVisibleDistributionsForLearner(
        institution.id,
        'learner-b',
      );
      expect(noticesA).toHaveLength(1);
      expect(noticesB).toEqual([]);

      // Un-targeted Learner B cannot submit against Cohort 1's assignment
      await expectInstitutionError(
        submitAssignmentResponse({
          institutionId: institution.id,
          assignmentId: distributedAssignment.id,
          learnerUserId: 'learner-b',
          completionMethod: 'written_response',
          writtenResponse: 'Attempt from un-targeted cohort',
        }),
        'FORBIDDEN',
      );

      // Learner A's PersonalPlanInstance remains completely untouched
      const personalInstanceAfter = await getPersonalPlanInstance(
        personalInstanceBefore.id,
        'learner-a',
      );
      expect(personalInstanceAfter).toEqual(personalInstanceBefore);
    });
  });

  describe('4. Flexible assignment completion & evaluation', () => {
    it('supports multiple completion methods, enforces dueAt/late policy, and guards evaluation boundaries', async () => {
      const { institution } = await createInstitutionWorkspace({
        name: 'Polytechnic Hub',
        slug: 'polytechnic-hub',
        createdByUserId: 'admin-poly',
      });
      await manageInstitutionMembership({
        institutionId: institution.id,
        actorUserId: 'admin-poly',
        targetUserId: 'teacher-poly',
        roles: ['teacher'],
      });
      await manageInstitutionMembership({
        institutionId: institution.id,
        actorUserId: 'admin-poly',
        targetUserId: 'eval-listed',
        roles: ['evaluator'],
      });
      await manageInstitutionMembership({
        institutionId: institution.id,
        actorUserId: 'admin-poly',
        targetUserId: 'eval-unlisted',
        roles: ['evaluator'],
      });
      await manageInstitutionMembership({
        institutionId: institution.id,
        actorUserId: 'admin-poly',
        targetUserId: 'stu-1',
        roles: ['student'],
      });
      await manageInstitutionMembership({
        institutionId: institution.id,
        actorUserId: 'admin-poly',
        targetUserId: 'stu-2',
        roles: ['student'],
      });
      await manageInstitutionMembership({
        institutionId: institution.id,
        actorUserId: 'admin-poly',
        targetUserId: 'stu-3',
        roles: ['student'],
      });

      const flexibleAssignment = await createAcademicAssignment({
        institutionId: institution.id,
        actorUserId: 'teacher-poly',
        evaluatorUserIds: ['eval-listed'],
        title: 'Capstone Multi-Modal Milestone',
        instructions: 'Complete via test attempt, PDF, project link, written response, or attendance.',
        referenceKind: 'test',
        referenceResourceId: 'test-capstone-01',
        permittedCompletionMethods: [
          'test_attempt',
          'pdf_upload_ref',
          'written_response',
          'project_link',
          'attendance',
        ],
        dueAt: '2026-12-10T12:00:00.000Z',
        lateSubmissionAllowed: false,
        maxPoints: 100,
      });

      await distributeAcademicAssignment({
        institutionId: institution.id,
        assignmentId: flexibleAssignment.id,
        actorUserId: 'teacher-poly',
        distributionTarget: {
          scope: 'selected_learners',
          cohortIds: [],
          learnerUserIds: ['stu-1', 'stu-2', 'stu-3'],
        },
      });

      // Unpermitted completion method rejected
      await expectInstitutionError(
        submitAssignmentResponse({
          institutionId: institution.id,
          assignmentId: flexibleAssignment.id,
          learnerUserId: 'stu-1',
          completionMethod: 'practice_set',
          now: new Date('2026-12-09T10:00:00.000Z'),
        }),
        'VALIDATION_ERROR',
      );

      // Late submission rejected when lateSubmissionAllowed: false
      await expectInstitutionError(
        submitAssignmentResponse({
          institutionId: institution.id,
          assignmentId: flexibleAssignment.id,
          learnerUserId: 'stu-1',
          completionMethod: 'written_response',
          writtenResponse: 'Late essay',
          now: new Date('2026-12-10T12:00:01.000Z'),
        }),
        'VALIDATION_ERROR',
      );

      // Diverse permitted methods succeed on time
      const subTestAttempt = await submitAssignmentResponse({
        institutionId: institution.id,
        assignmentId: flexibleAssignment.id,
        learnerUserId: 'stu-1',
        completionMethod: 'test_attempt',
        linkedAttemptId: 'att_9981',
        note: 'Completed linked exam attempt',
        now: new Date('2026-12-09T09:00:00.000Z'),
      });
      const subPdf = await submitAssignmentResponse({
        institutionId: institution.id,
        assignmentId: flexibleAssignment.id,
        learnerUserId: 'stu-2',
        completionMethod: 'pdf_upload_ref',
        artifactRef: 'gcs://bucket/stu-2/capstone.pdf',
        now: new Date('2026-12-09T10:00:00.000Z'),
      });
      const subProject = await submitAssignmentResponse({
        institutionId: institution.id,
        assignmentId: flexibleAssignment.id,
        learnerUserId: 'stu-3',
        completionMethod: 'project_link',
        artifactRef: 'https://example.edu/projects/stu-3',
        now: new Date('2026-12-09T11:00:00.000Z'),
      });

      expect(subTestAttempt.linkedAttemptId).toBe('att_9981');
      expect(subPdf.artifactRef).toBe('gcs://bucket/stu-2/capstone.pdf');
      expect(subProject.completionMethod).toBe('project_link');
      expect(subTestAttempt.history.map((h) => h.action)).toEqual([
        'created',
        'submitted',
      ]);

      // Attendance & written_response also work on a late-allowed assignment
      const lateAllowed = await createAcademicAssignment({
        institutionId: institution.id,
        actorUserId: 'teacher-poly',
        title: 'Seminar Attendance & Reflection',
        instructions: 'Check in or submit brief reflection.',
        referenceKind: 'live_class',
        permittedCompletionMethods: ['attendance', 'written_response'],
        dueAt: '2026-12-01T12:00:00.000Z',
        lateSubmissionAllowed: true,
        maxPoints: 10,
      });
      await distributeAcademicAssignment({
        institutionId: institution.id,
        assignmentId: lateAllowed.id,
        actorUserId: 'teacher-poly',
        distributionTarget: {
          scope: 'selected_learners',
          cohortIds: [],
          learnerUserIds: ['stu-1', 'stu-2'],
        },
      });
      const subAttendance = await submitAssignmentResponse({
        institutionId: institution.id,
        assignmentId: lateAllowed.id,
        learnerUserId: 'stu-1',
        completionMethod: 'attendance',
        now: new Date('2026-12-02T15:00:00.000Z'),
      });
      const subWritten = await submitAssignmentResponse({
        institutionId: institution.id,
        assignmentId: lateAllowed.id,
        learnerUserId: 'stu-2',
        completionMethod: 'written_response',
        writtenResponse: 'Key takeaway from seminar.',
        now: new Date('2026-12-02T15:05:00.000Z'),
      });
      expect(subAttendance.completionMethod).toBe('attendance');
      expect(subWritten.writtenResponse).toBe('Key takeaway from seminar.');

      // Unauthorized student and unlisted evaluator blocked from grading
      await expectInstitutionError(
        evaluateAssignmentSubmission({
          institutionId: institution.id,
          assignmentId: flexibleAssignment.id,
          submissionId: subTestAttempt.id,
          evaluatorUserId: 'stu-2',
          awardedPoints: 95,
        }),
        'FORBIDDEN',
      );
      await expectInstitutionError(
        evaluateAssignmentSubmission({
          institutionId: institution.id,
          assignmentId: flexibleAssignment.id,
          submissionId: subTestAttempt.id,
          evaluatorUserId: 'eval-unlisted',
          awardedPoints: 95,
        }),
        'FORBIDDEN',
      );

      // Out-of-bounds points (> maxPoints or negative) rejected
      await expectInstitutionError(
        evaluateAssignmentSubmission({
          institutionId: institution.id,
          assignmentId: flexibleAssignment.id,
          submissionId: subTestAttempt.id,
          evaluatorUserId: 'eval-listed',
          awardedPoints: 105,
        }),
        'VALIDATION_ERROR',
      );
      await expectInstitutionError(
        evaluateAssignmentSubmission({
          institutionId: institution.id,
          assignmentId: flexibleAssignment.id,
          submissionId: subTestAttempt.id,
          evaluatorUserId: 'eval-listed',
          awardedPoints: -1,
        }),
        'VALIDATION_ERROR',
      );

      // Listed evaluator succeeds -> history tracks created -> submitted -> evaluated
      const evaluated = await evaluateAssignmentSubmission({
        institutionId: institution.id,
        assignmentId: flexibleAssignment.id,
        submissionId: subTestAttempt.id,
        evaluatorUserId: 'eval-listed',
        awardedPoints: 92,
        evaluatorFeedback: 'Strong analytical proof.',
        status: 'evaluated',
      });
      expect(evaluated.status).toBe('evaluated');
      expect(evaluated.awardedPoints).toBe(92);
      expect(evaluated.history.map((h) => h.action)).toEqual([
        'created',
        'submitted',
        'evaluated',
      ]);

      // Teacher can return a submission for revision
      const returned = await evaluateAssignmentSubmission({
        institutionId: institution.id,
        assignmentId: flexibleAssignment.id,
        submissionId: subPdf.id,
        evaluatorUserId: 'teacher-poly',
        awardedPoints: null,
        evaluatorFeedback: 'Please attach missing appendix.',
        status: 'returned',
      });
      expect(returned.status).toBe('returned');
      expect(returned.history.map((h) => h.action)).toEqual([
        'created',
        'submitted',
        'returned',
      ]);
    });
  });

  describe('5. Explicit revocable consent & non-destructive exit', () => {
    it('reflects active/revoked learner consents in teacher reports and preserves personal plans on leave', async () => {
      const { institution } = await createInstitutionWorkspace({
        name: 'Horizon Institute',
        slug: 'horizon-institute',
        createdByUserId: 'admin-hor',
      });
      await manageInstitutionMembership({
        institutionId: institution.id,
        actorUserId: 'admin-hor',
        targetUserId: 'teacher-hor',
        roles: ['teacher'],
      });
      await manageInstitutionMembership({
        institutionId: institution.id,
        actorUserId: 'admin-hor',
        targetUserId: 'learner-hor',
        roles: ['student'],
      });

      const personalSource = await createStudyPlanSource({
        ownerUserId: 'learner-hor',
        workspaceScope: 'personal',
        tenantId: null,
        title: 'Personal LSAT Prep',
        objective: 'Self-paced logic games practice.',
        visibility: 'private',
        startDate: '2026-12-01',
        endDate: '2027-01-15',
        dailyTargetMinutes: 60,
        sourceItems: [
          {
            itemId: 'lsat-1',
            title: 'Grouping Games Set A',
            scheduledDate: '2026-12-04',
            durationMinutes: 60,
            recurrence: 'none',
          },
        ],
      });
      const personalPlan = await adoptStudyPlan(
        personalSource.id,
        'learner-hor',
      );

      const assignment = await createAcademicAssignment({
        institutionId: institution.id,
        actorUserId: 'teacher-hor',
        title: 'Critical Reasoning Diagnostic',
        instructions: 'Complete diagnostic submission.',
        referenceKind: 'practice',
        permittedCompletionMethods: ['written_response'],
        maxPoints: 40,
      });
      await distributeAcademicAssignment({
        institutionId: institution.id,
        assignmentId: assignment.id,
        actorUserId: 'teacher-hor',
        distributionTarget: {
          scope: 'selected_learners',
          cohortIds: [],
          learnerUserIds: ['learner-hor'],
        },
      });
      await publishSelectiveDistribution({
        institutionId: institution.id,
        publishedByUserId: 'teacher-hor',
        title: 'Office Hours Schedule',
        body: 'Thursdays 16:00 UTC.',
        resourceKind: 'notice',
        target: {
          scope: 'selected_learners',
          cohortIds: [],
          learnerUserIds: ['learner-hor'],
        },
      });

      await submitAssignmentResponse({
        institutionId: institution.id,
        assignmentId: assignment.id,
        learnerUserId: 'learner-hor',
        completionMethod: 'written_response',
        writtenResponse: 'Completed diagnostic arguments.',
      });

      // Initially zero consents -> consentedScopes is empty and report shows isolation boundary note
      const reportBeforeConsent = await getTeacherAuthorisedReport({
        institutionId: institution.id,
        assignmentId: assignment.id,
        actorUserId: 'teacher-hor',
      });
      expect(reportBeforeConsent.targetedLearnerCount).toBe(1);
      expect(reportBeforeConsent.submittedCount).toBe(1);
      expect(reportBeforeConsent.evaluatedCount).toBe(0);
      expect(reportBeforeConsent.personalDataBoundaryNote).toContain(
        'strictly isolated',
      );
      expect(reportBeforeConsent.submissions[0]?.consentedScopes).toEqual([]);
      expect(JSON.stringify(reportBeforeConsent)).not.toContain(
        personalPlan.title,
      );

      // Student cannot view teacher report
      await expectInstitutionError(
        getTeacherAuthorisedReport({
          institutionId: institution.id,
          assignmentId: assignment.id,
          actorUserId: 'learner-hor',
        }),
        'FORBIDDEN',
      );

      // Grant consent -> reflected immediately in report & learner consent list
      const granted = await grantPersonalShareConsent({
        institutionId: institution.id,
        learnerUserId: 'learner-hor',
        scope: 'topic_mastery_summary',
      });
      expect(granted.status).toBe('active');
      expect(
        (await listPersonalShareConsentsForLearner('learner-hor', institution.id))
          .map((c) => `${c.scope}:${c.status}`),
      ).toEqual(['topic_mastery_summary:active']);

      const reportWithConsent = await getTeacherAuthorisedReport({
        institutionId: institution.id,
        assignmentId: assignment.id,
        actorUserId: 'teacher-hor',
      });
      expect(reportWithConsent.submissions[0]?.consentedScopes).toEqual([
        'topic_mastery_summary',
      ]);

      // Revoke consent -> consentedScopes drops immediately to []
      const revoked = await revokePersonalShareConsent({
        institutionId: institution.id,
        learnerUserId: 'learner-hor',
        scope: 'topic_mastery_summary',
      });
      expect(revoked.status).toBe('revoked');

      const reportAfterRevoke = await getTeacherAuthorisedReport({
        institutionId: institution.id,
        assignmentId: assignment.id,
        actorUserId: 'teacher-hor',
      });
      expect(reportAfterRevoke.submissions[0]?.consentedScopes).toEqual([]);

      // Leaving institution revokes institutional visibility ONLY, leaving personal study plan untouched
      const leftMembership = await leaveInstitutionWorkspace({
        institutionId: institution.id,
        userId: 'learner-hor',
      });
      expect(leftMembership.status).toBe('left');
      expect(leftMembership.leftAt).not.toBeNull();

      expect(await listInstitutionsForUser('learner-hor')).toEqual([]);
      await expectInstitutionError(
        listVisibleAssignmentsForLearner(institution.id, 'learner-hor'),
        'FORBIDDEN',
      );
      await expectInstitutionError(
        listVisibleDistributionsForLearner(institution.id, 'learner-hor'),
        'FORBIDDEN',
      );

      const intactPersonalPlan = await getPersonalPlanInstance(
        personalPlan.id,
        'learner-hor',
      );
      expect(intactPersonalPlan).toEqual(personalPlan);
    });
  });

  describe('6. Fail-closed FirestoreInstitutionRepository & audit emission', () => {
    it('instantiates cleanly without Firebase env vars and fails closed across repository operations', async () => {
      const firestoreRepo = new FirestoreInstitutionRepository();
      expect(firestoreRepo.providerName).toBe('firestore');
      expect(firestoreRepo.isConfigured()).toBe(false);

      const nowIso = '2026-12-02T00:00:00.000Z';

      await expectInstitutionError(
        firestoreRepo.getInstitutionById('inst_1'),
        'PERSISTENCE_NOT_CONFIGURED',
      );
      await expectInstitutionError(
        firestoreRepo.saveInstitution({
          id: 'inst_1',
          schemaVersion: 1,
          slug: 'fail-closed-test',
          name: 'Fail Closed',
          description: '',
          status: 'active',
          createdByUserId: 'user-1',
          createdAt: nowIso,
          updatedAt: nowIso,
        }),
        'PERSISTENCE_NOT_CONFIGURED',
      );
      await expectInstitutionError(
        firestoreRepo.saveMembership({
          id: 'imem_1',
          schemaVersion: 1,
          institutionId: 'inst_1',
          userId: 'user-1',
          roles: ['institution_admin'],
          status: 'active',
          invitedByUserId: null,
          joinedAt: nowIso,
          leftAt: null,
          createdAt: nowIso,
          updatedAt: nowIso,
        }),
        'PERSISTENCE_NOT_CONFIGURED',
      );
      await expectInstitutionError(
        firestoreRepo.listCohortsByInstitution('inst_1'),
        'PERSISTENCE_NOT_CONFIGURED',
      );
      await expectInstitutionError(
        firestoreRepo.listAssignmentsByInstitution('inst_1'),
        'PERSISTENCE_NOT_CONFIGURED',
      );
      await expectInstitutionError(
        firestoreRepo.listSubmissionsByAssignment('asgn_1'),
        'PERSISTENCE_NOT_CONFIGURED',
      );
      await expectInstitutionError(
        firestoreRepo.listDistributionsByInstitution('inst_1'),
        'PERSISTENCE_NOT_CONFIGURED',
      );
      await expectInstitutionError(
        firestoreRepo.listConsentsByLearner('user-1'),
        'PERSISTENCE_NOT_CONFIGURED',
      );
    });

    it('emits redacted institution.* audit events across core workflows', async () => {
      const { institution } = await createInstitutionWorkspace({
        name: 'Audit Academy',
        slug: 'audit-academy',
        createdByUserId: 'aud-admin',
      });
      await manageInstitutionMembership({
        institutionId: institution.id,
        actorUserId: 'aud-admin',
        targetUserId: 'aud-stu',
        roles: ['student'],
      });
      const cohort = await createInstitutionCohort({
        institutionId: institution.id,
        actorUserId: 'aud-admin',
        kind: 'class',
        name: 'Audit 101',
        code: 'AUD-101',
        academicTerm: '2026-Q4',
        studentUserIds: ['aud-stu'],
      });
      const assignment = await createAcademicAssignment({
        institutionId: institution.id,
        actorUserId: 'aud-admin',
        cohortId: cohort.id,
        title: 'Audit Task',
        instructions: 'Write response.',
        referenceKind: 'custom_task',
        permittedCompletionMethods: ['written_response'],
        maxPoints: 10,
      });
      await distributeAcademicAssignment({
        institutionId: institution.id,
        assignmentId: assignment.id,
        actorUserId: 'aud-admin',
        distributionTarget: {
          scope: 'cohort',
          cohortIds: [cohort.id],
          learnerUserIds: [],
        },
      });
      const submission = await submitAssignmentResponse({
        institutionId: institution.id,
        assignmentId: assignment.id,
        learnerUserId: 'aud-stu',
        completionMethod: 'written_response',
        writtenResponse: 'Submitted',
      });
      await evaluateAssignmentSubmission({
        institutionId: institution.id,
        assignmentId: assignment.id,
        submissionId: submission.id,
        evaluatorUserId: 'aud-admin',
        awardedPoints: 9,
      });
      await grantPersonalShareConsent({
        institutionId: institution.id,
        learnerUserId: 'aud-stu',
        scope: 'practice_summary',
      });

      const events = await auditRepo.listRecent(20);
      const types = new Set(events.map((e) => e.eventType));
      expect(types.has('institution.created')).toBe(true);
      expect(types.has('institution.membership.updated')).toBe(true);
      expect(types.has('institution.cohort.updated')).toBe(true);
      expect(types.has('institution.assignment.created')).toBe(true);
      expect(types.has('institution.assignment.distributed')).toBe(true);
      expect(types.has('institution.assignment.submitted')).toBe(true);
      expect(types.has('institution.assignment.evaluated')).toBe(true);
      expect(types.has('institution.consent.updated')).toBe(true);
    });
  });
});

function createInstitutionSessionAdapter(): SessionAuthAdapter {
  const nowSeconds = Math.floor(Date.now() / 1000);
  const users: Record<
    string,
    { uid: string; email: string; displayName: string }
  > = {
    'cookie-admin-1': {
      uid: 'admin-1',
      email: 'admin1@studybuddy.test',
      displayName: 'Admin One',
    },
    'cookie-admin-2': {
      uid: 'admin-2',
      email: 'admin2@studybuddy.test',
      displayName: 'Admin Two',
    },
    'cookie-teacher-1': {
      uid: 'teacher-1',
      email: 'teacher1@studybuddy.test',
      displayName: 'Teacher One',
    },
    'cookie-evaluator-1': {
      uid: 'evaluator-1',
      email: 'evaluator1@studybuddy.test',
      displayName: 'Evaluator One',
    },
    'cookie-student-1': {
      uid: 'student-1',
      email: 'student1@studybuddy.test',
      displayName: 'Student One',
    },
    'cookie-student-2': {
      uid: 'student-2',
      email: 'student2@studybuddy.test',
      displayName: 'Student Two',
    },
    'cookie-outsider': {
      uid: 'outsider-1',
      email: 'outsider@studybuddy.test',
      displayName: 'Outsider',
    },
  };

  return {
    providerName: 'mock-institution-session-adapter',
    isConfigured: () => true,
    async createSessionCookie() {
      return 'cookie-admin-1';
    },
    async verifySessionCookie(sessionCookie) {
      const matched = users[sessionCookie];
      if (!matched) {
        throw new AuthServiceError('INVALID_TOKEN', 'Invalid session cookie.');
      }
      return {
        uid: matched.uid,
        email: matched.email,
        emailVerified: true,
        displayName: matched.displayName,
        photoURL: null,
        authTime: nowSeconds,
        expiresAt: nowSeconds + 3600,
      };
    },
    async revokeUserSessions() {},
  };
}

function makeInstAuthedHeaders(
  cookie: string,
  includeCsrf = false,
): Record<string, string> {
  const headers: Record<string, string> = {
    cookie: `${SESSION_COOKIE_NAME}=${cookie}`,
    'content-type': 'application/json',
  };
  if (includeCsrf) {
    headers.origin = 'http://localhost:3000';
    headers.host = 'localhost:3000';
    headers[CSRF_HEADER_NAME] = CSRF_HEADER_VALUE;
  }
  return headers;
}

describe('Phase 15 — Institution & Assignment API Routes and UI (P15-02 & P15-03)', () => {
  let instRepo: MemoryInstitutionRepository;
  let auditRepo: MemoryAuditRepository;
  let accessRepo: MemoryAccessRepository;
  let plannerRepo: MemoryPlannerRepository;

  beforeEach(() => {
    instRepo = new MemoryInstitutionRepository();
    auditRepo = new MemoryAuditRepository();
    accessRepo = new MemoryAccessRepository();
    plannerRepo = new MemoryPlannerRepository();

    setSessionServiceForTesting(
      createSessionService(createInstitutionSessionAdapter()),
    );
    setAccessRepositoryForTesting(accessRepo);
    setAuditRepositoryForTesting(auditRepo);
    setInstitutionRepositoryForTesting(instRepo);
    setPlannerRepositoryForTesting(plannerRepo);
  });

  afterEach(() => {
    setSessionServiceForTesting(null);
    setAccessRepositoryForTesting(null);
    setAuditRepositoryForTesting(null);
    setInstitutionRepositoryForTesting(null);
    setPlannerRepositoryForTesting(null);
  });

  it('enforces 401 unauthenticated, 403 CSRF/origin, 400 .strict() Zod validation, non-leaking 404, 503 unconfigured persistence, and Cache-Control: no-store', async () => {
    const unauthWsGet = await workspacesGet(
      new NextRequest('http://localhost:3000/api/workspace/institutions/workspaces'),
    );
    expect(unauthWsGet.status).toBe(401);
    expect(unauthWsGet.headers.get('cache-control')).toBe('no-store');

    const unauthAsgnGet = await assignmentsGet(
      new NextRequest('http://localhost:3000/api/workspace/institutions/assignments'),
    );
    expect(unauthAsgnGet.status).toBe(401);
    expect(unauthAsgnGet.headers.get('cache-control')).toBe('no-store');

    const unauthConsentsGet = await consentsGet(
      new NextRequest('http://localhost:3000/api/workspace/institutions/consents'),
    );
    expect(unauthConsentsGet.status).toBe(401);
    expect(unauthConsentsGet.headers.get('cache-control')).toBe('no-store');

    // Missing CSRF header -> 403 across all 3 POST routes
    const missingCsrf = await workspacesPost(
      new NextRequest('http://localhost:3000/api/workspace/institutions/workspaces', {
        method: 'POST',
        headers: makeInstAuthedHeaders('cookie-admin-1', false),
        body: JSON.stringify({
          action: 'create_institution',
          name: 'CSRF Guard Academy',
          slug: 'csrf-guard-academy',
        }),
      }),
    );
    expect(missingCsrf.status).toBe(403);
    expect(missingCsrf.headers.get('cache-control')).toBe('no-store');

    const missingCsrfAsgn = await assignmentsPost(
      new NextRequest('http://localhost:3000/api/workspace/institutions/assignments', {
        method: 'POST',
        headers: makeInstAuthedHeaders('cookie-admin-1', false),
        body: JSON.stringify({
          action: 'create_assignment',
          institutionId: 'inst_1',
          title: 'CSRF Check',
          referenceKind: 'custom_task',
          permittedCompletionMethods: ['written_response'],
        }),
      }),
    );
    expect(missingCsrfAsgn.status).toBe(403);

    const missingCsrfConsent = await consentsPost(
      new NextRequest('http://localhost:3000/api/workspace/institutions/consents', {
        method: 'POST',
        headers: makeInstAuthedHeaders('cookie-admin-1', false),
        body: JSON.stringify({
          action: 'grant',
          institutionId: 'inst_1',
          scope: 'topic_mastery_summary',
        }),
      }),
    );
    expect(missingCsrfConsent.status).toBe(403);

    // Unknown extra field rejected by .strict() -> 400 across workspaces, assignments, consents
    const strictReject = await workspacesPost(
      new NextRequest('http://localhost:3000/api/workspace/institutions/workspaces', {
        method: 'POST',
        headers: makeInstAuthedHeaders('cookie-admin-1', true),
        body: JSON.stringify({
          action: 'create_institution',
          name: 'Strict Reject Academy',
          slug: 'strict-reject-academy',
          unexpectedRoleOverride: 'super_admin',
        }),
      }),
    );
    expect(strictReject.status).toBe(400);

    const strictRejectAsgn = await assignmentsPost(
      new NextRequest('http://localhost:3000/api/workspace/institutions/assignments', {
        method: 'POST',
        headers: makeInstAuthedHeaders('cookie-admin-1', true),
        body: JSON.stringify({
          action: 'submit_response',
          institutionId: 'inst_1',
          assignmentId: 'asgn_1',
          completionMethod: 'written_response',
          injectedScoreOverride: 100,
        }),
      }),
    );
    expect(strictRejectAsgn.status).toBe(400);

    const strictRejectConsent = await consentsPost(
      new NextRequest('http://localhost:3000/api/workspace/institutions/consents', {
        method: 'POST',
        headers: makeInstAuthedHeaders('cookie-admin-1', true),
        body: JSON.stringify({
          action: 'grant',
          institutionId: 'inst_1',
          scope: 'topic_mastery_summary',
          bypassLearnerConsent: true,
        }),
      }),
    );
    expect(strictRejectConsent.status).toBe(400);

    // Non-leaking 404 on missing institutionId
    const notFoundWs = await workspacesGet(
      new NextRequest(
        'http://localhost:3000/api/workspace/institutions/workspaces?institutionId=inst_missing_999',
        { headers: makeInstAuthedHeaders('cookie-admin-1', false) },
      ),
    );
    expect(notFoundWs.status).toBe(404);

    // Fail-closed 503 when Firestore persistence is unconfigured
    setInstitutionRepositoryForTesting(new FirestoreInstitutionRepository());
    const unconfiguredGet = await workspacesGet(
      new NextRequest('http://localhost:3000/api/workspace/institutions/workspaces', {
        headers: makeInstAuthedHeaders('cookie-admin-1', false),
      }),
    );
    expect(unconfiguredGet.status).toBe(503);
    const unconfiguredBody = (await unconfiguredGet.json()) as {
      error: { code: string };
    };
    expect(unconfiguredBody.error.code).toBe('PERSISTENCE_NOT_CONFIGURED');

    const unconfiguredAsgnGet = await assignmentsGet(
      new NextRequest('http://localhost:3000/api/workspace/institutions/assignments', {
        headers: makeInstAuthedHeaders('cookie-admin-1', false),
      }),
    );
    expect(unconfiguredAsgnGet.status).toBe(503);

    const unconfiguredConsentsGet = await consentsGet(
      new NextRequest('http://localhost:3000/api/workspace/institutions/consents', {
        headers: makeInstAuthedHeaders('cookie-admin-1', false),
      }),
    );
    expect(unconfiguredConsentsGet.status).toBe(503);
  });

  it('runs end-to-end API flow with tenant separation, 409 conflicts, selective distribution, consent revocation, and non-destructive exit', async () => {
    // Seed student-1 personal study plan to verify institutional operations & exit keep it untouched
    const personalSource = await createStudyPlanSource({
      ownerUserId: 'student-1',
      workspaceScope: 'personal',
      tenantId: null,
      title: 'Personal Calculus Prep',
      objective: 'Independent self-paced study.',
      visibility: 'private',
      startDate: '2026-12-01',
      endDate: '2027-01-10',
      dailyTargetMinutes: 45,
      sourceItems: [
        {
          itemId: 'calc-1',
          title: 'Limits & Continuity',
          scheduledDate: '2026-12-03',
          durationMinutes: 45,
          recurrence: 'none',
        },
      ],
    });
    const personalPlan = await adoptStudyPlan(personalSource.id, 'student-1');

    // 1. admin-1 creates institution
    const createInstRes = await workspacesPost(
      new NextRequest('http://localhost:3000/api/workspace/institutions/workspaces', {
        method: 'POST',
        headers: makeInstAuthedHeaders('cookie-admin-1', true),
        body: JSON.stringify({
          action: 'create_institution',
          name: 'Aurora Science Academy',
          slug: 'aurora-science',
          description: 'STEM secondary cohort academy.',
        }),
      }),
    );
    expect(createInstRes.status).toBe(201);
    const { institution } = (await createInstRes.json()) as {
      institution: { id: string; slug: string };
    };

    // Duplicate slug -> 409
    const dupSlugRes = await workspacesPost(
      new NextRequest('http://localhost:3000/api/workspace/institutions/workspaces', {
        method: 'POST',
        headers: makeInstAuthedHeaders('cookie-admin-1', true),
        body: JSON.stringify({
          action: 'create_institution',
          name: 'Aurora Clone',
          slug: 'aurora-science',
        }),
      }),
    );
    expect(dupSlugRes.status).toBe(409);

    // Last-admin protection -> 409
    const lastAdminLeaveRes = await workspacesPost(
      new NextRequest('http://localhost:3000/api/workspace/institutions/workspaces', {
        method: 'POST',
        headers: makeInstAuthedHeaders('cookie-admin-1', true),
        body: JSON.stringify({
          action: 'leave_institution',
          institutionId: institution.id,
        }),
      }),
    );
    expect(lastAdminLeaveRes.status).toBe(409);

    // 2. admin-1 adds teacher-1, student-1, student-2
    for (const member of [
      { targetUserId: 'teacher-1', roles: ['teacher'] },
      { targetUserId: 'student-1', roles: ['student'] },
      { targetUserId: 'student-2', roles: ['student'] },
    ]) {
      const memRes = await workspacesPost(
        new NextRequest('http://localhost:3000/api/workspace/institutions/workspaces', {
          method: 'POST',
          headers: makeInstAuthedHeaders('cookie-admin-1', true),
          body: JSON.stringify({
            action: 'manage_membership',
            institutionId: institution.id,
            targetUserId: member.targetUserId,
            roles: member.roles,
          }),
        }),
      );
      expect(memRes.status).toBe(200);
    }

    // membership !== admin: student-1 and teacher-1 get 403 managing memberships
    const studentAdminTry = await workspacesPost(
      new NextRequest('http://localhost:3000/api/workspace/institutions/workspaces', {
        method: 'POST',
        headers: makeInstAuthedHeaders('cookie-student-1', true),
        body: JSON.stringify({
          action: 'manage_membership',
          institutionId: institution.id,
          targetUserId: 'outsider-1',
          roles: ['student'],
        }),
      }),
    );
    expect(studentAdminTry.status).toBe(403);

    // outsider-1 gets 403 reading workspace
    const outsiderGet = await workspacesGet(
      new NextRequest(
        `http://localhost:3000/api/workspace/institutions/workspaces?institutionId=${institution.id}`,
        { headers: makeInstAuthedHeaders('cookie-outsider', false) },
      ),
    );
    expect(outsiderGet.status).toBe(403);

    // 3. Create Cohort 1 (student-1) & Cohort 2 (student-2)
    const c1Res = await workspacesPost(
      new NextRequest('http://localhost:3000/api/workspace/institutions/workspaces', {
        method: 'POST',
        headers: makeInstAuthedHeaders('cookie-teacher-1', true),
        body: JSON.stringify({
          action: 'create_cohort',
          institutionId: institution.id,
          kind: 'class',
          name: 'Cohort Alpha',
          code: 'ALPHA-1',
          academicTerm: '2026-Q4',
          teacherUserIds: ['teacher-1'],
          studentUserIds: ['student-1'],
        }),
      }),
    );
    expect(c1Res.status).toBe(201);
    const { cohort: cohort1 } = (await c1Res.json()) as {
      cohort: { id: string };
    };

    const c2Res = await workspacesPost(
      new NextRequest('http://localhost:3000/api/workspace/institutions/workspaces', {
        method: 'POST',
        headers: makeInstAuthedHeaders('cookie-teacher-1', true),
        body: JSON.stringify({
          action: 'create_cohort',
          institutionId: institution.id,
          kind: 'class',
          name: 'Cohort Beta',
          code: 'BETA-1',
          academicTerm: '2026-Q4',
          teacherUserIds: ['teacher-1'],
          studentUserIds: ['student-2'],
        }),
      }),
    );
    expect(c2Res.status).toBe(201);

    // 4. teacher-1 authors 2 assignments: one cohort-targeted on time, one past-due strict cutoff
    const asgnCreateRes = await assignmentsPost(
      new NextRequest('http://localhost:3000/api/workspace/institutions/assignments', {
        method: 'POST',
        headers: makeInstAuthedHeaders('cookie-teacher-1', true),
        body: JSON.stringify({
          action: 'create_assignment',
          institutionId: institution.id,
          cohortId: cohort1.id,
          title: 'Kinematics Lab Report',
          instructions: 'Submit your experimental analysis.',
          referenceKind: 'custom_task',
          permittedCompletionMethods: ['written_response', 'project_link'],
          maxPoints: 50,
        }),
      }),
    );
    expect(asgnCreateRes.status).toBe(201);
    const { assignment } = (await asgnCreateRes.json()) as {
      assignment: { id: string };
    };

    const distRes = await assignmentsPost(
      new NextRequest('http://localhost:3000/api/workspace/institutions/assignments', {
        method: 'POST',
        headers: makeInstAuthedHeaders('cookie-teacher-1', true),
        body: JSON.stringify({
          action: 'distribute_assignment',
          institutionId: institution.id,
          assignmentId: assignment.id,
          distributionTarget: {
            scope: 'cohort',
            cohortIds: [cohort1.id],
            learnerUserIds: [],
          },
        }),
      }),
    );
    expect(distRes.status).toBe(200);

    // Selective notice published to Cohort 1 only via API
    const noticeRes = await assignmentsPost(
      new NextRequest('http://localhost:3000/api/workspace/institutions/assignments', {
        method: 'POST',
        headers: makeInstAuthedHeaders('cookie-teacher-1', true),
        body: JSON.stringify({
          action: 'publish_distribution',
          institutionId: institution.id,
          title: 'Cohort Alpha Lab Safety Notice',
          body: 'Bring safety goggles to Room 102.',
          resourceKind: 'notice',
          target: {
            scope: 'cohort',
            cohortIds: [cohort1.id],
            learnerUserIds: [],
          },
        }),
      }),
    );
    expect(noticeRes.status).toBe(201);

    // Past-due strict assignment -> late submit returns 409
    const pastDueCreateRes = await assignmentsPost(
      new NextRequest('http://localhost:3000/api/workspace/institutions/assignments', {
        method: 'POST',
        headers: makeInstAuthedHeaders('cookie-teacher-1', true),
        body: JSON.stringify({
          action: 'create_assignment',
          institutionId: institution.id,
          title: 'Closed Quiz Window',
          referenceKind: 'test',
          permittedCompletionMethods: ['written_response'],
          dueAt: '2020-01-01T00:00:00.000Z',
          lateSubmissionAllowed: false,
          maxPoints: 10,
        }),
      }),
    );
    expect(pastDueCreateRes.status).toBe(201);
    const { assignment: pastDueAsgn } = (await pastDueCreateRes.json()) as {
      assignment: { id: string };
    };
    await assignmentsPost(
      new NextRequest('http://localhost:3000/api/workspace/institutions/assignments', {
        method: 'POST',
        headers: makeInstAuthedHeaders('cookie-teacher-1', true),
        body: JSON.stringify({
          action: 'distribute_assignment',
          institutionId: institution.id,
          assignmentId: pastDueAsgn.id,
          distributionTarget: {
            scope: 'cohort',
            cohortIds: [cohort1.id],
            learnerUserIds: [],
          },
        }),
      }),
    );

    const lateSubmitRes = await assignmentsPost(
      new NextRequest('http://localhost:3000/api/workspace/institutions/assignments', {
        method: 'POST',
        headers: makeInstAuthedHeaders('cookie-student-1', true),
        body: JSON.stringify({
          action: 'submit_response',
          institutionId: institution.id,
          assignmentId: pastDueAsgn.id,
          completionMethod: 'written_response',
          writtenResponse: 'Too late!',
        }),
      }),
    );
    expect(lateSubmitRes.status).toBe(409);

    // 5. Selective visibility check: student-1 sees Kinematics Lab Report & notice, student-2 sees NEITHER
    const stu1FeedRes = await assignmentsGet(
      new NextRequest(
        `http://localhost:3000/api/workspace/institutions/assignments?institutionId=${institution.id}`,
        { headers: makeInstAuthedHeaders('cookie-student-1', false) },
      ),
    );
    expect(stu1FeedRes.status).toBe(200);
    const stu1Feed = (await stu1FeedRes.json()) as {
      assignments: Array<{ id: string }>;
      distributions: Array<{ title: string }>;
    };
    expect(stu1Feed.assignments.some((a) => a.id === assignment.id)).toBe(true);
    expect(stu1Feed.distributions).toHaveLength(1);
    expect(stu1Feed.distributions[0]?.title).toBe('Cohort Alpha Lab Safety Notice');

    const stu2FeedRes = await assignmentsGet(
      new NextRequest(
        `http://localhost:3000/api/workspace/institutions/assignments?institutionId=${institution.id}`,
        { headers: makeInstAuthedHeaders('cookie-student-2', false) },
      ),
    );
    expect(stu2FeedRes.status).toBe(200);
    const stu2Feed = (await stu2FeedRes.json()) as {
      assignments: Array<{ id: string }>;
      distributions: Array<{ title: string }>;
    };
    expect(stu2Feed.assignments).toHaveLength(0);
    expect(stu2Feed.distributions).toHaveLength(0);

    // Student-1 personal study plan items remain byte-for-byte untouched after selective distribution
    const planAfterDistribution = await getPersonalPlanInstance(
      personalPlan.id,
      'student-1',
    );
    expect(JSON.stringify(planAfterDistribution.items)).toBe(
      JSON.stringify(personalPlan.items),
    );

    // Unpermitted completion method -> 400
    const badMethodRes = await assignmentsPost(
      new NextRequest('http://localhost:3000/api/workspace/institutions/assignments', {
        method: 'POST',
        headers: makeInstAuthedHeaders('cookie-student-1', true),
        body: JSON.stringify({
          action: 'submit_response',
          institutionId: institution.id,
          assignmentId: assignment.id,
          completionMethod: 'attendance',
        }),
      }),
    );
    expect(badMethodRes.status).toBe(400);

    // student-1 submits cleanly -> teacher-1 evaluates
    const submitRes = await assignmentsPost(
      new NextRequest('http://localhost:3000/api/workspace/institutions/assignments', {
        method: 'POST',
        headers: makeInstAuthedHeaders('cookie-student-1', true),
        body: JSON.stringify({
          action: 'submit_response',
          institutionId: institution.id,
          assignmentId: assignment.id,
          completionMethod: 'written_response',
          writtenResponse: 'Acceleration measured at 9.81 m/s^2.',
          note: 'Initial lab upload',
        }),
      }),
    );
    expect(submitRes.status).toBe(200);
    const { submission } = (await submitRes.json()) as {
      submission: { id: string; history: Array<{ action: string }> };
    };
    expect(submission.history.map((h) => h.action)).toEqual(['created', 'submitted']);

    // Student cannot evaluate -> 403
    const stuEvalRes = await assignmentsPost(
      new NextRequest('http://localhost:3000/api/workspace/institutions/assignments', {
        method: 'POST',
        headers: makeInstAuthedHeaders('cookie-student-1', true),
        body: JSON.stringify({
          action: 'evaluate_submission',
          institutionId: institution.id,
          assignmentId: assignment.id,
          submissionId: submission.id,
          awardedPoints: 50,
        }),
      }),
    );
    expect(stuEvalRes.status).toBe(403);

    // Evaluator bounds: > maxPoints (50) and < 0 rejected with 400
    const overPointsEvalRes = await assignmentsPost(
      new NextRequest('http://localhost:3000/api/workspace/institutions/assignments', {
        method: 'POST',
        headers: makeInstAuthedHeaders('cookie-teacher-1', true),
        body: JSON.stringify({
          action: 'evaluate_submission',
          institutionId: institution.id,
          assignmentId: assignment.id,
          submissionId: submission.id,
          awardedPoints: 55,
        }),
      }),
    );
    expect(overPointsEvalRes.status).toBe(400);

    const negativePointsEvalRes = await assignmentsPost(
      new NextRequest('http://localhost:3000/api/workspace/institutions/assignments', {
        method: 'POST',
        headers: makeInstAuthedHeaders('cookie-teacher-1', true),
        body: JSON.stringify({
          action: 'evaluate_submission',
          institutionId: institution.id,
          assignmentId: assignment.id,
          submissionId: submission.id,
          awardedPoints: -5,
        }),
      }),
    );
    expect(negativePointsEvalRes.status).toBe(400);

    const evalRes = await assignmentsPost(
      new NextRequest('http://localhost:3000/api/workspace/institutions/assignments', {
        method: 'POST',
        headers: makeInstAuthedHeaders('cookie-teacher-1', true),
        body: JSON.stringify({
          action: 'evaluate_submission',
          institutionId: institution.id,
          assignmentId: assignment.id,
          submissionId: submission.id,
          awardedPoints: 47,
          evaluatorFeedback: 'Excellent error bars analysis.',
        }),
      }),
    );
    expect(evalRes.status).toBe(200);
    const { submission: evaluatedSub } = (await evalRes.json()) as {
      submission: { history: Array<{ action: string }> };
    };
    expect(evaluatedSub.history.map((h) => h.action)).toEqual([
      'created',
      'submitted',
      'evaluated',
    ]);

    // 6. Consent lifecycle reflected in authorised teacher report; student-1 cannot view teacher report
    const stuReportTry = await assignmentsGet(
      new NextRequest(
        `http://localhost:3000/api/workspace/institutions/assignments?mode=report&institutionId=${institution.id}&assignmentId=${assignment.id}`,
        { headers: makeInstAuthedHeaders('cookie-student-1', false) },
      ),
    );
    expect(stuReportTry.status).toBe(403);

    const grantRes = await consentsPost(
      new NextRequest('http://localhost:3000/api/workspace/institutions/consents', {
        method: 'POST',
        headers: makeInstAuthedHeaders('cookie-student-1', true),
        body: JSON.stringify({
          action: 'grant',
          institutionId: institution.id,
          scope: 'topic_mastery_summary',
        }),
      }),
    );
    expect(grantRes.status).toBe(200);

    const reportWithConsentRes = await assignmentsGet(
      new NextRequest(
        `http://localhost:3000/api/workspace/institutions/assignments?mode=report&institutionId=${institution.id}&assignmentId=${assignment.id}`,
        { headers: makeInstAuthedHeaders('cookie-teacher-1', false) },
      ),
    );
    expect(reportWithConsentRes.status).toBe(200);
    const { report: reportWithConsent } = (await reportWithConsentRes.json()) as {
      report: {
        submissions: Array<{ consentedScopes: string[] }>;
        personalDataBoundaryNote: string;
      };
    };
    expect(reportWithConsent.submissions[0]?.consentedScopes).toEqual([
      'topic_mastery_summary',
    ]);
    expect(reportWithConsent.personalDataBoundaryNote).toContain('strictly isolated');
    expect(JSON.stringify(reportWithConsent)).not.toContain('Personal Calculus Prep');

    const revokeRes = await consentsPost(
      new NextRequest('http://localhost:3000/api/workspace/institutions/consents', {
        method: 'POST',
        headers: makeInstAuthedHeaders('cookie-student-1', true),
        body: JSON.stringify({
          action: 'revoke',
          institutionId: institution.id,
          scope: 'topic_mastery_summary',
        }),
      }),
    );
    expect(revokeRes.status).toBe(200);

    const reportRevokedRes = await assignmentsGet(
      new NextRequest(
        `http://localhost:3000/api/workspace/institutions/assignments?mode=report&institutionId=${institution.id}&assignmentId=${assignment.id}`,
        { headers: makeInstAuthedHeaders('cookie-teacher-1', false) },
      ),
    );
    const { report: reportRevoked } = (await reportRevokedRes.json()) as {
      report: { submissions: Array<{ consentedScopes: string[] }> };
    };
    expect(reportRevoked.submissions[0]?.consentedScopes).toEqual([]);

    // 7. student-1 leaves institution non-destructively -> loses institutional access, personal plan preserved
    const leaveRes = await workspacesPost(
      new NextRequest('http://localhost:3000/api/workspace/institutions/workspaces', {
        method: 'POST',
        headers: makeInstAuthedHeaders('cookie-student-1', true),
        body: JSON.stringify({
          action: 'leave_institution',
          institutionId: institution.id,
        }),
      }),
    );
    expect(leaveRes.status).toBe(200);

    const postLeaveWsGet = await workspacesGet(
      new NextRequest(
        `http://localhost:3000/api/workspace/institutions/workspaces?institutionId=${institution.id}`,
        { headers: makeInstAuthedHeaders('cookie-student-1', false) },
      ),
    );
    expect(postLeaveWsGet.status).toBe(403);

    const postLeaveAsgnGet = await assignmentsGet(
      new NextRequest(
        `http://localhost:3000/api/workspace/institutions/assignments?institutionId=${institution.id}`,
        { headers: makeInstAuthedHeaders('cookie-student-1', false) },
      ),
    );
    expect(postLeaveAsgnGet.status).toBe(403);

    const intactPlan = await getPersonalPlanInstance(personalPlan.id, 'student-1');
    expect(intactPlan).toEqual(personalPlan);
  });

  it('enforces multi-tenant isolation, concurrent universal-account roles, evaluator-role restrictions, and last-admin 409 guards via API routes (P15-03)', async () => {
    // Institution A created by admin-1; Institution B created by admin-2
    const instARes = await workspacesPost(
      new NextRequest('http://localhost:3000/api/workspace/institutions/workspaces', {
        method: 'POST',
        headers: makeInstAuthedHeaders('cookie-admin-1', true),
        body: JSON.stringify({
          action: 'create_institution',
          name: 'Alpha Multi-Tenant Institute',
          slug: 'alpha-multi-tenant',
        }),
      }),
    );
    expect(instARes.status).toBe(201);
    const { institution: instA } = (await instARes.json()) as {
      institution: { id: string };
    };

    const instBRes = await workspacesPost(
      new NextRequest('http://localhost:3000/api/workspace/institutions/workspaces', {
        method: 'POST',
        headers: makeInstAuthedHeaders('cookie-admin-2', true),
        body: JSON.stringify({
          action: 'create_institution',
          name: 'Beta Multi-Tenant Institute',
          slug: 'beta-multi-tenant',
        }),
      }),
    );
    expect(instBRes.status).toBe(201);
    const { institution: instB } = (await instBRes.json()) as {
      institution: { id: string };
    };

    // Universal account `teacher-1` holds `teacher` in Inst A and `student` in Inst B; `evaluator-1` holds `evaluator` in Inst A
    await workspacesPost(
      new NextRequest('http://localhost:3000/api/workspace/institutions/workspaces', {
        method: 'POST',
        headers: makeInstAuthedHeaders('cookie-admin-1', true),
        body: JSON.stringify({
          action: 'manage_membership',
          institutionId: instA.id,
          targetUserId: 'teacher-1',
          roles: ['teacher'],
        }),
      }),
    );
    await workspacesPost(
      new NextRequest('http://localhost:3000/api/workspace/institutions/workspaces', {
        method: 'POST',
        headers: makeInstAuthedHeaders('cookie-admin-1', true),
        body: JSON.stringify({
          action: 'manage_membership',
          institutionId: instA.id,
          targetUserId: 'evaluator-1',
          roles: ['evaluator'],
        }),
      }),
    );
    await workspacesPost(
      new NextRequest('http://localhost:3000/api/workspace/institutions/workspaces', {
        method: 'POST',
        headers: makeInstAuthedHeaders('cookie-admin-2', true),
        body: JSON.stringify({
          action: 'manage_membership',
          institutionId: instB.id,
          targetUserId: 'teacher-1',
          roles: ['student'],
        }),
      }),
    );

    // Verify `teacher-1` universal account lists both concurrent memberships via API
    const multiListRes = await workspacesGet(
      new NextRequest('http://localhost:3000/api/workspace/institutions/workspaces', {
        headers: makeInstAuthedHeaders('cookie-teacher-1', false),
      }),
    );
    expect(multiListRes.status).toBe(200);
    const multiList = (await multiListRes.json()) as {
      institutions: Array<{
        institution: { id: string };
        membership: { roles: string[] };
      }>;
    };
    expect(multiList.institutions).toHaveLength(2);
    expect(
      multiList.institutions.find((i) => i.institution.id === instA.id)?.membership
        .roles,
    ).toEqual(['teacher']);
    expect(
      multiList.institutions.find((i) => i.institution.id === instB.id)?.membership
        .roles,
    ).toEqual(['student']);

    // Teacher, evaluator, and foreign-institution admin (admin-2) all receive 403 on manage_membership in Inst A
    for (const cookie of [
      'cookie-teacher-1',
      'cookie-evaluator-1',
      'cookie-admin-2',
    ]) {
      const manageTry = await workspacesPost(
        new NextRequest('http://localhost:3000/api/workspace/institutions/workspaces', {
          method: 'POST',
          headers: makeInstAuthedHeaders(cookie, true),
          body: JSON.stringify({
            action: 'manage_membership',
            institutionId: instA.id,
            targetUserId: 'student-2',
            roles: ['student'],
          }),
        }),
      );
      expect(manageTry.status).toBe(403);
    }

    // Foreign admin (admin-2) receives 403 on Inst A workspace read, cohort creation, assignment creation, and manage mode
    const foreignReadWs = await workspacesGet(
      new NextRequest(
        `http://localhost:3000/api/workspace/institutions/workspaces?institutionId=${instA.id}`,
        { headers: makeInstAuthedHeaders('cookie-admin-2', false) },
      ),
    );
    expect(foreignReadWs.status).toBe(403);

    const foreignCreateAsgn = await assignmentsPost(
      new NextRequest('http://localhost:3000/api/workspace/institutions/assignments', {
        method: 'POST',
        headers: makeInstAuthedHeaders('cookie-admin-2', true),
        body: JSON.stringify({
          action: 'create_assignment',
          institutionId: instA.id,
          title: 'Cross-Tenant Injection',
          referenceKind: 'custom_task',
          permittedCompletionMethods: ['written_response'],
        }),
      }),
    );
    expect(foreignCreateAsgn.status).toBe(403);

    // teacher-1 is a teacher in Inst A (can author) but only a student in Inst B (403 on authoring in Inst B)
    const studentInBAuthorTry = await assignmentsPost(
      new NextRequest('http://localhost:3000/api/workspace/institutions/assignments', {
        method: 'POST',
        headers: makeInstAuthedHeaders('cookie-teacher-1', true),
        body: JSON.stringify({
          action: 'create_assignment',
          institutionId: instB.id,
          title: 'Unauthorized Student Authoring in Inst B',
          referenceKind: 'custom_task',
          permittedCompletionMethods: ['written_response'],
        }),
      }),
    );
    expect(studentInBAuthorTry.status).toBe(403);

    // Attempt by last active institution_admin (admin-1) to downgrade own role via API fails closed with 409
    const downgradeSelfAdminRes = await workspacesPost(
      new NextRequest('http://localhost:3000/api/workspace/institutions/workspaces', {
        method: 'POST',
        headers: makeInstAuthedHeaders('cookie-admin-1', true),
        body: JSON.stringify({
          action: 'manage_membership',
          institutionId: instA.id,
          targetUserId: 'admin-1',
          roles: ['teacher'],
          status: 'active',
        }),
      }),
    );
    expect(downgradeSelfAdminRes.status).toBe(409);

    // Non-leaking 404 when querying unknown assignmentId on report endpoint
    const missingReportRes = await assignmentsGet(
      new NextRequest(
        `http://localhost:3000/api/workspace/institutions/assignments?mode=report&institutionId=${instA.id}&assignmentId=asgn_nonexistent_404`,
        { headers: makeInstAuthedHeaders('cookie-teacher-1', false) },
      ),
    );
    expect(missingReportRes.status).toBe(404);
  });

  it('renders InstitutionWorkspaceView and AssignmentsWorkspaceView cleanly via SSR across populated multi-role, non-admin, consent-revoked, teacher-report, filtered-empty, and zero-state recovery surfaces with zero #hex literals and zero @/server/ imports', () => {
    const instSummaryA = {
      institution: {
        id: 'inst_1',
        schemaVersion: 1 as const,
        slug: 'aurora-science',
        name: 'Aurora Science Academy',
        description: 'STEM secondary academy',
        status: 'active' as const,
        createdByUserId: 'admin-1',
        createdAt: '2026-12-02T00:00:00.000Z',
        updatedAt: '2026-12-02T00:00:00.000Z',
      },
      membership: {
        id: 'imem_1',
        schemaVersion: 1 as const,
        institutionId: 'inst_1',
        userId: 'admin-1',
        roles: ['institution_admin' as const, 'teacher' as const],
        status: 'active' as const,
        invitedByUserId: null,
        joinedAt: '2026-12-02T00:00:00.000Z',
        leftAt: null,
        createdAt: '2026-12-02T00:00:00.000Z',
        updatedAt: '2026-12-02T00:00:00.000Z',
      },
    };

    const instSummaryNonAdmin = {
      institution: {
        ...instSummaryA.institution,
        id: 'inst_2',
        slug: 'harbor-conservatory',
        name: 'Harbor Conservatory',
      },
      membership: {
        ...instSummaryA.membership,
        id: 'imem_2',
        institutionId: 'inst_2',
        userId: 'student-1',
        roles: ['student' as const],
      },
    };

    const populatedInstHtml = renderToStaticMarkup(
      createElement(
        ToastProvider,
        { includeViewport: false } as ComponentProps<typeof ToastProvider>,
        createElement(InstitutionWorkspaceView, {
          userId: 'admin-1',
          persistenceConfigured: true,
          initialSelectedInstitutionId: 'inst_1',
          initialInstitutions: [instSummaryA, instSummaryNonAdmin],
          initialMemberships: [instSummaryA.membership],
          initialCohorts: [],
          initialDistributions: [],
          initialConsents: [
            {
              id: 'icns_1',
              schemaVersion: 1,
              institutionId: 'inst_1',
              learnerUserId: 'admin-1',
              scope: 'topic_mastery_summary',
              status: 'active',
              grantedAt: '2026-12-02T00:00:00.000Z',
              revokedAt: null,
              updatedAt: '2026-12-02T00:00:00.000Z',
            },
            {
              id: 'icns_2',
              schemaVersion: 1,
              institutionId: 'inst_1',
              learnerUserId: 'admin-1',
              scope: 'study_plan_progress',
              status: 'revoked',
              grantedAt: '2026-12-01T00:00:00.000Z',
              revokedAt: '2026-12-02T01:00:00.000Z',
              updatedAt: '2026-12-02T01:00:00.000Z',
            },
          ],
          initialError: 'Simulated transient error — unsaved form inputs preserved.',
        }),
      ),
    );
    expect(populatedInstHtml).toContain('Institutions, Roles &amp; Cohorts');
    expect(populatedInstHtml).toContain(
      'Universal Account — Personal &amp; Institutional Data Separated',
    );
    expect(populatedInstHtml).toContain('Aurora Science Academy');
    expect(populatedInstHtml).toContain('Harbor Conservatory');
    expect(populatedInstHtml).toContain('membership !== admin');
    expect(populatedInstHtml).toContain(
      'Your unsaved inputs and active selections have been preserved.',
    );
    expect(populatedInstHtml).toContain('Retry');
    expect(populatedInstHtml).toContain('Dismiss');
    expect(populatedInstHtml).not.toMatch(/#[0-9a-fA-F]{3,8}\b/);

    // Non-admin memberships tab & consent-revoked / leave confirmation tab SSR checks
    const nonAdminMembershipsHtml = renderToStaticMarkup(
      createElement(
        ToastProvider,
        { includeViewport: false } as ComponentProps<typeof ToastProvider>,
        createElement(InstitutionWorkspaceView, {
          userId: 'student-1',
          persistenceConfigured: true,
          initialSelectedInstitutionId: 'inst_2',
          initialInstitutions: [instSummaryNonAdmin],
          initialMemberships: [instSummaryNonAdmin.membership],
          initialActiveTab: 'memberships',
        }),
      ),
    );
    expect(nonAdminMembershipsHtml).toContain('Institution admin role required');
    expect(nonAdminMembershipsHtml).toContain('membership !== admin');
    expect(nonAdminMembershipsHtml).toContain('/app/assignments');
    expect(nonAdminMembershipsHtml).toContain('/app');
    expect(nonAdminMembershipsHtml).not.toMatch(/#[0-9a-fA-F]{3,8}\b/);

    const consentsRevokedAndLeaveHtml = renderToStaticMarkup(
      createElement(
        ToastProvider,
        { includeViewport: false } as ComponentProps<typeof ToastProvider>,
        createElement(InstitutionWorkspaceView, {
          userId: 'admin-1',
          persistenceConfigured: true,
          initialSelectedInstitutionId: 'inst_1',
          initialInstitutions: [instSummaryA],
          initialActiveTab: 'consents',
          initialConsents: [
            {
              id: 'icns_1',
              schemaVersion: 1,
              institutionId: 'inst_1',
              learnerUserId: 'admin-1',
              scope: 'topic_mastery_summary',
              status: 'active',
              grantedAt: '2026-12-02T00:00:00.000Z',
              revokedAt: null,
              updatedAt: '2026-12-02T00:00:00.000Z',
            },
            {
              id: 'icns_2',
              schemaVersion: 1,
              institutionId: 'inst_1',
              learnerUserId: 'admin-1',
              scope: 'study_plan_progress',
              status: 'revoked',
              grantedAt: '2026-12-01T00:00:00.000Z',
              revokedAt: '2026-12-02T01:00:00.000Z',
              updatedAt: '2026-12-02T01:00:00.000Z',
            },
          ],
        }),
      ),
    );
    expect(consentsRevokedAndLeaveHtml).toContain('Shared (active)');
    expect(consentsRevokedAndLeaveHtml).toContain('Private (revoked)');
    expect(consentsRevokedAndLeaveHtml).toContain('Non-Destructive Institution Exit');
    expect(consentsRevokedAndLeaveHtml).toContain('Leave Institution');
    expect(consentsRevokedAndLeaveHtml).not.toMatch(/#[0-9a-fA-F]{3,8}\b/);

    // Non-admin and zero-institutions recovery paths
    const emptyInstHtml = renderToStaticMarkup(
      createElement(
        ToastProvider,
        { includeViewport: false } as ComponentProps<typeof ToastProvider>,
        createElement(InstitutionWorkspaceView, {
          userId: 'learner-1',
          persistenceConfigured: false,
          initialInstitutions: [],
        }),
      ),
    );
    expect(emptyInstHtml).toContain('Institution persistence is not configured');
    expect(emptyInstHtml).toContain('No institutional memberships yet');
    expect(emptyInstHtml).toContain('/app/assignments');
    expect(emptyInstHtml).toContain('/app');
    expect(emptyInstHtml).not.toMatch(/#[0-9a-fA-F]{3,8}\b/);

    const sampleAssignment = {
      id: 'asgn_1',
      schemaVersion: 1 as const,
      institutionId: 'inst_1',
      cohortId: 'cohort_1',
      assignedByUserId: 'teacher-1',
      evaluatorUserIds: ['teacher-1'],
      title: 'Kinematics Lab Report',
      instructions: 'Submit experimental notes.',
      referenceKind: 'custom_task' as const,
      referenceResourceId: null,
      externalResourceUrl: null,
      permittedCompletionMethods: ['written_response' as const],
      dueAt: '2026-12-15T12:00:00.000Z',
      lateSubmissionAllowed: false,
      maxPoints: 50,
      distributionTarget: {
        scope: 'cohort' as const,
        cohortIds: ['cohort_1'],
        learnerUserIds: [],
      },
      status: 'distributed' as const,
      distributedAt: '2026-12-02T00:00:00.000Z',
      createdAt: '2026-12-02T00:00:00.000Z',
      updatedAt: '2026-12-02T00:00:00.000Z',
    };

    const populatedAsgnHtml = renderToStaticMarkup(
      createElement(
        ToastProvider,
        { includeViewport: false } as ComponentProps<typeof ToastProvider>,
        createElement(AssignmentsWorkspaceView, {
          userId: 'student-1',
          persistenceConfigured: true,
          initialInstitutions: [instSummaryA],
          initialSelectedInstitutionId: 'inst_1',
          initialAssignments: [sampleAssignment],
          initialManagedAssignments: [sampleAssignment],
          initialError: 'Simulated submission error — draft response preserved.',
        }),
      ),
    );
    expect(populatedAsgnHtml).toContain('Academic Assignments &amp; Selective Notices');
    expect(populatedAsgnHtml).toContain('Kinematics Lab Report');
    expect(populatedAsgnHtml).toContain(
      'Universal Account — Personal &amp; Institutional Data Separated',
    );
    expect(populatedAsgnHtml).toContain('membership !== admin');
    expect(populatedAsgnHtml).toContain('Strict due-date cutoff');
    expect(populatedAsgnHtml).toContain(
      'Your unsaved responses, evaluation drafts, and active filters remain intact.',
    );
    expect(populatedAsgnHtml).not.toMatch(/#[0-9a-fA-F]{3,8}\b/);

    // Teacher report manage tab SSR check
    const teacherReportAsgnHtml = renderToStaticMarkup(
      createElement(
        ToastProvider,
        { includeViewport: false } as ComponentProps<typeof ToastProvider>,
        createElement(AssignmentsWorkspaceView, {
          userId: 'admin-1',
          persistenceConfigured: true,
          initialInstitutions: [instSummaryA],
          initialSelectedInstitutionId: 'inst_1',
          initialManagedAssignments: [sampleAssignment],
          initialActiveTab: 'manage',
          initialReport: {
            institutionId: 'inst_1',
            assignmentId: 'asgn_1',
            assignmentTitle: 'Kinematics Lab Report',
            targetedLearnerCount: 1,
            submittedCount: 1,
            evaluatedCount: 1,
            submissions: [
              {
                submissionId: 'asub_1',
                learnerUserId: 'student-1',
                completionMethod: 'written_response',
                status: 'evaluated',
                submittedAt: '2026-12-02T02:00:00.000Z',
                awardedPoints: 48,
                evaluatedAt: '2026-12-02T03:00:00.000Z',
                consentedScopes: [],
              },
            ],
            personalDataBoundaryNote:
              'Private personal study plans, notes, bookmarks, and personal exam attempts remain strictly isolated from institutional views.',
          },
        }),
      ),
    );
    expect(teacherReportAsgnHtml).toContain('Teacher Authorised Report');
    expect(teacherReportAsgnHtml).toContain(
      'Private personal study plans, notes, bookmarks, and personal exam attempts remain strictly isolated from institutional views.',
    );
    expect(teacherReportAsgnHtml).toContain(
      'None (revoked or private personal space kept isolated)',
    );
    expect(teacherReportAsgnHtml).not.toMatch(/#[0-9a-fA-F]{3,8}\b/);

    // Filtered-empty state with Reset filters & /app/institutions recovery path
    const filteredEmptyAsgnHtml = renderToStaticMarkup(
      createElement(
        ToastProvider,
        { includeViewport: false } as ComponentProps<typeof ToastProvider>,
        createElement(AssignmentsWorkspaceView, {
          userId: 'student-1',
          persistenceConfigured: true,
          initialAssignments: [sampleAssignment],
          initialSearchQuery: 'nonexistent-query-filter-xyz',
        }),
      ),
    );
    expect(filteredEmptyAsgnHtml).toContain(
      'No assignments match your current filters',
    );
    expect(filteredEmptyAsgnHtml).toContain('Reset filters');
    expect(filteredEmptyAsgnHtml).toContain('/app/institutions');
    expect(filteredEmptyAsgnHtml).not.toMatch(/#[0-9a-fA-F]{3,8}\b/);

    const emptyAsgnHtml = renderToStaticMarkup(
      createElement(
        ToastProvider,
        { includeViewport: false } as ComponentProps<typeof ToastProvider>,
        createElement(AssignmentsWorkspaceView, {
          userId: 'student-1',
          persistenceConfigured: false,
          initialAssignments: [],
        }),
      ),
    );
    expect(emptyAsgnHtml).toContain('Assignment persistence is not configured');
    expect(emptyAsgnHtml).toContain('No assignments selectively distributed to you');
    expect(emptyAsgnHtml).toContain('/app/institutions');
    expect(emptyAsgnHtml).not.toMatch(/#[0-9a-fA-F]{3,8}\b/);

    // Client-safety file scans: zero @/server/ imports and zero #hex literals
    const clientFiles = [
      'src/components/workspace/institutionClientTypes.ts',
      'src/components/workspace/InstitutionWorkspaceView.tsx',
      'src/components/workspace/AssignmentsWorkspaceView.tsx',
    ];
    for (const relPath of clientFiles) {
      const content = readFileSync(resolve(process.cwd(), relPath), 'utf8');
      expect(content).not.toContain('@/server/');
      expect(content).not.toMatch(/#[0-9a-fA-F]{3,8}\b/);
    }
  });
});


