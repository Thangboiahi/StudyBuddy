import fs from 'node:fs';
import path from 'node:path';
import { createElement, type ComponentProps } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it, vi } from 'vitest';

vi.mock('next/navigation', () => ({
  useRouter: () => ({
    push: vi.fn(),
    replace: vi.fn(),
    refresh: vi.fn(),
    prefetch: vi.fn(),
  }),
}));

import { ToastProvider } from '@/components/ui/Toast';
import { ImportCentreView } from '@/components/workspace/ImportCentreView';
import { LearnerBookmarksView } from '@/components/workspace/LearnerBookmarksView';
import { LearnerDashboardView } from '@/components/workspace/LearnerDashboardView';
import { LearnerGoalsView } from '@/components/workspace/LearnerGoalsView';
import { LearnerHistoryView } from '@/components/workspace/LearnerHistoryView';
import { LearnerNotesView } from '@/components/workspace/LearnerNotesView';
import { LearningPlannerView } from '@/components/workspace/LearningPlannerView';
import { LearningProgressView } from '@/components/workspace/LearningProgressView';
import { PromptStudioView } from '@/components/workspace/PromptStudioView';
import { PROMPT_STUDIO_GUIDANCE_LIBRARY } from '@/components/workspace/promptStudioClientTypes';
import { ResourceLibraryView } from '@/components/workspace/ResourceLibraryView';
import { SyllabusManagerView } from '@/components/workspace/SyllabusManagerView';
import { buildExternalAiPrompt } from '@/server/prompt-studio/prompt-builder';

const ROOT_DIR = process.cwd();

const DAILY_LEARNER_VIEW_FILES = [
  'src/components/workspace/LearnerDashboardView.tsx',
  'src/components/workspace/LearningPlannerView.tsx',
  'src/components/workspace/LearningProgressView.tsx',
  'src/components/workspace/SyllabusManagerView.tsx',
  'src/components/workspace/ResourceLibraryView.tsx',
  'src/components/workspace/PromptStudioView.tsx',
  'src/components/workspace/ImportCentreView.tsx',
  'src/components/workspace/LearnerNotesView.tsx',
  'src/components/workspace/LearnerBookmarksView.tsx',
  'src/components/workspace/LearnerGoalsView.tsx',
  'src/components/workspace/LearnerHistoryView.tsx',
] as const;

const FORBIDDEN_RENDERED_JARGON =
  /ADR-00\d+|Principle 15|PersonalPlanInstance|workspaceScope|fail-closed/i;

function renderWithToast(node: ReturnType<typeof createElement>): string {
  return renderToStaticMarkup(
    createElement(
      ToastProvider,
      { includeViewport: false } as ComponentProps<typeof ToastProvider>,
      node,
    ),
  );
}

describe('P26-02 Daily Learner Workspaces — Plain-Language Clarity & Progressive Disclosure', () => {
  it('renders all 11 daily learner views in populated and empty states with WorkspacePageHeader, infoPopover, More menu, and zero internal jargon', () => {
    // 1. /app (LearnerDashboardView)
    const dashboardPopulated = renderWithToast(
      createElement(LearnerDashboardView, {
        initialDashboard: {
          profileDisplayName: 'Maya Sen',
          roles: ['independent_learner'],
          activeTenantId: null,
          activeMembershipCount: 0,
          isStarterTemplate: false,
          goals: [
            {
              id: 'goal-1',
              schemaVersion: 1,
              workspaceScope: 'personal',
              ownerUserId: 'maya-1',
              title: 'Master Eigenvalues',
              targetLabel: '4 drills',
              progressPercent: 60,
              status: 'active',
              updatedAt: '2026-12-06T09:00:00.000Z',
            },
          ],
          todayFocus: [
            {
              id: 'focus-1',
              schemaVersion: 1,
              workspaceScope: 'personal',
              ownerUserId: 'maya-1',
              title: 'Review Spectral Theorem',
              topicTag: 'Linear Algebra',
              scheduledWindow: 'Morning',
              estimatedMinutes: 45,
              completed: true,
            },
          ],
          deadlines: [],
          recentActivity: [],
        },
        initialNotes: [
          {
            id: 'note-1',
            schemaVersion: 1,
            workspaceScope: 'personal',
            ownerUserId: 'maya-1',
            title: 'Orthogonal Diagonalization',
            topicTag: 'Linear Algebra',
            body: 'Symmetric matrices always have orthogonal eigenvectors.',
            updatedAt: '2026-12-06T08:00:00.000Z',
          },
        ],
        initialBookmarks: [],
        accountMeta: {
          userId: 'maya-1',
          email: 'maya@studybuddy.test',
          emailVerified: true,
          allowedWorkspaces: ['app'],
          activeInstitutions: [],
        },
        persistenceConfigured: true,
      }),
    );
    expect(dashboardPopulated).toContain('Your space is private');
    expect(dashboardPopulated).toContain('aria-label="More actions"');
    expect(dashboardPopulated).not.toMatch(FORBIDDEN_RENDERED_JARGON);

    const dashboardEmpty = renderWithToast(
      createElement(LearnerDashboardView, {
        initialDashboard: {
          profileDisplayName: 'Maya Sen',
          roles: ['independent_learner'],
          activeTenantId: null,
          activeMembershipCount: 0,
          isStarterTemplate: true,
          goals: [],
          todayFocus: [],
          deadlines: [],
          recentActivity: [],
        },
        initialNotes: [],
        initialBookmarks: [],
        accountMeta: {
          userId: 'maya-1',
          email: 'maya@studybuddy.test',
          emailVerified: true,
          allowedWorkspaces: ['app'],
          activeInstitutions: [],
        },
        persistenceConfigured: true,
      }),
    );
    expect(dashboardEmpty).toContain('Your space is private');
    expect(dashboardEmpty).not.toMatch(FORBIDDEN_RENDERED_JARGON);

    // 2. /app/planner (LearningPlannerView)
    const plannerPopulated = renderWithToast(
      createElement(LearningPlannerView, {
        persistenceConfigured: true,
        todayDate: '2026-12-06',
        initialPlans: [],
        initialInstances: [
          {
            id: 'inst-1',
            schemaVersion: 1,
            workspaceScope: 'personal',
            ownerUserId: 'maya-1',
            sourcePlanId: null,
            sourceVersionNumber: null,
            pendingSourceUpdate: null,
            title: 'Daily Calculus Track',
            objective: 'Stay sharp on integrals',
            startDate: '2026-12-01',
            endDate: '2026-12-20',
            masteryPercent: 48,
            createdAt: '2026-12-01T00:00:00.000Z',
            updatedAt: '2026-12-06T00:00:00.000Z',
            items: [
              {
                id: 'it-1',
                itemId: 'it-1',
                title: 'Integration by Parts Drill',
                scheduledDate: '2026-12-06',
                durationMinutes: 40,
                recurrence: 'none',
                status: 'completed',
                completionPercent: 100,
                actualMinutesSpent: 40,
                confidenceScore: 85,
              },
            ],
          },
        ],
      }),
    );
    expect(plannerPopulated).toContain(
      'Your schedule stays yours — updates ask before changing anything',
    );
    expect(plannerPopulated).toContain('aria-label="More actions"');
    expect(plannerPopulated).not.toMatch(FORBIDDEN_RENDERED_JARGON);

    const plannerEmpty = renderWithToast(
      createElement(LearningPlannerView, {
        persistenceConfigured: true,
        todayDate: '2026-12-06',
        initialPlans: [],
        initialInstances: [],
      }),
    );
    expect(plannerEmpty).toContain(
      'Your schedule stays yours — updates ask before changing anything',
    );
    expect(plannerEmpty).not.toMatch(FORBIDDEN_RENDERED_JARGON);

    // 3. /app/progress (LearningProgressView)
    const progressPopulated = renderWithToast(
      createElement(LearningProgressView, {
        userId: 'maya-1',
        initialSummary: {
          userId: 'maya-1',
          generatedAt: '2026-12-06T09:00:00.000Z',
          activePlanCount: 1,
          averageScheduleCoveragePercent: 80,
          averageMeasuredMasteryPercent: 55,
          masteryCoverageGapPercent: 25,
          linkedActivities: [],
          topicMastery: [
            {
              id: 'tm-1',
              schemaVersion: 1,
              workspaceScope: 'personal',
              ownerUserId: 'maya-1',
              topicKey: 'topic-integrals',
              syllabusId: 'syl-calc',
              subjectId: 'subj-math',
              selfReportedCoveragePercent: 80,
              measuredAssessmentMasteryPercent: 55,
              assessedQuestionCount: 10,
              correctQuestionCount: 5,
              practiceAccuracyPercent: 60,
              examinationAccuracyPercent: 50,
              syncedEvaluationIds: ['eval-1'],
              lastAssessedAt: '2026-12-06T08:00:00.000Z',
              updatedAt: '2026-12-06T08:00:00.000Z',
            },
          ],
          weakTopics: [],
          unresolvedErrorCount: 2,
          errorCountsByCategory: {
            conceptual: 1,
            factual: 0,
            recall: 0,
            application: 0,
            calculation: 1,
            carelessness: 0,
            time_management: 0,
          },
          pendingProposalCount: 1,
          releasedEvaluationCount: 1,
        },
        initialPlanInstances: [],
        initialAccessibleTests: [],
        initialReleasedEvaluations: [],
      }),
    );
    expect(progressPopulated).toContain('Time spent vs. actual quiz mastery');
    expect(progressPopulated).toContain('aria-label="More actions"');
    expect(progressPopulated).not.toMatch(FORBIDDEN_RENDERED_JARGON);

    const progressEmpty = renderWithToast(
      createElement(LearningProgressView, {
        userId: 'maya-1',
        initialSummary: {
          userId: 'maya-1',
          generatedAt: '2026-12-06T09:00:00.000Z',
          activePlanCount: 0,
          averageScheduleCoveragePercent: 0,
          averageMeasuredMasteryPercent: 0,
          masteryCoverageGapPercent: 0,
          linkedActivities: [],
          topicMastery: [],
          weakTopics: [],
          unresolvedErrorCount: 0,
          errorCountsByCategory: {
            conceptual: 0,
            factual: 0,
            recall: 0,
            application: 0,
            calculation: 0,
            carelessness: 0,
            time_management: 0,
          },
          pendingProposalCount: 0,
          releasedEvaluationCount: 0,
        },
        initialPlanInstances: [],
        initialAccessibleTests: [],
        initialReleasedEvaluations: [],
      }),
    );
    expect(progressEmpty).toContain('Time spent vs. actual quiz mastery');
    expect(progressEmpty).not.toMatch(FORBIDDEN_RENDERED_JARGON);

    // 4. /app/syllabus (SyllabusManagerView)
    const syllabusPopulated = renderWithToast(
      createElement(SyllabusManagerView, {
        initialSyllabuses: [
          {
            id: 'syl-1',
            schemaVersion: 1,
            workspaceScope: 'personal',
            ownerUserId: 'maya-1',
            tenantId: null,
            title: 'AP Calculus BC',
            versionLabel: 'v1.0',
            issuerAuthority: 'College Board',
            sourceKind: 'personal',
            sourceReference: 'Course outline',
            applicableYear: '2026',
            verificationStatus: 'draft',
            lastVerifiedAt: null,
            licenceNote: null,
            subjects: [
              {
                id: 'subj-1',
                code: 'CALC',
                name: 'Single-Variable Calculus',
                order: 0,
                units: [],
              },
            ],
            createdAt: '2026-12-01T00:00:00.000Z',
            updatedAt: '2026-12-01T00:00:00.000Z',
          },
        ],
      }),
    );
    expect(syllabusPopulated).toContain('Drafts vs. official syllabuses');
    expect(syllabusPopulated).toContain('aria-label="More actions"');
    expect(syllabusPopulated).not.toMatch(FORBIDDEN_RENDERED_JARGON);

    const syllabusEmpty = renderWithToast(
      createElement(SyllabusManagerView, {
        initialSyllabuses: [],
      }),
    );
    expect(syllabusEmpty).toContain('Drafts vs. official syllabuses');
    expect(syllabusEmpty).not.toMatch(FORBIDDEN_RENDERED_JARGON);

    // 5. /app/resources (ResourceLibraryView)
    const resourcesPopulated = renderWithToast(
      createElement(ResourceLibraryView, {
        initialResources: [
          {
            id: 'res-1',
            schemaVersion: 1,
            workspaceScope: 'personal',
            ownerUserId: 'maya-1',
            tenantId: null,
            title: 'Paul Online Math Notes — Integrals',
            resourceKind: 'article',
            visibility: 'private',
            summary: 'Step-by-step worked integration techniques',
            sourceUrlOrRef: 'https://tutorial.math.lamar.edu',
            editionOrVersion: '2026',
            provenanceNote: 'Paul Dawkins',
            licenceNote: null,
            syllabusMappings: [],
            createdAt: '2026-12-01T00:00:00.000Z',
            updatedAt: '2026-12-01T00:00:00.000Z',
          },
        ],
      }),
    );
    expect(resourcesPopulated).toContain(
      'Shared across topics — each paid pack unlocks separately',
    );
    expect(resourcesPopulated).toContain('aria-label="More actions"');
    expect(resourcesPopulated).not.toMatch(FORBIDDEN_RENDERED_JARGON);

    const resourcesEmpty = renderWithToast(
      createElement(ResourceLibraryView, {
        initialResources: [],
      }),
    );
    expect(resourcesEmpty).toContain(
      'Shared across topics — each paid pack unlocks separately',
    );
    expect(resourcesEmpty).not.toMatch(FORBIDDEN_RENDERED_JARGON);

    // 6. /app/prompt-studio (PromptStudioView)
    const promptStudioHtml = renderWithToast(
      createElement(PromptStudioView, {
        initialPromptSpec: buildExternalAiPrompt({
          taskKind: 'syllabus_extraction',
        }),
        guidanceGuides: PROMPT_STUDIO_GUIDANCE_LIBRARY,
      }),
    );
    expect(promptStudioHtml).toContain(
      'Free to use with ChatGPT, Gemini, or Claude — uses 0 Study Buddy AI credits',
    );
    expect(promptStudioHtml).toContain('aria-label="More actions"');
    expect(promptStudioHtml).not.toMatch(FORBIDDEN_RENDERED_JARGON);

    // 7. /app/imports (ImportCentreView)
    const importsEmpty = renderWithToast(
      createElement(ImportCentreView, {
        initialImports: [],
        persistenceConfigured: true,
      }),
    );
    expect(importsEmpty).toContain('Nothing changes until you review and approve');
    expect(importsEmpty).toContain('aria-label="More actions"');
    expect(importsEmpty).not.toMatch(FORBIDDEN_RENDERED_JARGON);

    // 8. /app/notes (LearnerNotesView)
    const notesPopulated = renderWithToast(
      createElement(LearnerNotesView, {
        initialNotes: [
          {
            id: 'n-1',
            schemaVersion: 1,
            workspaceScope: 'personal',
            ownerUserId: 'maya-1',
            title: 'Eigenvalues and Eigenvectors',
            topicTag: 'Linear Algebra',
            body: 'det(A - lambda*I) = 0 characterizes the characteristic polynomial.',
            updatedAt: '2026-12-06T01:00:00.000Z',
          },
        ],
        persistenceConfigured: true,
      }),
    );
    expect(notesPopulated).toContain('Private to your account');
    expect(notesPopulated).toContain('aria-label="More actions"');
    expect(notesPopulated).not.toMatch(FORBIDDEN_RENDERED_JARGON);

    const notesEmpty = renderWithToast(
      createElement(LearnerNotesView, {
        initialNotes: [],
        persistenceConfigured: true,
      }),
    );
    expect(notesEmpty).toContain('Private to your account');
    expect(notesEmpty).not.toMatch(FORBIDDEN_RENDERED_JARGON);

    // 9. /app/bookmarks (LearnerBookmarksView)
    const bookmarksPopulated = renderWithToast(
      createElement(LearnerBookmarksView, {
        initialBookmarks: [
          {
            id: 'bm-1',
            schemaVersion: 1,
            workspaceScope: 'personal',
            ownerUserId: 'maya-1',
            title: 'Chain Rule Pitfalls',
            topicTag: 'Calculus',
            resourceKind: 'note',
            note: 'Always check inner derivative factor',
            createdAt: '2026-12-06T01:00:00.000Z',
          },
        ],
        persistenceConfigured: true,
      }),
    );
    expect(bookmarksPopulated).toContain('Private to your account');
    expect(bookmarksPopulated).toContain('aria-label="More actions"');
    expect(bookmarksPopulated).not.toMatch(FORBIDDEN_RENDERED_JARGON);

    const bookmarksEmpty = renderWithToast(
      createElement(LearnerBookmarksView, {
        initialBookmarks: [],
        persistenceConfigured: true,
      }),
    );
    expect(bookmarksEmpty).toContain('Private to your account');
    expect(bookmarksEmpty).not.toMatch(FORBIDDEN_RENDERED_JARGON);

    // 10. /app/goals (LearnerGoalsView)
    const goalsPopulated = renderWithToast(
      createElement(LearnerGoalsView, {
        initialGoals: [
          {
            id: 'g-1',
            schemaVersion: 1,
            workspaceScope: 'personal',
            ownerUserId: 'maya-1',
            title: 'Master Linear Algebra',
            targetLabel: '4 problem sets',
            progressPercent: 50,
            status: 'active',
            updatedAt: '2026-12-06T01:00:00.000Z',
          },
        ],
        persistenceConfigured: true,
      }),
    );
    expect(goalsPopulated).toContain('Private to your account');
    expect(goalsPopulated).toContain('aria-label="More actions"');
    expect(goalsPopulated).not.toMatch(FORBIDDEN_RENDERED_JARGON);

    const goalsEmpty = renderWithToast(
      createElement(LearnerGoalsView, {
        initialGoals: [],
        persistenceConfigured: true,
      }),
    );
    expect(goalsEmpty).toContain('Private to your account');
    expect(goalsEmpty).not.toMatch(FORBIDDEN_RENDERED_JARGON);

    // 11. /app/history (LearnerHistoryView)
    const historyPopulated = renderWithToast(
      createElement(LearnerHistoryView, {
        initialSessions: [
          {
            id: 's-1',
            schemaVersion: 1,
            workspaceScope: 'personal',
            ownerUserId: 'maya-1',
            topicTag: 'Calculus',
            mode: 'self_check',
            scoreSummary: '10 / 10 verified',
            completedAt: '2026-12-06T01:00:00.000Z',
            durationMinutes: 25,
          },
        ],
        persistenceConfigured: true,
      }),
    );
    expect(historyPopulated).toContain('Private to your account');
    expect(historyPopulated).toContain('aria-label="More actions"');
    expect(historyPopulated).not.toMatch(FORBIDDEN_RENDERED_JARGON);

    const historyEmpty = renderWithToast(
      createElement(LearnerHistoryView, {
        initialSessions: [],
        persistenceConfigured: true,
      }),
    );
    expect(historyEmpty).toContain('Private to your account');
    expect(historyEmpty).not.toMatch(FORBIDDEN_RENDERED_JARGON);
  });

  it('enforces static hygiene across all 11 daily learner view files (zero #hex, zero --color-status-*, zero @/server/, zero ADR/Principle/PersonalPlanInstance/fail-closed jargon, zero emoji icons)', () => {
    const emojiPattern = /[\u{1F300}-\u{1FAFF}\u{2600}-\u{27BF}]/u;

    for (const relPath of DAILY_LEARNER_VIEW_FILES) {
      const content = fs.readFileSync(path.join(ROOT_DIR, relPath), 'utf8');
      expect(content, `${relPath} must not contain #hex literals`).not.toMatch(
        /#[0-9a-fA-F]{3,8}\b/,
      );
      expect(content, `${relPath} must not import @/server/`).not.toContain(
        '@/server/',
      );
      expect(
        content,
        `${relPath} must not reference non-existent --color-status-* tokens`,
      ).not.toContain('--color-status-');
      expect(
        content,
        `${relPath} must not contain ADR-00, Principle 15, PersonalPlanInstance, or fail-closed jargon`,
      ).not.toMatch(/ADR-00\d+|Principle 15|PersonalPlanInstance|fail-closed/i);
      expect(
        content,
        `${relPath} must not use emoji characters as UI icons`,
      ).not.toMatch(emojiPattern);
    }
  });
});
