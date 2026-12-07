import 'server-only';
import { isPlaceholderValue } from '@/server/config/env';
import { isDemoModeEnabled } from '@/server/demo/config';
import {
  CompanionServiceError,
  type CompanionCitation,
  type CompanionContextSnapshot,
  type CompanionIntentKind,
  type CompanionMessageRecord,
  type CompanionProviderAdapter,
  type CompanionSuggestedPlanAction,
} from './types';

const DEFAULT_GEMINI_MODEL = 'gemini-2.5-flash';
const GEMINI_REQUEST_TIMEOUT_MS = 15000;

function readLazyGeminiApiKey(): string | undefined {
  const raw = process.env.GEMINI_API_KEY;
  if (typeof raw !== 'string') {
    return undefined;
  }
  const trimmed = raw.trim();
  if (!trimmed || isPlaceholderValue(trimmed)) {
    return undefined;
  }
  return trimmed;
}

function readLazyGeminiModel(): string {
  const raw = process.env.STUDY_BUDDY_GEMINI_MODEL?.trim();
  return raw && raw.length > 0 ? raw : DEFAULT_GEMINI_MODEL;
}

function collectContextCitations(
  message: string,
  context: CompanionContextSnapshot,
): CompanionCitation[] {
  const lower = message.toLowerCase();
  const citations: CompanionCitation[] = [];

  for (const wt of context.weakTopics) {
    if (
      lower.includes(wt.topicTitle.toLowerCase()) ||
      lower.includes('weak') ||
      citations.length < 2
    ) {
      citations.push({
        kind: 'weak_topic',
        refId: wt.topicId,
        label: `${wt.topicTitle} (${wt.masteryPercent}% mastery)`,
      });
    }
    if (citations.length >= 4) break;
  }

  for (const err of context.unresolvedErrors) {
    if (
      lower.includes(err.category.toLowerCase()) ||
      (err.topicId && lower.includes(err.topicId.toLowerCase())) ||
      citations.length < 3
    ) {
      citations.push({
        kind: 'error_notebook',
        refId: err.id,
        label: `${err.category}: ${err.summary.slice(0, 80)}`,
      });
    }
    if (citations.length >= 5) break;
  }

  for (const task of context.todayTasks) {
    if (
      lower.includes(task.title.toLowerCase()) ||
      citations.length < 4
    ) {
      citations.push({
        kind: 'plan_task',
        refId: task.itemId,
        label: task.title,
      });
    }
    if (citations.length >= 6) break;
  }

  for (const syl of context.activeSyllabuses) {
    if (citations.length < 6) {
      citations.push({
        kind: 'syllabus',
        refId: syl.id,
        label: syl.title,
      });
    }
  }

  return citations.slice(0, 6);
}

function buildSuggestedPlanAction(
  intent: CompanionIntentKind,
  message: string,
  context: CompanionContextSnapshot,
): CompanionSuggestedPlanAction | null {
  const lower = message.toLowerCase();
  const shouldSuggest =
    intent === 'plan_adjustment' ||
    intent === 'weak_topic_drill' ||
    lower.includes('schedule') ||
    lower.includes('plan') ||
    lower.includes('revise') ||
    lower.includes('drill');

  if (!shouldSuggest) {
    return null;
  }

  const primaryWeak = context.weakTopics[0];
  const primaryError = context.unresolvedErrors[0];
  const primaryTask = context.todayTasks[0];

  const targetTopicLabel =
    primaryWeak?.topicTitle ??
    primaryError?.topicId ??
    primaryTask?.title ??
    'Targeted Concept Revision';

  return {
    title:
      intent === 'weak_topic_drill'
        ? `Focused 30-min Drill: ${targetTopicLabel}`
        : `Spaced Review Block: ${targetTopicLabel}`,
    durationMinutes: 30,
    targetTopicLabel,
    requiresApproval: true,
  };
}

function looksLikeExamAnswerRequest(message: string): boolean {
  const lower = message.toLowerCase();
  return (
    lower.includes('answer key') ||
    lower.includes('give me the answers') ||
    lower.includes('solve my exam') ||
    lower.includes('cheat')
  );
}

export class DemoCompanionProvider implements CompanionProviderAdapter {
  isConfigured(): boolean {
    return true;
  }

  getProviderLabel(): string {
    return 'Study Buddy Demo Tutor (Deterministic)';
  }

  async generateReply(input: {
    readonly message: string;
    readonly intent: CompanionIntentKind;
    readonly context: CompanionContextSnapshot;
    readonly history: CompanionMessageRecord[];
  }): Promise<{
    readonly replyText: string;
    readonly citations: CompanionCitation[];
    readonly suggestedPlanAction: CompanionSuggestedPlanAction | null;
    readonly providerLabel: string;
  }> {
    const providerLabel = this.getProviderLabel();
    const citations = collectContextCitations(input.message, input.context);
    const suggestedPlanAction = buildSuggestedPlanAction(
      input.intent,
      input.message,
      input.context,
    );

    if (looksLikeExamAnswerRequest(input.message)) {
      return {
        providerLabel,
        citations,
        suggestedPlanAction: null,
        replyText: [
          'I cannot provide unreleased exam answer keys or solve active graded assessments.',
          'Once your test is submitted and released under the test release policy, we can review every missed concept together in your Error Notebook or run a practice breakdown.',
        ].join('\n\n'),
      };
    }

    const topSyllabus = input.context.activeSyllabuses[0];
    const topWeak = input.context.weakTopics[0];
    const topError = input.context.unresolvedErrors[0];
    const topTask = input.context.todayTasks[0];

    const lines: string[] = [];

    if (input.intent === 'weak_topic_drill') {
      const target = topWeak?.topicTitle ?? topSyllabus?.title ?? 'your active topic';
      lines.push(
        `Let's run a targeted recovery drill for **${target}**${topWeak ? ` (current measured mastery: ${topWeak.masteryPercent}%)` : ''}.`,
      );
      if (topError) {
        lines.push(
          `Watch out for your recent Error Notebook pattern (${topError.category}): ${topError.summary}`,
        );
      }
      lines.push(
        'Quick 3-step self-check:\n1. State the core rule or boundary condition in one sentence.\n2. Contrast the two most common traps.\n3. Solve 3 timed questions (90s each) and log any slip cleanly.',
      );
    } else if (input.intent === 'plan_adjustment') {
      lines.push(
        `Based on your own ${topTask ? `scheduled task "${topTask.title}"` : 'personal study plan'}${topWeak ? ` and ${topWeak.topicTitle} (${topWeak.masteryPercent}% mastery)` : ''}, here is a non-destructive schedule adjustment proposal.`,
      );
      lines.push(
        'Your existing `PersonalPlanInstance` schedule has NOT been modified. Review the suggested 30-minute block and approve it explicitly in `/app/planner` if you want to add it.',
      );
    } else if (input.intent === 'concept_summary') {
      lines.push(
        `Summary anchored to **${topSyllabus?.title ?? 'your personal study context'}**:`,
      );
      if (topError) {
        lines.push(
          `- **Key Distinction to Retain:** ${topError.summary}`,
        );
      }
      if (topTask) {
        lines.push(
          `- **Aligned Today Block:** ${topTask.title} (${topTask.durationMinutes} min, status: ${topTask.status}).`,
        );
      }
      lines.push(
        'If you want a downloadable JSON study-plan or question-bank template at **0 credits**, switch to External-AI Copilot Mode anytime.',
      );
    } else {
      lines.push(
        `Here is a structured walkthrough for your question (${topSyllabus ? `grounded in "${topSyllabus.title}"` : 'personal workspace'}):`,
      );
      if (topWeak) {
        lines.push(
          `- **Focus Priority:** **${topWeak.topicTitle}** currently sits at ${topWeak.masteryPercent}% measured mastery.`,
        );
      }
      if (topError) {
        lines.push(
          `- **Previous Slip to Avoid (${topError.category}):** ${topError.summary}`,
        );
      }
      if (topTask) {
        lines.push(
          `- **Next Scheduled Session:** "${topTask.title}" (${topTask.durationMinutes} min).`,
        );
      }
      if (!topWeak && !topError && !topTask) {
        lines.push(
          'Your personal context has no unresolved errors or weak-topic alerts yet. Ask a concept question, paste your own notes, or generate a zero-credit External-AI prompt recipe to build your first syllabus.',
        );
      }
    }

    return {
      providerLabel,
      citations,
      suggestedPlanAction,
      replyText: lines.join('\n\n'),
    };
  }
}

export class GeminiRestCompanionProvider implements CompanionProviderAdapter {
  isConfigured(): boolean {
    return Boolean(readLazyGeminiApiKey());
  }

  getProviderLabel(): string {
    return `Gemini (${readLazyGeminiModel()})`;
  }

  async generateReply(input: {
    readonly message: string;
    readonly intent: CompanionIntentKind;
    readonly context: CompanionContextSnapshot;
    readonly history: CompanionMessageRecord[];
  }): Promise<{
    readonly replyText: string;
    readonly citations: CompanionCitation[];
    readonly suggestedPlanAction: CompanionSuggestedPlanAction | null;
    readonly providerLabel: string;
  }> {
    const apiKey = readLazyGeminiApiKey();
    if (!apiKey) {
      throw new CompanionServiceError(
        'AI_PROVIDER_NOT_CONFIGURED',
        'Integrated Gemini AI provider is not configured. Use Zero-Credit External-AI Copilot mode instead.',
        503,
      );
    }

    const model = readLazyGeminiModel();
    const providerLabel = `Gemini (${model})`;
    const endpoint = `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(model)}:generateContent`;

    const contextSummaryLines = [
      `Active route: ${input.context.activeRoute}`,
      `Intent: ${input.intent}`,
      `Syllabuses: ${input.context.activeSyllabuses.map((s) => s.title).join(', ') || 'None'}`,
      `Today tasks: ${input.context.todayTasks.map((t) => `${t.title} (${t.status})`).join('; ') || 'None'}`,
      `Weak topics: ${input.context.weakTopics.map((w) => `${w.topicTitle} (${w.masteryPercent}%)`).join('; ') || 'None'}`,
      `Unresolved errors: ${input.context.unresolvedErrors.map((e) => `${e.category}: ${e.summary}`).join('; ') || 'None'}`,
    ];

    const historyContents = input.history.slice(-6).map((msg) => ({
      role: msg.role === 'assistant' ? 'model' : 'user',
      parts: [{ text: msg.content.slice(0, 1200) }],
    }));

    const payload = {
      systemInstruction: {
        parts: [
          {
            text: [
              'You are Study Buddy, a calm, accurate educational tutor.',
              'Ground responses ONLY in the learner-owned context provided below. Do not invent official exam rules, dates, or book editions.',
              'NEVER provide live exam answer keys or help bypass graded assessments.',
              'Schedule recommendations are advisory proposals only and never overwrite schedules automatically.',
              '',
              contextSummaryLines.join('\n'),
            ].join('\n'),
          },
        ],
      },
      contents: [
        ...historyContents,
        {
          role: 'user',
          parts: [{ text: input.message }],
        },
      ],
      generationConfig: {
        temperature: 0.3,
        maxOutputTokens: 800,
      },
    };

    let response: Response;
    try {
      response = await fetch(endpoint, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'x-goog-api-key': apiKey,
        },
        body: JSON.stringify(payload),
        signal: AbortSignal.timeout(GEMINI_REQUEST_TIMEOUT_MS),
      });
    } catch {
      throw new CompanionServiceError(
        'AI_PROVIDER_ERROR',
        'Integrated AI tutor request timed out or could not reach the provider.',
        502,
      );
    }

    if (!response.ok) {
      throw new CompanionServiceError(
        'AI_PROVIDER_ERROR',
        `Integrated AI tutor provider returned status ${response.status}.`,
        502,
      );
    }

    let data: unknown;
    try {
      data = await response.json();
    } catch {
      throw new CompanionServiceError(
        'AI_PROVIDER_ERROR',
        'Integrated AI tutor returned an invalid response payload.',
        502,
      );
    }

    const candidates = (data as { candidates?: Array<{ content?: { parts?: Array<{ text?: string }> } }> })?.candidates;
    const textParts = candidates?.[0]?.content?.parts
      ?.map((part) => (typeof part.text === 'string' ? part.text.trim() : ''))
      .filter((t) => t.length > 0);

    const replyText = textParts && textParts.length > 0 ? textParts.join('\n\n') : '';
    if (!replyText) {
      throw new CompanionServiceError(
        'AI_PROVIDER_ERROR',
        'Integrated AI tutor returned an empty response.',
        502,
      );
    }

    return {
      providerLabel,
      replyText,
      citations: collectContextCitations(input.message, input.context),
      suggestedPlanAction: buildSuggestedPlanAction(
        input.intent,
        input.message,
        input.context,
      ),
    };
  }
}

export const demoCompanionProvider: CompanionProviderAdapter =
  new DemoCompanionProvider();

export const geminiRestCompanionProvider: CompanionProviderAdapter =
  new GeminiRestCompanionProvider();

let testingCompanionProvider: CompanionProviderAdapter | null = null;

export function setCompanionProviderForTesting(
  adapter: CompanionProviderAdapter | null,
): void {
  testingCompanionProvider = adapter;
}

export function getActiveCompanionProvider(): CompanionProviderAdapter {
  if (testingCompanionProvider) {
    return testingCompanionProvider;
  }
  if (isDemoModeEnabled()) {
    return demoCompanionProvider;
  }
  return geminiRestCompanionProvider;
}
