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

import {
  buildLearnerWorkspaceNav,
  buildRoleAwareWorkspaceNav,
} from '@/components/layout/workspace-nav';
import { ToastProvider } from '@/components/ui/Toast';
import { ImportCentreView } from '@/components/workspace/ImportCentreView';
import { LearnerDashboardView } from '@/components/workspace/LearnerDashboardView';
import { LearningPlannerView } from '@/components/workspace/LearningPlannerView';
import { LearningProgressView } from '@/components/workspace/LearningProgressView';
import { PromptStudioView } from '@/components/workspace/PromptStudioView';
import { PROMPT_STUDIO_GUIDANCE_LIBRARY } from '@/components/workspace/promptStudioClientTypes';
import { ResourceLibraryView } from '@/components/workspace/ResourceLibraryView';
import { SyllabusManagerView } from '@/components/workspace/SyllabusManagerView';
import { buildExternalAiPrompt } from '@/server/prompt-studio/prompt-builder';

const ROOT_DIR = process.cwd();

function resolveAppRoutePageExists(href: string): boolean {
  const cleanHref = href.split('?')[0] ?? href;
  const relSegments = cleanHref.replace(/^\/+/, '');
  const candidateRouteGroups = ['(app)', '(institution)', '(creator)', '(admin)', '(public)'];

  for (const group of candidateRouteGroups) {
    const candidate = path.join(ROOT_DIR, 'src', 'app', group, relSegments, 'page.tsx');
    if (fs.existsSync(candidate)) {
      return true;
    }
  }
  return false;
}

describe('P22-02 Core Daily Learner Loop Redesign', () => {
  it('verifies every configured navigation href in workspace-nav.ts resolves to a real Next.js page.tsx', () => {
    const fullSession = {
      roles: [
        'independent_learner',
        'student',
        'teacher',
        'evaluator',
        'creator',
        'institution_admin',
        'developer',
        'platform_admin',
      ],
      memberships: [{ institutionId: 'inst-1', membershipStatus: 'active' }],
    };

    const learnerNav = buildLearnerWorkspaceNav(fullSession, '/app');
    const roleAwareNav = buildRoleAwareWorkspaceNav(fullSession, '/app');
    const allHrefs = Array.from(
      new Set([...learnerNav, ...roleAwareNav].map((item) => item.href)),
    );

    expect(allHrefs.length).toBeGreaterThan(20);
    for (const href of allHrefs) {
      expect(
        resolveAppRoutePageExists(href),
        `Navigation href "${href}" does not map to a page.tsx under src/app/`,
      ).toBe(true);
    }
  });

  it('renders all 7 redesigned daily learner views in populated and empty states with P22-01 primitives', () => {
    const todayHubHtml = renderToStaticMarkup(
      createElement(
        ToastProvider,
        { includeViewport: false } as ComponentProps<typeof ToastProvider>,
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
      ),
    );
    expect(todayHubHtml).toContain('Today Hub');
    expect(todayHubHtml).toContain('Open Study Planner');
    expect(todayHubHtml).toContain('Quick Note / Bookmark');
    expect(todayHubHtml).toContain('role="progressbar"');
    expect(todayHubHtml).toContain('Orthogonal Diagonalization');
    expect(todayHubHtml).toContain('Personal space — never visible to institutions or guardians.');

    const plannerHtml = renderToStaticMarkup(
      createElement(
        ToastProvider,
        { includeViewport: false } as ComponentProps<typeof ToastProvider>,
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
      ),
    );
    expect(plannerHtml).toContain('Add Task');
    expect(plannerHtml).toContain('New Study Plan');
    expect(plannerHtml).toContain('Log Mistake');
    expect(plannerHtml).toContain('Schedule &amp; Agenda');
    expect(plannerHtml).toContain('External Calendar Sync');

    const progressHtml = renderToStaticMarkup(
      createElement(
        ToastProvider,
        { includeViewport: false } as ComponentProps<typeof ToastProvider>,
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
      ),
    );
    expect(progressHtml).toContain('Sync Released Evaluation');
    expect(progressHtml).toContain('Link Plan Activity');
    expect(progressHtml).toContain('Target threshold 70%');

    const syllabusHtml = renderToStaticMarkup(
      createElement(
        ToastProvider,
        { includeViewport: false } as ComponentProps<typeof ToastProvider>,
        createElement(SyllabusManagerView, {
          initialSyllabuses: [],
        }),
      ),
    );
    expect(syllabusHtml).toContain('New Syllabus');
    expect(syllabusHtml).toContain('Create Version');
    expect(syllabusHtml).toContain('No Syllabus Selected');

    const resourcesHtml = renderToStaticMarkup(
      createElement(
        ToastProvider,
        { includeViewport: false } as ComponentProps<typeof ToastProvider>,
        createElement(ResourceLibraryView, {
          initialResources: [],
        }),
      ),
    );
    expect(resourcesHtml).toContain('Add Resource');
    expect(resourcesHtml).toContain('Map to Topic');
    expect(resourcesHtml).toContain('No Resources Found');

    const promptStudioHtml = renderToStaticMarkup(
      createElement(
        ToastProvider,
        { includeViewport: false } as ComponentProps<typeof ToastProvider>,
        createElement(PromptStudioView, {
          initialPromptSpec: buildExternalAiPrompt({
            taskKind: 'syllabus_extraction',
          }),
          guidanceGuides: PROMPT_STUDIO_GUIDANCE_LIBRARY,
        }),
      ),
    );
    expect(promptStudioHtml).toContain('0 Study Buddy AI credits');
    expect(promptStudioHtml).toContain('Stage JSON in Import Centre');
    expect(promptStudioHtml).toContain('Guidance Library');

    const importsHtml = renderToStaticMarkup(
      createElement(
        ToastProvider,
        { includeViewport: false } as ComponentProps<typeof ToastProvider>,
        createElement(ImportCentreView, {
          initialImports: [],
          persistenceConfigured: true,
        }),
      ),
    );
    expect(importsHtml).toContain('1. Supply JSON');
    expect(importsHtml).toContain('2. Validate Schema');
    expect(importsHtml).toContain('3. Approve Draft');
  });

  it('contains zero #hex literals, zero invalid --color-status-* tokens, and zero @/server/ client imports across redesigned files', () => {
    const clientViewFiles = [
      'src/components/workspace/LearnerDashboardView.tsx',
      'src/components/workspace/LearningPlannerView.tsx',
      'src/components/workspace/LearningProgressView.tsx',
      'src/components/workspace/SyllabusManagerView.tsx',
      'src/components/workspace/ResourceLibraryView.tsx',
      'src/components/workspace/PromptStudioView.tsx',
      'src/components/workspace/ImportCentreView.tsx',
    ];

    for (const relPath of clientViewFiles) {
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
    }
  });
});
