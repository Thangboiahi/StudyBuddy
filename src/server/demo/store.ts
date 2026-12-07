import 'server-only';
import { MemoryAccessRepository } from '@/server/access/memory-access-repository';
import { MemoryAccountRepository } from '@/server/account/memory-account-repository';
import { MemoryAdaptivePlanningRepository } from '@/server/adaptive-planning/memory-adaptive-repository';
import { MemoryAssessmentRepository } from '@/server/assessments/memory-assessment-repository';
import { MemoryAuditRepository } from '@/server/audit/memory-audit-repository';
import { MemoryCalendarSyncRepository } from '@/server/calendar-sync/memory-calendar-sync-repository';
import { MemoryCommerceRepository } from '@/server/commerce/memory-commerce-repository';
import { MemoryCompanionRepository } from '@/server/companion/memory-companion-repository';
import { MemoryDeveloperRepository } from '@/server/developer-platform/memory-developer-repository';
import { MemoryEntitlementRepository } from '@/server/entitlements/memory-entitlement-repository';
import { MemoryEvaluationRepository } from '@/server/evaluation/memory-evaluation-repository';
import { MemoryAttemptRepository } from '@/server/exam-delivery/memory-attempt-repository';
import { MemoryGuardianRepository } from '@/server/guardian/memory-guardian-repository';
import { MemoryInstitutionRepository } from '@/server/institutions/memory-institution-repository';
import { MemoryIntegrationRepository } from '@/server/integrations/memory-integration-repository';
import { MemoryLearnerWorkspaceRepository } from '@/server/learner-workspace/memory-learner-workspace-repository';
import { MemoryLearningLoopRepository } from '@/server/learning-loop/memory-learning-loop-repository';
import { MemoryPlannerRepository } from '@/server/learning-planner/memory-planner-repository';
import { MemoryLiveLearningRepository } from '@/server/live-learning/memory-live-learning-repository';
import { MemoryMarketplaceRepository } from '@/server/marketplace/memory-marketplace-repository';
import { MemoryPlatformOpsRepository } from '@/server/platform-ops/memory-platform-ops-repository';
import { MemoryImportRepository } from '@/server/prompt-studio/memory-import-repository';
import { InMemoryQuestionBankRepository } from '@/server/question-bank/memory-question-bank-repository';
import { MemorySyllabusResourceRepository } from '@/server/syllabus-resources/memory-syllabus-resource-repository';

export interface DemoRepositories {
  readonly access: MemoryAccessRepository;
  readonly account: MemoryAccountRepository;
  readonly adaptivePlanning: MemoryAdaptivePlanningRepository;
  readonly assessments: MemoryAssessmentRepository;
  readonly audit: MemoryAuditRepository;
  readonly calendarSync: MemoryCalendarSyncRepository;
  readonly commerce: MemoryCommerceRepository;
  readonly companion: MemoryCompanionRepository;
  readonly developer: MemoryDeveloperRepository;
  readonly entitlements: MemoryEntitlementRepository;
  readonly evaluation: MemoryEvaluationRepository;
  readonly examDelivery: MemoryAttemptRepository;
  readonly guardian: MemoryGuardianRepository;
  readonly institutions: MemoryInstitutionRepository;
  readonly integrations: MemoryIntegrationRepository;
  readonly learnerWorkspace: MemoryLearnerWorkspaceRepository;
  readonly learningLoop: MemoryLearningLoopRepository;
  readonly learningPlanner: MemoryPlannerRepository;
  readonly liveLearning: MemoryLiveLearningRepository;
  readonly marketplace: MemoryMarketplaceRepository;
  readonly platformOps: MemoryPlatformOpsRepository;
  readonly promptStudio: MemoryImportRepository;
  readonly questionBank: InMemoryQuestionBankRepository;
  readonly syllabusResources: MemorySyllabusResourceRepository;
}

export interface DemoStoreState {
  repositories: DemoRepositories;
  seeded: boolean;
  seedPromise: Promise<void> | null;
}

const DEMO_STORE_GLOBAL_KEY = '__studyBuddyDemoStore';

function createEmptyDemoRepositories(): DemoRepositories {
  return {
    access: new MemoryAccessRepository(),
    account: new MemoryAccountRepository(),
    adaptivePlanning: new MemoryAdaptivePlanningRepository(),
    assessments: new MemoryAssessmentRepository(),
    audit: new MemoryAuditRepository(),
    calendarSync: new MemoryCalendarSyncRepository(),
    commerce: new MemoryCommerceRepository(),
    companion: new MemoryCompanionRepository(),
    developer: new MemoryDeveloperRepository(),
    entitlements: new MemoryEntitlementRepository(),
    evaluation: new MemoryEvaluationRepository(),
    examDelivery: new MemoryAttemptRepository(),
    guardian: new MemoryGuardianRepository(),
    institutions: new MemoryInstitutionRepository(),
    integrations: new MemoryIntegrationRepository(),
    learnerWorkspace: new MemoryLearnerWorkspaceRepository(),
    learningLoop: new MemoryLearningLoopRepository(),
    learningPlanner: new MemoryPlannerRepository(),
    liveLearning: new MemoryLiveLearningRepository(),
    marketplace: new MemoryMarketplaceRepository(),
    platformOps: new MemoryPlatformOpsRepository(),
    promptStudio: new MemoryImportRepository(),
    questionBank: new InMemoryQuestionBankRepository(),
    syllabusResources: new MemorySyllabusResourceRepository(false),
  };
}

export function getDemoStoreState(): DemoStoreState {
  const globalRecord = globalThis as typeof globalThis & {
    [DEMO_STORE_GLOBAL_KEY]?: DemoStoreState;
  };

  if (!globalRecord[DEMO_STORE_GLOBAL_KEY]) {
    globalRecord[DEMO_STORE_GLOBAL_KEY] = {
      repositories: createEmptyDemoRepositories(),
      seeded: false,
      seedPromise: null,
    };
  }

  return globalRecord[DEMO_STORE_GLOBAL_KEY];
}

export function getDemoRepositories(): DemoRepositories {
  return getDemoStoreState().repositories;
}

export function replaceDemoRepositories(): DemoRepositories {
  const state = getDemoStoreState();
  state.repositories = createEmptyDemoRepositories();
  state.seeded = false;
  state.seedPromise = null;
  return state.repositories;
}
