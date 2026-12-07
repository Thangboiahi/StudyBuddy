'use client';

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useRef,
  useState,
  type ReactNode,
} from 'react';
import type {
  CompanionContextSnapshot,
  CompanionCopilotPromptResult,
  CompanionExamLockoutState,
  CompanionIntentKind,
  CompanionMessageRecord,
  CompanionMode,
} from './companionClientTypes';

export interface CompanionMutationOutcome<T> {
  readonly ok: boolean;
  readonly data?: T;
  readonly code?: string;
  readonly message?: string;
}

export interface CompanionContextValue {
  readonly isOpen: boolean;
  readonly activeMode: CompanionMode;
  readonly activePath: string;
  readonly context: CompanionContextSnapshot | null;
  readonly messages: readonly CompanionMessageRecord[];
  readonly copilotResult: CompanionCopilotPromptResult | null;
  readonly isLoadingContext: boolean;
  readonly contextError: string | null;
  openCompanion: (mode?: CompanionMode) => void;
  closeCompanion: () => void;
  toggleCompanion: () => void;
  setActiveMode: (mode: CompanionMode) => void;
  refreshContext: (routeOverride?: string) => Promise<void>;
  updateConsent: (
    accepted: boolean,
    policyVersion: string,
  ) => Promise<CompanionMutationOutcome<{ accepted: boolean }>>;
  clearHistory: () => Promise<CompanionMutationOutcome<{ clearedCount: number }>>;
  generateCopilotPrompt: (input: {
    readonly intent: CompanionIntentKind;
    readonly topicFocus?: string;
    readonly targetTool?: string;
    readonly customNotes?: string;
  }) => Promise<CompanionMutationOutcome<CompanionCopilotPromptResult>>;
  sendTutorMessage: (input: {
    readonly message: string;
    readonly intent: CompanionIntentKind;
  }) => Promise<
    CompanionMutationOutcome<{
      readonly assistantMessage: CompanionMessageRecord;
    }>
  >;
}

const CompanionReactContext = createContext<CompanionContextValue | null>(null);

interface ApiErrorPayload {
  readonly error?: {
    readonly code?: string;
    readonly message?: string;
    readonly examLockout?: CompanionExamLockoutState;
  };
}

function parseErrorPayload(raw: unknown, fallbackMessage: string): {
  readonly code: string;
  readonly message: string;
  readonly examLockout?: CompanionExamLockoutState;
} {
  if (typeof raw === 'object' && raw !== null && 'error' in raw) {
    const err = (raw as ApiErrorPayload).error;
    if (err && typeof err === 'object') {
      return {
        code: typeof err.code === 'string' ? err.code : 'COMPANION_ERROR',
        message:
          typeof err.message === 'string' && err.message.trim().length > 0
            ? err.message
            : fallbackMessage,
        examLockout: err.examLockout,
      };
    }
  }
  return { code: 'COMPANION_ERROR', message: fallbackMessage };
}

export interface CompanionProviderProps {
  readonly activePath?: string;
  readonly initialOpen?: boolean;
  readonly initialMode?: CompanionMode;
  readonly initialContext?: CompanionContextSnapshot | null;
  readonly initialMessages?: readonly CompanionMessageRecord[];
  readonly initialCopilotResult?: CompanionCopilotPromptResult | null;
  readonly children?: ReactNode;
}

export function CompanionProvider({
  activePath = '/app',
  initialOpen = false,
  initialMode = 'integrated_tutor',
  initialContext = null,
  initialMessages = [],
  initialCopilotResult = null,
  children,
}: CompanionProviderProps) {
  const [isOpen, setIsOpen] = useState(initialOpen);
  const [activeMode, setActiveMode] = useState<CompanionMode>(initialMode);
  const [context, setContext] = useState<CompanionContextSnapshot | null>(
    initialContext,
  );
  const [messages, setMessages] = useState<readonly CompanionMessageRecord[]>(
    initialMessages,
  );
  const [copilotResult, setCopilotResult] =
    useState<CompanionCopilotPromptResult | null>(initialCopilotResult);
  const [isLoadingContext, setIsLoadingContext] = useState(false);
  const [contextError, setContextError] = useState<string | null>(null);

  const normalizedPath = activePath.startsWith('/') ? activePath : '/app';
  const lastFetchedRouteRef = useRef<string | null>(null);
  const fetchCounterRef = useRef(0);

  const refreshContext = useCallback(
    async (routeOverride?: string) => {
      const targetRoute = routeOverride ?? normalizedPath;
      const requestSeq = ++fetchCounterRef.current;
      setIsLoadingContext(true);
      setContextError(null);

      try {
        const res = await fetch(
          `/api/workspace/companion/context?route=${encodeURIComponent(targetRoute)}`,
          { method: 'GET', cache: 'no-store' },
        );
        const json = await res.json().catch(() => null);
        if (requestSeq !== fetchCounterRef.current) {
          return;
        }
        if (!res.ok || !json?.context) {
          const parsedErr = parseErrorPayload(
            json,
            'Unable to load Study Buddy AI Companion context.',
          );
          setContextError(parsedErr.message);
          return;
        }
        setContext(json.context as CompanionContextSnapshot);
        setMessages(
          Array.isArray(json.messages)
            ? (json.messages as CompanionMessageRecord[])
            : [],
        );
        lastFetchedRouteRef.current = targetRoute;
      } catch {
        if (requestSeq === fetchCounterRef.current) {
          setContextError(
            'Network error loading AI Companion context. Please retry.',
          );
        }
      } finally {
        if (requestSeq === fetchCounterRef.current) {
          setIsLoadingContext(false);
        }
      }
    },
    [normalizedPath],
  );

  // Lazy load ONLY when open (never poll or fetch eagerly while closed)
  useEffect(() => {
    if (!isOpen) {
      lastFetchedRouteRef.current = null;
      return;
    }
    if (lastFetchedRouteRef.current !== normalizedPath) {
      void refreshContext(normalizedPath);
    }
  }, [isOpen, normalizedPath, refreshContext]);

  const applyLockoutIfNeeded = useCallback(
    (status: number, errInfo: ReturnType<typeof parseErrorPayload>) => {
      if (status === 423 || errInfo.code === 'EXAM_LOCKOUT_ACTIVE') {
        if (errInfo.examLockout) {
          setContext((prev) =>
            prev
              ? { ...prev, examLockout: errInfo.examLockout! }
              : prev,
          );
        }
        void refreshContext(normalizedPath);
      }
    },
    [normalizedPath, refreshContext],
  );

  const openCompanion = useCallback((mode?: CompanionMode) => {
    if (mode) {
      setActiveMode(mode);
    }
    setIsOpen(true);
  }, []);

  const closeCompanion = useCallback(() => {
    setIsOpen(false);
  }, []);

  const toggleCompanion = useCallback(() => {
    setIsOpen((prev) => !prev);
  }, []);

  const updateConsent = useCallback(
    async (
      accepted: boolean,
      policyVersion: string,
    ): Promise<CompanionMutationOutcome<{ accepted: boolean }>> => {
      try {
        const res = await fetch('/api/workspace/companion/context', {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            'x-studybuddy-csrf': '1',
          },
          body: JSON.stringify({
            action: 'update_consent',
            accepted,
            policyVersion,
          }),
        });
        const json = await res.json().catch(() => null);
        if (!res.ok) {
          const parsedErr = parseErrorPayload(
            json,
            'Could not update integrated AI consent.',
          );
          applyLockoutIfNeeded(res.status, parsedErr);
          return {
            ok: false,
            code: parsedErr.code,
            message: parsedErr.message,
          };
        }
        if (json?.consent) {
          setContext((prev) =>
            prev ? { ...prev, consent: json.consent } : prev,
          );
        }
        return { ok: true, data: { accepted } };
      } catch {
        return {
          ok: false,
          code: 'NETWORK_ERROR',
          message: 'Network error updating AI consent.',
        };
      }
    },
    [applyLockoutIfNeeded],
  );

  const clearHistory = useCallback(async (): Promise<
    CompanionMutationOutcome<{ clearedCount: number }>
  > => {
    try {
      const res = await fetch('/api/workspace/companion/context', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'x-studybuddy-csrf': '1',
        },
        body: JSON.stringify({ action: 'clear_history' }),
      });
      const json = await res.json().catch(() => null);
      if (!res.ok) {
        const parsedErr = parseErrorPayload(
          json,
          'Could not clear companion history.',
        );
        return { ok: false, code: parsedErr.code, message: parsedErr.message };
      }
      setMessages([]);
      return {
        ok: true,
        data: { clearedCount: Number(json?.clearedCount ?? 0) },
      };
    } catch {
      return {
        ok: false,
        code: 'NETWORK_ERROR',
        message: 'Network error clearing companion history.',
      };
    }
  }, []);

  const generateCopilotPrompt = useCallback(
    async (input: {
      readonly intent: CompanionIntentKind;
      readonly topicFocus?: string;
      readonly targetTool?: string;
      readonly customNotes?: string;
    }): Promise<CompanionMutationOutcome<CompanionCopilotPromptResult>> => {
      try {
        const res = await fetch('/api/workspace/companion/copilot', {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            'x-studybuddy-csrf': '1',
          },
          body: JSON.stringify({
            intent: input.intent,
            ...(input.topicFocus?.trim()
              ? { topicFocus: input.topicFocus.trim() }
              : {}),
            ...(input.targetTool?.trim()
              ? { targetTool: input.targetTool.trim() }
              : {}),
            ...(input.customNotes?.trim()
              ? { customNotes: input.customNotes.trim() }
              : {}),
            activeRoute: normalizedPath,
          }),
        });
        const json = await res.json().catch(() => null);
        if (!res.ok || !json?.result) {
          const parsedErr = parseErrorPayload(
            json,
            'Could not generate zero-credit External-AI prompt.',
          );
          applyLockoutIfNeeded(res.status, parsedErr);
          return {
            ok: false,
            code: parsedErr.code,
            message: parsedErr.message,
          };
        }
        const result = json.result as CompanionCopilotPromptResult;
        setCopilotResult(result);
        return { ok: true, data: result };
      } catch {
        return {
          ok: false,
          code: 'NETWORK_ERROR',
          message: 'Network error generating External-AI prompt.',
        };
      }
    },
    [applyLockoutIfNeeded, normalizedPath],
  );

  const sendTutorMessage = useCallback(
    async (input: {
      readonly message: string;
      readonly intent: CompanionIntentKind;
    }): Promise<
      CompanionMutationOutcome<{
        readonly assistantMessage: CompanionMessageRecord;
      }>
    > => {
      try {
        const res = await fetch('/api/workspace/companion/chat', {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            'x-studybuddy-csrf': '1',
          },
          body: JSON.stringify({
            message: input.message.trim(),
            intent: input.intent,
            activeRoute: normalizedPath,
          }),
        });
        const json = await res.json().catch(() => null);
        if (!res.ok || !json?.assistantMessage || !json?.userMessage) {
          const parsedErr = parseErrorPayload(
            json,
            'Could not complete tutor request.',
          );
          applyLockoutIfNeeded(res.status, parsedErr);
          return {
            ok: false,
            code: parsedErr.code,
            message: parsedErr.message,
          };
        }
        const userMessage = json.userMessage as CompanionMessageRecord;
        const assistantMessage = json.assistantMessage as CompanionMessageRecord;
        setMessages((prev) => [...prev, userMessage, assistantMessage]);
        if (json.quota) {
          setContext((prev) => (prev ? { ...prev, quota: json.quota } : prev));
        }
        return { ok: true, data: { assistantMessage } };
      } catch {
        return {
          ok: false,
          code: 'NETWORK_ERROR',
          message: 'Network error contacting Integrated Tutor.',
        };
      }
    },
    [applyLockoutIfNeeded, normalizedPath],
  );

  return (
    <CompanionReactContext.Provider
      value={{
        isOpen,
        activeMode,
        activePath: normalizedPath,
        context,
        messages,
        copilotResult,
        isLoadingContext,
        contextError,
        openCompanion,
        closeCompanion,
        toggleCompanion,
        setActiveMode,
        refreshContext,
        updateConsent,
        clearHistory,
        generateCopilotPrompt,
        sendTutorMessage,
      }}
    >
      {children}
    </CompanionReactContext.Provider>
  );
}

export function useOptionalCompanion(): CompanionContextValue | null {
  return useContext(CompanionReactContext);
}

export function useCompanion(): CompanionContextValue {
  const ctx = useContext(CompanionReactContext);
  if (!ctx) {
    throw new Error('useCompanion must be used inside CompanionProvider.');
  }
  return ctx;
}
