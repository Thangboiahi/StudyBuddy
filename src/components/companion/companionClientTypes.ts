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

export type CompanionRuntimeMode = 'demo' | 'live_gemini' | 'unconfigured';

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
  readonly runtimeMode: CompanionRuntimeMode;
  readonly examLockout: CompanionExamLockoutState;
  readonly activeSyllabuses: ReadonlyArray<{
    readonly id: string;
    readonly title: string;
    readonly subjectCount: number;
  }>;
  readonly todayTasks: ReadonlyArray<{
    readonly instanceId: string;
    readonly itemId: string;
    readonly title: string;
    readonly status: string;
    readonly durationMinutes: number;
  }>;
  readonly weakTopics: ReadonlyArray<{
    readonly topicId: string;
    readonly topicTitle: string;
    readonly masteryPercent: number;
  }>;
  readonly unresolvedErrors: ReadonlyArray<{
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
  readonly citations: readonly CompanionCitation[];
  readonly suggestedPlanAction: CompanionSuggestedPlanAction | null;
  readonly creditsConsumed: number;
  readonly providerLabel: string;
  readonly createdAt: string;
}

export interface CompanionCopilotPromptResult {
  readonly taskKind: string;
  readonly promptText: string;
  readonly expectedImportKind: CompanionExpectedImportKind;
  readonly contextSummary: readonly string[];
  readonly creditsConsumed: 0;
  readonly zeroCreditExternalAi: true;
  readonly importCentreHref: string;
}

export const COMPANION_INTENT_OPTIONS: ReadonlyArray<{
  readonly value: CompanionIntentKind;
  readonly label: string;
}> = [
  { value: 'prompt_recipe', label: 'Structured Import Recipe' },
  { value: 'doubt_explanation', label: 'Doubt Explanation' },
  { value: 'weak_topic_drill', label: 'Weak-Topic Drill' },
  { value: 'plan_adjustment', label: 'Study Plan Adjustment' },
  { value: 'concept_summary', label: 'Concept Summary' },
] as const;

export const COMPANION_TUTOR_INTENT_OPTIONS: ReadonlyArray<{
  readonly value: CompanionIntentKind;
  readonly label: string;
}> = [
  { value: 'doubt_explanation', label: 'Doubt Explanation' },
  { value: 'weak_topic_drill', label: 'Weak-Topic Drill' },
  { value: 'plan_adjustment', label: 'Plan Adjustment Proposal' },
  { value: 'concept_summary', label: 'Concept Summary' },
] as const;

export const COMPANION_EXTERNAL_TOOL_OPTIONS: ReadonlyArray<{
  readonly value: string;
  readonly label: string;
}> = [
  { value: 'Any External AI', label: 'Any AI (ChatGPT / Gemini / Claude)' },
  { value: 'ChatGPT', label: 'ChatGPT' },
  { value: 'Gemini', label: 'Gemini' },
  { value: 'Claude', label: 'Claude' },
] as const;

export const COMPANION_STARTER_PROMPTS: ReadonlyArray<{
  readonly label: string;
  readonly prompt: string;
  readonly intent: CompanionIntentKind;
}> = [
  {
    label: 'Explain my weakest topic',
    prompt: 'Help me drill my weakest topic using my recent performance and mistakes.',
    intent: 'weak_topic_drill',
  },
  {
    label: "Review today's study plan",
    prompt: "Suggest a focused 30-minute adjustment based on today's study plan.",
    intent: 'plan_adjustment',
  },
  {
    label: 'Error Notebook drill',
    prompt: 'Summarise my open Error Notebook mistakes and give me a quick 20-min self-check.',
    intent: 'concept_summary',
  },
] as const;

/**
 * Formats an ISO timestamp deterministically in UTC (`YYYY-MM-DD HH:mm UTC`)
 * to prevent SSR vs browser timezone hydration mismatches.
 */
export function formatCompanionUtcTime(iso: string): string {
  const ms = Date.parse(iso);
  if (!Number.isFinite(ms)) {
    return 'UTC';
  }
  const d = new Date(ms);
  const year = d.getUTCFullYear();
  const month = String(d.getUTCMonth() + 1).padStart(2, '0');
  const day = String(d.getUTCDate()).padStart(2, '0');
  const hours = String(d.getUTCHours()).padStart(2, '0');
  const mins = String(d.getUTCMinutes()).padStart(2, '0');
  return `${year}-${month}-${day} ${hours}:${mins} UTC`;
}

export function getCompanionRuntimeLabel(mode: CompanionRuntimeMode): string {
  switch (mode) {
    case 'demo':
      return 'Demo Tutor';
    case 'live_gemini':
      return 'Live Gemini';
    case 'unconfigured':
    default:
      return 'External Copilot Ready';
  }
}

export function getCitationKindLabel(
  kind: CompanionCitation['kind'],
): string {
  switch (kind) {
    case 'syllabus':
      return 'Syllabus';
    case 'plan_task':
      return 'Today Task';
    case 'weak_topic':
      return 'Weak Topic';
    case 'error_notebook':
      return 'Error Notebook';
  }
}
