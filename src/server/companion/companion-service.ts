import 'server-only';
import { getActiveAdaptivePlanningRepository } from '@/server/adaptive-planning/adaptive-planning-service';
import type { AdaptivePlanningRepository } from '@/server/adaptive-planning/types';
import { getActiveAssessmentRepository } from '@/server/assessments/assessment-service';
import type { AssessmentRepository } from '@/server/assessments/types';
import {
  AuditEventLogger,
  getActiveAuditRepository,
} from '@/server/audit/audit-service';
import type { AuditEventRepository } from '@/server/audit/types';
import { isDemoModeEnabled } from '@/server/demo/config';
import { getDemoRepositories } from '@/server/demo/store';
import { getActiveAttemptRepository } from '@/server/exam-delivery/exam-delivery-service';
import type { AttemptRepository } from '@/server/exam-delivery/types';
import { getActiveLearningLoopRepository } from '@/server/learning-loop/learning-loop-service';
import {
  WEAK_TOPIC_MASTERY_THRESHOLD_PERCENT,
  type LearningLoopRepository,
} from '@/server/learning-loop/types';
import { getActivePlannerRepository } from '@/server/learning-planner/planner-service';
import type { LearningPlannerRepository } from '@/server/learning-planner/types';
import { buildExternalAiPrompt } from '@/server/prompt-studio/prompt-builder';
import type { PromptTaskKind } from '@/server/prompt-studio/types';
import { getActiveSyllabusResourceRepository } from '@/server/syllabus-resources/syllabus-resource-service';
import type { SyllabusResourceRepository } from '@/server/syllabus-resources/types';
import {
  demoCompanionProvider,
  getActiveCompanionProvider,
} from './companion-provider';
import { FirestoreCompanionRepository } from './firestore-companion-repository';
import { MemoryCompanionRepository } from './memory-companion-repository';
import {
  CompanionServiceError,
  DEFAULT_COMPANION_MONTHLY_QUOTA,
  DEFAULT_COMPANION_POLICY_VERSION,
  VALID_COMPANION_INTENTS,
  assertValidCompanionId,
  normalizeCompanionRoute,
  type CompanionContextSnapshot,
  type CompanionCopilotPromptResult,
  type CompanionExamLockoutState,
  type CompanionExpectedImportKind,
  type CompanionIntentKind,
  type CompanionMessageRecord,
  type CompanionProviderAdapter,
  type CompanionRepository,
  type CompanionUserStateRecord,
  type GenerateCopilotPromptInput,
  type SendCompanionMessageInput,
} from './types';

export const defaultCompanionRepository: CompanionRepository =
  new FirestoreCompanionRepository();

let testingCompanionRepository: CompanionRepository | null = null;

export function getActiveCompanionRepository(): CompanionRepository {
  if (testingCompanionRepository) {
    return testingCompanionRepository;
  }
  if (isDemoModeEnabled()) {
    return getDemoRepositories().companion;
  }
  return defaultCompanionRepository;
}

export function setCompanionRepositoryForTesting(
  repository: CompanionRepository | null,
): void {
  testingCompanionRepository = repository;
}

export interface CompanionServiceDependencies {
  readonly companionRepository?: CompanionRepository;
  readonly attemptRepository?: AttemptRepository;
  readonly assessmentRepository?: AssessmentRepository;
  readonly syllabusRepository?: SyllabusResourceRepository;
  readonly plannerRepository?: LearningPlannerRepository;
  readonly learningLoopRepository?: LearningLoopRepository;
  readonly adaptivePlanningRepository?: AdaptivePlanningRepository;
  readonly provider?: CompanionProviderAdapter;
  readonly auditRepository?: AuditEventRepository;
}

function resolveDeps(deps?: CompanionServiceDependencies) {
  return {
    companionRepository:
      deps?.companionRepository ?? getActiveCompanionRepository(),
    attemptRepository: deps?.attemptRepository ?? getActiveAttemptRepository(),
    assessmentRepository:
      deps?.assessmentRepository ?? getActiveAssessmentRepository(),
    syllabusRepository:
      deps?.syllabusRepository ?? getActiveSyllabusResourceRepository(),
    plannerRepository: deps?.plannerRepository ?? getActivePlannerRepository(),
    learningLoopRepository:
      deps?.learningLoopRepository ?? getActiveLearningLoopRepository(),
    adaptivePlanningRepository:
      deps?.adaptivePlanningRepository ?? getActiveAdaptivePlanningRepository(),
    provider: deps?.provider ?? getActiveCompanionProvider(),
    auditRepository: deps?.auditRepository ?? getActiveAuditRepository(),
  };
}

function assertCompanionPersistenceConfigured(
  repo: CompanionRepository,
): void {
  if (!repo.isConfigured()) {
    throw new CompanionServiceError(
      'PERSISTENCE_NOT_CONFIGURED',
      'AI companion persistence is not configured.',
      503,
    );
  }
}

function defaultUserState(userId: string, nowIso: string): CompanionUserStateRecord {
  return {
    userId,
    schemaVersion: 1,
    integratedAiAccepted: false,
    consentPolicyVersion: DEFAULT_COMPANION_POLICY_VERSION,
    consentAcceptedAt: null,
    quotaMonthlyLimit: DEFAULT_COMPANION_MONTHLY_QUOTA,
    quotaUsedThisPeriod: 0,
    updatedAt: nowIso,
  };
}

function generateMessageId(
  repository: CompanionRepository,
  suffixTag: string,
): string {
  if (repository instanceof MemoryCompanionRepository) {
    return repository.nextMessageId();
  }
  const randomSuffix = Math.random().toString(36).slice(2, 10);
  return `cmp-${suffixTag}-${Date.now()}-${randomSuffix}`;
}

async function resolveTestTitleSafely(
  testId: string,
  publishedSnapshotId: string,
  assessmentRepository: AssessmentRepository,
): Promise<string> {
  if (!assessmentRepository.isConfigured()) {
    return 'Graded Examination';
  }
  try {
    const snapshot =
      await assessmentRepository.getPublishedSnapshotById(publishedSnapshotId);
    if (snapshot?.title) {
      return snapshot.title;
    }
    const draft = await assessmentRepository.getTestById(testId);
    if (draft?.title) {
      return draft.title;
    }
  } catch {
    // Non-fatal fallback; never expose internal storage errors or answer keys.
  }
  return 'Graded Examination';
}

/**
 * Server-authoritative check for whether the user currently has an `in_progress`
 * graded `"examination"` attempt. Practice and revision modes never trigger lockout.
 */
export async function checkActiveExamLockout(
  userId: string,
  deps?: CompanionServiceDependencies,
): Promise<CompanionExamLockoutState> {
  const safeUserId = assertValidCompanionId(userId, 'userId');
  const resolved = resolveDeps(deps);

  if (!resolved.attemptRepository.isConfigured()) {
    return {
      active: false,
      attemptId: null,
      testId: null,
      testTitle: null,
      mode: null,
      lockedReason: null,
    };
  }

  const attempts = await resolved.attemptRepository.listAttempts({
    ownerUserId: safeUserId,
    mode: 'examination',
    status: 'in_progress',
  });

  const activeGradedExam = attempts.find(
    (attempt) =>
      attempt.ownerUserId === safeUserId &&
      attempt.mode === 'examination' &&
      attempt.status === 'in_progress',
  );

  if (!activeGradedExam) {
    return {
      active: false,
      attemptId: null,
      testId: null,
      testTitle: null,
      mode: null,
      lockedReason: null,
    };
  }

  const testTitle = await resolveTestTitleSafely(
    activeGradedExam.testId,
    activeGradedExam.publishedSnapshotId,
    resolved.assessmentRepository,
  );

  return {
    active: true,
    attemptId: activeGradedExam.id,
    testId: activeGradedExam.testId,
    testTitle,
    mode: 'examination',
    lockedReason: `AI Companion is locked while graded examination "${testTitle}" is in progress. Submit your exam attempt to resume companion tools.`,
  };
}

export async function getCompanionContextSnapshot(
  userId: string,
  activeRoute = '/app',
  deps?: CompanionServiceDependencies,
): Promise<CompanionContextSnapshot> {
  const safeUserId = assertValidCompanionId(userId, 'userId');
  const resolved = resolveDeps(deps);
  assertCompanionPersistenceConfigured(resolved.companionRepository);

  const nowIso = new Date().toISOString();
  const safeRoute = normalizeCompanionRoute(activeRoute);

  const [examLockout, storedState, syllabuses, planInstances, topicMasteries, errorEntries] =
    await Promise.all([
      checkActiveExamLockout(safeUserId, deps),
      resolved.companionRepository.getUserState(safeUserId),
      resolved.syllabusRepository.isConfigured()
        ? resolved.syllabusRepository.listSyllabuses({ ownerUserId: safeUserId })
        : Promise.resolve([]),
      resolved.plannerRepository.isConfigured()
        ? resolved.plannerRepository.listPersonalPlanInstancesByOwner(safeUserId)
        : Promise.resolve([]),
      resolved.learningLoopRepository.isConfigured()
        ? resolved.learningLoopRepository.listTopicMasteryByOwner(safeUserId)
        : Promise.resolve([]),
      resolved.adaptivePlanningRepository.isConfigured()
        ? resolved.adaptivePlanningRepository.listErrorEntriesByOwner(
            safeUserId,
            { resolved: false },
          )
        : Promise.resolve([]),
    ]);

  const userState = storedState ?? defaultUserState(safeUserId, nowIso);

  const activeSyllabuses = syllabuses
    .filter((s) => s.ownerUserId === safeUserId)
    .slice(0, 6)
    .map((s) => ({
      id: s.id,
      title: s.title,
      subjectCount: s.subjects.length,
    }));

  const todayIso = nowIso.slice(0, 10);
  const ownedPlans = planInstances.filter((p) => p.ownerUserId === safeUserId);
  const todayTasks: CompanionContextSnapshot['todayTasks'] = [];
  for (const plan of ownedPlans) {
    const todays = plan.items.filter(
      (item) =>
        item.scheduledDate === todayIso &&
        item.status !== 'completed' &&
        item.status !== 'skipped',
    );
    const sourceItems =
      todays.length > 0
        ? todays
        : plan.items.filter((item) => item.status !== 'completed');
    for (const item of sourceItems) {
      todayTasks.push({
        instanceId: plan.id,
        itemId: item.itemId,
        title: item.title,
        status: item.status,
        durationMinutes: item.durationMinutes,
      });
      if (todayTasks.length >= 6) break;
    }
    if (todayTasks.length >= 6) break;
  }

  const weakTopics = topicMasteries
    .filter(
      (tm) =>
        tm.ownerUserId === safeUserId &&
        tm.measuredAssessmentMasteryPercent <
          WEAK_TOPIC_MASTERY_THRESHOLD_PERCENT,
    )
    .sort(
      (a, b) =>
        a.measuredAssessmentMasteryPercent -
        b.measuredAssessmentMasteryPercent,
    )
    .slice(0, 6)
    .map((tm) => ({
      topicId: tm.id,
      topicTitle: tm.topicKey,
      masteryPercent: tm.measuredAssessmentMasteryPercent,
    }));

  const unresolvedErrors = errorEntries
    .filter((entry) => entry.ownerUserId === safeUserId && !entry.resolved)
    .slice(0, 6)
    .map((entry) => ({
      id: entry.id,
      category: entry.category,
      summary: entry.promptSummary,
      topicId: entry.topicTag || null,
    }));

  const runtimeMode: CompanionContextSnapshot['runtimeMode'] =
    isDemoModeEnabled() || resolved.provider === demoCompanionProvider
      ? 'demo'
      : resolved.provider.isConfigured()
        ? 'live_gemini'
        : 'unconfigured';

  const remaining = Math.max(
    0,
    userState.quotaMonthlyLimit - userState.quotaUsedThisPeriod,
  );

  return {
    userId: safeUserId,
    activeRoute: safeRoute,
    runtimeMode,
    examLockout,
    activeSyllabuses,
    todayTasks,
    weakTopics,
    unresolvedErrors,
    consent: {
      integratedAiAccepted: userState.integratedAiAccepted,
      acceptedAt: userState.consentAcceptedAt,
      policyVersion: userState.consentPolicyVersion,
    },
    quota: {
      monthlyLimit: userState.quotaMonthlyLimit,
      usedThisPeriod: userState.quotaUsedThisPeriod,
      remaining,
      externalCopilotCreditsCost: 0,
    },
    privacyBoundaryNote:
      'Companion reads strictly records owned by your personal account. Institutional cohorts, other learners, and unreleased answer keys are never accessed.',
  };
}

export async function listCompanionMessages(
  userId: string,
  limit = 50,
  deps?: CompanionServiceDependencies,
): Promise<CompanionMessageRecord[]> {
  const safeUserId = assertValidCompanionId(userId, 'userId');
  const resolved = resolveDeps(deps);
  assertCompanionPersistenceConfigured(resolved.companionRepository);
  return resolved.companionRepository.listMessagesByOwner(safeUserId, limit);
}

export async function clearCompanionHistory(
  userId: string,
  deps?: CompanionServiceDependencies,
): Promise<{ readonly clearedCount: number }> {
  const safeUserId = assertValidCompanionId(userId, 'userId');
  const resolved = resolveDeps(deps);
  assertCompanionPersistenceConfigured(resolved.companionRepository);
  const clearedCount =
    await resolved.companionRepository.clearMessagesByOwner(safeUserId);
  return { clearedCount };
}

export async function updateCompanionConsent(
  userId: string,
  accepted: boolean,
  policyVersion = DEFAULT_COMPANION_POLICY_VERSION,
  deps?: CompanionServiceDependencies,
): Promise<CompanionUserStateRecord> {
  const safeUserId = assertValidCompanionId(userId, 'userId');
  const trimmedVersion = policyVersion.trim();
  if (trimmedVersion.length === 0 || trimmedVersion.length > 40) {
    throw new CompanionServiceError(
      'VALIDATION_ERROR',
      'policyVersion must be between 1 and 40 characters.',
      400,
    );
  }

  const resolved = resolveDeps(deps);
  assertCompanionPersistenceConfigured(resolved.companionRepository);

  const nowIso = new Date().toISOString();
  const existing = await resolved.companionRepository.getUserState(safeUserId);
  const nextState: CompanionUserStateRecord = {
    userId: safeUserId,
    schemaVersion: 1,
    integratedAiAccepted: accepted === true,
    consentPolicyVersion: trimmedVersion,
    consentAcceptedAt:
      accepted === true ? existing?.consentAcceptedAt ?? nowIso : null,
    quotaMonthlyLimit:
      existing?.quotaMonthlyLimit ?? DEFAULT_COMPANION_MONTHLY_QUOTA,
    quotaUsedThisPeriod: existing?.quotaUsedThisPeriod ?? 0,
    updatedAt: nowIso,
  };

  const saved = await resolved.companionRepository.saveUserState(nextState);

  await AuditEventLogger.logEventBestEffort(
    {
      eventType: 'companion.consent.updated',
      actorUserId: safeUserId,
      actorRoleContext: 'learner',
      tenantId: null,
      targetResourceType: 'companion_state',
      targetResourceId: safeUserId,
      outcome: 'success',
      reasonCode: accepted ? 'AI_CONSENT_GRANTED' : 'AI_CONSENT_REVOKED',
      requestId: `cmp-consent-${Date.now()}`,
      metadata: {
        integratedAiAccepted: saved.integratedAiAccepted,
        policyVersion: saved.consentPolicyVersion,
      },
    },
    resolved.auditRepository,
  );

  return saved;
}

function mapPromptTaskKindFromIntent(
  intent: CompanionIntentKind,
  explicitTaskKind?: PromptTaskKind,
): PromptTaskKind {
  if (explicitTaskKind) {
    return explicitTaskKind;
  }
  switch (intent) {
    case 'plan_adjustment':
      return 'study_plan_generation';
    case 'weak_topic_drill':
      return 'resource_mapping';
    case 'concept_summary':
      return 'book_syllabus_mapping';
    case 'doubt_explanation':
    case 'prompt_recipe':
    default:
      return 'syllabus_extraction';
  }
}

function resolveImportDestination(
  intent: CompanionIntentKind,
  taskKind: PromptTaskKind,
): {
  readonly expectedImportKind: CompanionExpectedImportKind;
  readonly importCentreHref: string;
} {
  if (intent === 'weak_topic_drill') {
    return {
      expectedImportKind: 'question_bank',
      importCentreHref: '/app/question-bank',
    };
  }
  switch (taskKind) {
    case 'study_plan_generation':
      return {
        expectedImportKind: 'study_plan',
        importCentreHref: '/app/imports?artifact=study_plan',
      };
    case 'book_toc_extraction':
    case 'book_syllabus_mapping':
      return {
        expectedImportKind: 'book_syllabus_mapping',
        importCentreHref: '/app/imports?artifact=book_syllabus_mapping',
      };
    case 'resource_mapping':
      return {
        expectedImportKind: 'resource_manifest',
        importCentreHref: '/app/imports?artifact=resource_manifest',
      };
    case 'syllabus_extraction':
    case 'syllabus_hierarchy':
    case 'batch_continuation':
    default:
      return {
        expectedImportKind: 'syllabus',
        importCentreHref: '/app/imports?artifact=syllabus',
      };
  }
}

export async function generateExternalCopilotPrompt(
  userId: string,
  input: GenerateCopilotPromptInput,
  deps?: CompanionServiceDependencies,
): Promise<CompanionCopilotPromptResult> {
  const safeUserId = assertValidCompanionId(userId, 'userId');
  const intent: CompanionIntentKind = input.intent ?? 'prompt_recipe';
  if (!VALID_COMPANION_INTENTS.has(intent)) {
    throw new CompanionServiceError(
      'VALIDATION_ERROR',
      `Invalid companion intent "${String(intent)}".`,
      400,
    );
  }

  const resolved = resolveDeps(deps);
  assertCompanionPersistenceConfigured(resolved.companionRepository);

  const lockout = await checkActiveExamLockout(safeUserId, deps);
  if (lockout.active) {
    await AuditEventLogger.logEventBestEffort(
      {
        eventType: 'companion.lockout.blocked',
        actorUserId: safeUserId,
        actorRoleContext: 'learner',
        tenantId: null,
        targetResourceType: 'test_attempt',
        targetResourceId: lockout.attemptId ?? safeUserId,
        outcome: 'denied',
        reasonCode: 'EXAM_LOCKOUT_ACTIVE',
        requestId: `cmp-lock-${Date.now()}`,
        metadata: {
          mode: 'external_copilot',
          attemptId: lockout.attemptId,
          testId: lockout.testId,
        },
      },
      resolved.auditRepository,
    );
    throw new CompanionServiceError(
      'EXAM_LOCKOUT_ACTIVE',
      lockout.lockedReason ??
        'AI Companion is locked while a graded examination attempt is in progress.',
      423,
      { examLockout: lockout },
    );
  }

  const context = await getCompanionContextSnapshot(
    safeUserId,
    input.activeRoute,
    deps,
  );
  const taskKind = mapPromptTaskKindFromIntent(intent, input.taskKind);
  const destination = resolveImportDestination(intent, taskKind);

  const contextSummary: string[] = [];
  if (context.activeSyllabuses.length > 0) {
    contextSummary.push(
      `Syllabuses: ${context.activeSyllabuses.map((s) => s.title).join(', ')}`,
    );
  }
  if (context.weakTopics.length > 0) {
    contextSummary.push(
      `Weak Topics: ${context.weakTopics.map((w) => `${w.topicTitle} (${w.masteryPercent}%)`).join(', ')}`,
    );
  }
  if (context.unresolvedErrors.length > 0) {
    contextSummary.push(
      `Open Error Notebook Items: ${context.unresolvedErrors.map((e) => `${e.category} — ${e.summary}`).join('; ')}`,
    );
  }
  if (context.todayTasks.length > 0) {
    contextSummary.push(
      `Today Plan Tasks: ${context.todayTasks.map((t) => `${t.title} (${t.durationMinutes}m)`).join('; ')}`,
    );
  }
  if (contextSummary.length === 0) {
    contextSummary.push(
      'No personal syllabuses or weak-topic alerts yet; using starter structure.',
    );
  }

  const sourceNotesParts: string[] = [];
  if (input.topicFocus?.trim()) {
    sourceNotesParts.push(`Topic focus: ${input.topicFocus.trim()}`);
  }
  if (input.targetTool?.trim()) {
    sourceNotesParts.push(`Target external AI tool: ${input.targetTool.trim()}`);
  }
  if (input.customNotes?.trim()) {
    sourceNotesParts.push(`Learner notes: ${input.customNotes.trim()}`);
  }
  sourceNotesParts.push(...contextSummary);

  let promptText: string;
  if (intent === 'weak_topic_drill') {
    const focusLabel =
      input.topicFocus?.trim() ||
      context.weakTopics[0]?.topicTitle ||
      context.activeSyllabuses[0]?.title ||
      'Selected Topic';
    promptText = [
      '=== ZERO-CREDIT EXTERNAL-AI QUESTION DRILL RECIPE ===',
      `Target Topic: ${focusLabel}`,
      `Target Tool: ${input.targetTool?.trim() || 'Any External AI (ChatGPT, Claude, Gemini)'}`,
      '',
      '=== CONTEXT FROM YOUR STUDY BUDDY WORKSPACE ===',
      ...contextSummary.map((line) => `- ${line}`),
      ...(input.customNotes?.trim()
        ? [`- Additional Notes: ${input.customNotes.trim()}`]
        : []),
      '',
      '=== STRICT OUTPUT CONTRACT (Import into Question Bank) ===',
      'Generate 5 practice questions as valid JSON ONLY (no Markdown fences):',
      '{',
      '  "schema_version": "1.0.0",',
      '  "artifact_type": "question_bank",',
      `  "topic_focus": "${focusLabel.replace(/"/g, "'")}",`,
      '  "verification_status": "imported_unverified",',
      '  "questions": [',
      '    {',
      '      "question_type": "single_choice_mcq",',
      '      "stem": "<question text>",',
      '      "options": [{"label": "A", "text": "..."}, {"label": "B", "text": "..."}],',
      '      "correct_label": "A",',
      '      "explanation": "<step-by-step rationale>",',
      '      "difficulty": "medium"',
      '    }',
      '  ]',
      '}',
    ].join('\n');
  } else {
    const built = buildExternalAiPrompt({
      taskKind,
      subject: input.topicFocus?.trim() || context.weakTopics[0]?.topicTitle,
      syllabusTitle: context.activeSyllabuses[0]?.title,
      sourceNotes: sourceNotesParts.join('\n'),
    });
    promptText = built.promptText;
  }

  await AuditEventLogger.logEventBestEffort(
    {
      eventType: 'companion.copilot.generated',
      actorUserId: safeUserId,
      actorRoleContext: 'learner',
      tenantId: null,
      targetResourceType: 'companion_copilot',
      targetResourceId: destination.expectedImportKind,
      outcome: 'success',
      reasonCode: 'EXTERNAL_COPILOT_ZERO_CREDIT_GENERATED',
      requestId: `cmp-copilot-${Date.now()}`,
      metadata: {
        intent,
        taskKind,
        expectedImportKind: destination.expectedImportKind,
        creditsConsumed: 0,
      },
    },
    resolved.auditRepository,
  );

  return {
    taskKind: intent === 'weak_topic_drill' ? 'weak_topic_drill' : taskKind,
    promptText,
    expectedImportKind: destination.expectedImportKind,
    contextSummary,
    creditsConsumed: 0,
    zeroCreditExternalAi: true,
    importCentreHref: destination.importCentreHref,
  };
}

export async function sendIntegratedCompanionMessage(
  userId: string,
  input: SendCompanionMessageInput,
  deps?: CompanionServiceDependencies,
): Promise<{
  readonly userMessage: CompanionMessageRecord;
  readonly assistantMessage: CompanionMessageRecord;
  readonly quota: CompanionContextSnapshot['quota'];
}> {
  const safeUserId = assertValidCompanionId(userId, 'userId');
  const trimmedMessage =
    typeof input.message === 'string' ? input.message.trim() : '';
  if (trimmedMessage.length === 0 || trimmedMessage.length > 2000) {
    throw new CompanionServiceError(
      'VALIDATION_ERROR',
      'message must be between 1 and 2000 characters.',
      400,
    );
  }
  const intent: CompanionIntentKind = input.intent ?? 'doubt_explanation';
  if (!VALID_COMPANION_INTENTS.has(intent)) {
    throw new CompanionServiceError(
      'VALIDATION_ERROR',
      `Invalid companion intent "${String(intent)}".`,
      400,
    );
  }

  const resolved = resolveDeps(deps);
  assertCompanionPersistenceConfigured(resolved.companionRepository);

  // 1. Server-authoritative active graded exam lockout FIRST
  const lockout = await checkActiveExamLockout(safeUserId, deps);
  if (lockout.active) {
    await AuditEventLogger.logEventBestEffort(
      {
        eventType: 'companion.lockout.blocked',
        actorUserId: safeUserId,
        actorRoleContext: 'learner',
        tenantId: null,
        targetResourceType: 'test_attempt',
        targetResourceId: lockout.attemptId ?? safeUserId,
        outcome: 'denied',
        reasonCode: 'EXAM_LOCKOUT_ACTIVE',
        requestId: `cmp-lock-${Date.now()}`,
        metadata: {
          mode: 'integrated_tutor',
          attemptId: lockout.attemptId,
          testId: lockout.testId,
        },
      },
      resolved.auditRepository,
    );
    throw new CompanionServiceError(
      'EXAM_LOCKOUT_ACTIVE',
      lockout.lockedReason ??
        'AI Companion is locked while a graded examination attempt is in progress.',
      423,
      { examLockout: lockout },
    );
  }

  // 2. Explicit user consent check
  const nowIso = new Date().toISOString();
  const userState =
    (await resolved.companionRepository.getUserState(safeUserId)) ??
    defaultUserState(safeUserId, nowIso);

  if (userState.integratedAiAccepted !== true) {
    throw new CompanionServiceError(
      'AI_CONSENT_REQUIRED',
      'Integrated AI Tutor mode requires explicit consent. Accept integrated AI privacy terms or use Zero-Credit External-AI Copilot mode.',
      403,
    );
  }

  // 3. Per-user metered quota check
  if (userState.quotaUsedThisPeriod >= userState.quotaMonthlyLimit) {
    throw new CompanionServiceError(
      'AI_QUOTA_EXCEEDED',
      'Monthly integrated AI companion credit quota reached. Zero-Credit External-AI Copilot mode remains unlimited.',
      429,
    );
  }

  // 4. Provider readiness check (fail-closed if live Gemini key missing in non-demo)
  if (!resolved.provider.isConfigured()) {
    throw new CompanionServiceError(
      'AI_PROVIDER_NOT_CONFIGURED',
      'Integrated AI tutor provider is not configured in this environment. Use Zero-Credit External-AI Copilot mode instead.',
      503,
    );
  }

  // 5. Gather context + history & generate reply (NEVER mutates PersonalPlanInstance)
  const [context, history] = await Promise.all([
    getCompanionContextSnapshot(safeUserId, input.activeRoute, deps),
    resolved.companionRepository.listMessagesByOwner(safeUserId, 12),
  ]);

  const reply = await resolved.provider.generateReply({
    message: trimmedMessage,
    intent,
    context,
    history,
  });

  const userCreatedAt = new Date().toISOString();
  const userMessage = await resolved.companionRepository.appendMessage({
    id: generateMessageId(resolved.companionRepository, 'u'),
    schemaVersion: 1,
    ownerUserId: safeUserId,
    role: 'user',
    mode: 'integrated_tutor',
    intent,
    content: trimmedMessage,
    citations: [],
    suggestedPlanAction: null,
    creditsConsumed: 0,
    providerLabel: reply.providerLabel,
    createdAt: userCreatedAt,
  });

  const assistantCreatedAt = new Date(
    Math.max(Date.now(), Date.parse(userCreatedAt) + 1),
  ).toISOString();
  const assistantMessage = await resolved.companionRepository.appendMessage({
    id: generateMessageId(resolved.companionRepository, 'a'),
    schemaVersion: 1,
    ownerUserId: safeUserId,
    role: 'assistant',
    mode: 'integrated_tutor',
    intent,
    content: reply.replyText,
    citations: reply.citations,
    suggestedPlanAction: reply.suggestedPlanAction,
    creditsConsumed: 1,
    providerLabel: reply.providerLabel,
    createdAt: assistantCreatedAt,
  });

  const updatedState = await resolved.companionRepository.saveUserState({
    ...userState,
    quotaUsedThisPeriod: userState.quotaUsedThisPeriod + 1,
    updatedAt: assistantCreatedAt,
  });

  await AuditEventLogger.logEventBestEffort(
    {
      eventType: 'companion.chat.completed',
      actorUserId: safeUserId,
      actorRoleContext: 'learner',
      tenantId: null,
      targetResourceType: 'companion_message',
      targetResourceId: assistantMessage.id,
      outcome: 'success',
      reasonCode: 'INTEGRATED_TUTOR_COMPLETED',
      requestId: `cmp-chat-${assistantMessage.id}`,
      metadata: {
        intent,
        creditsConsumed: 1,
        citationCount: assistantMessage.citations.length,
        hasSuggestedPlanAction: assistantMessage.suggestedPlanAction !== null,
        quotaUsedThisPeriod: updatedState.quotaUsedThisPeriod,
      },
    },
    resolved.auditRepository,
  );

  const remaining = Math.max(
    0,
    updatedState.quotaMonthlyLimit - updatedState.quotaUsedThisPeriod,
  );

  return {
    userMessage,
    assistantMessage,
    quota: {
      monthlyLimit: updatedState.quotaMonthlyLimit,
      usedThisPeriod: updatedState.quotaUsedThisPeriod,
      remaining,
      externalCopilotCreditsCost: 0,
    },
  };
}
