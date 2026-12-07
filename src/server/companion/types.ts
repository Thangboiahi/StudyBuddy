import 'server-only';
import type { PromptTaskKind } from '@/server/prompt-studio/types';

export type CompanionMode = 'external_copilot' | 'integrated_tutor';

export type CompanionIntentKind =
  | 'doubt_explanation'
  | 'weak_topic_drill'
  | 'plan_adjustment'
  | 'concept_summary'
  | 'prompt_recipe';

export type CompanionExpectedImportKind =
  | 'syllabus'
  | 'book_syllabus_mapping'
  | 'resource_manifest'
  | 'study_plan'
  | 'question_bank';

export const VALID_COMPANION_MODES = new Set<CompanionMode>([
  'external_copilot',
  'integrated_tutor',
]);

export const VALID_COMPANION_INTENTS = new Set<CompanionIntentKind>([
  'doubt_explanation',
  'weak_topic_drill',
  'plan_adjustment',
  'concept_summary',
  'prompt_recipe',
]);

export const DEFAULT_COMPANION_POLICY_VERSION = '2026-12-01';
export const DEFAULT_COMPANION_MONTHLY_QUOTA = 40;

export interface CompanionExamLockoutState {
  readonly active: boolean;
  readonly attemptId: string | null;
  readonly testId: string | null;
  readonly testTitle: string | null;
  readonly mode: 'examination' | null;
  readonly lockedReason: string | null;
}

export interface CompanionContextSnapshot {
  readonly userId: string;
  readonly activeRoute: string;
  readonly runtimeMode: 'demo' | 'live_gemini' | 'unconfigured';
  readonly examLockout: CompanionExamLockoutState;
  readonly activeSyllabuses: Array<{
    readonly id: string;
    readonly title: string;
    readonly subjectCount: number;
  }>;
  readonly todayTasks: Array<{
    readonly instanceId: string;
    readonly itemId: string;
    readonly title: string;
    readonly status: string;
    readonly durationMinutes: number;
  }>;
  readonly weakTopics: Array<{
    readonly topicId: string;
    readonly topicTitle: string;
    readonly masteryPercent: number;
  }>;
  readonly unresolvedErrors: Array<{
    readonly id: string;
    readonly category: string;
    readonly summary: string;
    readonly topicId: string | null;
  }>;
  readonly consent: {
    readonly integratedAiAccepted: boolean;
    readonly acceptedAt: string | null;
    readonly policyVersion: string;
  };
  readonly quota: {
    readonly monthlyLimit: number;
    readonly usedThisPeriod: number;
    readonly remaining: number;
    readonly externalCopilotCreditsCost: 0;
  };
  readonly privacyBoundaryNote: string;
}

export interface CompanionCitation {
  readonly kind: 'syllabus' | 'plan_task' | 'weak_topic' | 'error_notebook';
  readonly refId: string;
  readonly label: string;
}

export interface CompanionSuggestedPlanAction {
  readonly title: string;
  readonly durationMinutes: number;
  readonly targetTopicLabel: string;
  readonly requiresApproval: true;
}

export interface CompanionMessageRecord {
  readonly id: string;
  readonly schemaVersion: 1;
  readonly ownerUserId: string;
  readonly role: 'user' | 'assistant';
  readonly mode: CompanionMode;
  readonly intent: CompanionIntentKind;
  readonly content: string;
  readonly citations: CompanionCitation[];
  readonly suggestedPlanAction: CompanionSuggestedPlanAction | null;
  readonly creditsConsumed: number;
  readonly providerLabel: string;
  readonly createdAt: string;
}

export interface CompanionCopilotPromptResult {
  readonly taskKind: string;
  readonly promptText: string;
  readonly expectedImportKind: CompanionExpectedImportKind;
  readonly contextSummary: string[];
  readonly creditsConsumed: 0;
  readonly zeroCreditExternalAi: true;
  readonly importCentreHref: string;
}

export interface CompanionUserStateRecord {
  readonly userId: string;
  readonly schemaVersion: 1;
  readonly integratedAiAccepted: boolean;
  readonly consentPolicyVersion: string;
  readonly consentAcceptedAt: string | null;
  readonly quotaMonthlyLimit: number;
  readonly quotaUsedThisPeriod: number;
  readonly updatedAt: string;
}

export interface CompanionProviderAdapter {
  isConfigured(): boolean;
  getProviderLabel(): string;
  generateReply(input: {
    readonly message: string;
    readonly intent: CompanionIntentKind;
    readonly context: CompanionContextSnapshot;
    readonly history: CompanionMessageRecord[];
  }): Promise<{
    readonly replyText: string;
    readonly citations: CompanionCitation[];
    readonly suggestedPlanAction: CompanionSuggestedPlanAction | null;
    readonly providerLabel: string;
  }>;
}

export type CompanionErrorCode =
  | 'EXAM_LOCKOUT_ACTIVE'
  | 'AI_CONSENT_REQUIRED'
  | 'AI_QUOTA_EXCEEDED'
  | 'AI_PROVIDER_NOT_CONFIGURED'
  | 'AI_PROVIDER_ERROR'
  | 'PERSISTENCE_NOT_CONFIGURED'
  | 'VALIDATION_ERROR'
  | 'FORBIDDEN'
  | 'COMPANION_STORAGE_ERROR';

export class CompanionServiceError extends Error {
  constructor(
    public readonly code: CompanionErrorCode,
    message: string,
    public readonly httpStatus: number,
    public readonly details?: Record<string, unknown>,
  ) {
    super(message);
    this.name = 'CompanionServiceError';
  }
}

export interface GenerateCopilotPromptInput {
  readonly intent?: CompanionIntentKind;
  readonly taskKind?: PromptTaskKind;
  readonly topicFocus?: string;
  readonly targetTool?: string;
  readonly customNotes?: string;
  readonly activeRoute?: string;
}

export interface SendCompanionMessageInput {
  readonly message: string;
  readonly intent?: CompanionIntentKind;
  readonly activeRoute?: string;
}

export interface CompanionRepository {
  readonly providerName: string;
  isConfigured(): boolean;
  getUserState(userId: string): Promise<CompanionUserStateRecord | null>;
  saveUserState(
    state: CompanionUserStateRecord,
  ): Promise<CompanionUserStateRecord>;
  appendMessage(
    message: CompanionMessageRecord,
  ): Promise<CompanionMessageRecord>;
  listMessagesByOwner(
    ownerUserId: string,
    limit?: number,
  ): Promise<CompanionMessageRecord[]>;
  clearMessagesByOwner(ownerUserId: string): Promise<number>;
}

export function assertValidCompanionId(
  value: string,
  label = 'identifier',
): string {
  const trimmed = typeof value === 'string' ? value.trim() : '';
  if (
    trimmed.length === 0 ||
    trimmed.length > 128 ||
    trimmed.includes('/') ||
    trimmed === '.' ||
    trimmed === '..'
  ) {
    throw new CompanionServiceError(
      'VALIDATION_ERROR',
      `Invalid companion ${label}.`,
      400,
    );
  }
  return trimmed;
}

export function normalizeCompanionRoute(route?: string | null): string {
  if (typeof route !== 'string') {
    return '/app';
  }
  const trimmed = route.trim();
  if (
    trimmed.length === 0 ||
    trimmed.length > 160 ||
    !trimmed.startsWith('/') ||
    trimmed.startsWith('//')
  ) {
    return '/app';
  }
  return trimmed;
}
