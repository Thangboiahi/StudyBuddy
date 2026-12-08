import { readdirSync, readFileSync, statSync } from 'node:fs';
import path from 'node:path';
import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it, vi } from 'vitest';

vi.mock('next/navigation', () => ({
  usePathname: () => '/app/planner',
}));

import {
  CompanionProvider,
  StudyBuddyCompanionDrawer,
  formatCompanionUtcTime,
  type CompanionContextSnapshot,
  type CompanionCopilotPromptResult,
  type CompanionMessageRecord,
} from '@/components/companion';
import { AppShell } from '@/components/layout/AppShell';
import { CommandPalette } from '@/components/layout/CommandPalette';
import {
  buildCommandEntries,
  buildLearnerWorkspaceNav,
  filterCommandEntries,
} from '@/components/layout/workspace-nav';

function collectTsFiles(dir: string): string[] {
  const results: string[] = [];
  for (const entry of readdirSync(dir)) {
    const full = path.join(dir, entry);
    if (statSync(full).isDirectory()) {
      results.push(...collectTsFiles(full));
    } else if (entry.endsWith('.ts') || entry.endsWith('.tsx')) {
      results.push(full);
    }
  }
  return results;
}

const BASE_CONTEXT: CompanionContextSnapshot = {
  userId: 'demo_maya_sen',
  activeRoute: '/app/planner',
  runtimeMode: 'demo',
  examLockout: {
    active: false,
    attemptId: null,
    testId: null,
    testTitle: null,
    mode: null,
    lockedReason: null,
  },
  activeSyllabuses: [
    {
      id: 'syl_upsc_polity_cs',
      title: 'UPSC CSE Prelims & CS Foundations',
      subjectCount: 2,
    },
  ],
  todayTasks: [
    {
      instanceId: 'pplan_maya_upsc',
      itemId: 'src_item_2',
      title: 'UPSC CSAT Quantitative & Polity Timed Drill',
      status: 'in_progress',
      durationMinutes: 45,
    },
  ],
  weakTopics: [
    {
      topicId: 'tm_maya_csat',
      topicTitle: 'CSAT Reasoning',
      masteryPercent: 35,
    },
  ],
  unresolvedErrors: [
    {
      id: 'err_maya_writ_scope',
      category: 'conceptual',
      summary: 'Confused Art 226 vs Art 32 writ scope.',
      topicId: 'Constitutional Polity',
    },
  ],
  consent: {
    integratedAiAccepted: true,
    acceptedAt: '2026-12-07T00:00:00.000Z',
    policyVersion: '2026-12-01',
  },
  quota: {
    monthlyLimit: 40,
    usedThisPeriod: 1,
    remaining: 39,
    externalCopilotCreditsCost: 0,
  },
  privacyBoundaryNote:
    'Companion reads strictly records owned by your personal account.',
};

const SAMPLE_COPILOT_RESULT: CompanionCopilotPromptResult = {
  taskKind: 'study_plan_generation',
  promptText: '=== STUDY BUDDY EXTERNAL AI PROMPT ===\n"schema_version": "1.0.0"',
  expectedImportKind: 'study_plan',
  contextSummary: ['Syllabuses: UPSC CSE Prelims & CS Foundations'],
  creditsConsumed: 0,
  zeroCreditExternalAi: true,
  importCentreHref: '/app/imports?artifact=study_plan',
};

const SAMPLE_MESSAGES: CompanionMessageRecord[] = [
  {
    id: 'msg-u1',
    schemaVersion: 1,
    ownerUserId: 'demo_maya_sen',
    role: 'user',
    mode: 'integrated_tutor',
    intent: 'plan_adjustment',
    content: 'Suggest a drill for CSAT Reasoning.',
    citations: [],
    suggestedPlanAction: null,
    creditsConsumed: 0,
    providerLabel: 'Study Buddy Demo Tutor (Deterministic)',
    createdAt: '2026-12-07T05:30:00.000Z',
  },
  {
    id: 'msg-a1',
    schemaVersion: 1,
    ownerUserId: 'demo_maya_sen',
    role: 'assistant',
    mode: 'integrated_tutor',
    intent: 'plan_adjustment',
    content: 'Here is a non-destructive 30-minute recovery proposal for CSAT Reasoning.',
    citations: [
      {
        kind: 'weak_topic',
        refId: 'tm_maya_csat',
        label: 'CSAT Reasoning (35% mastery)',
      },
      {
        kind: 'error_notebook',
        refId: 'err_maya_writ_scope',
        label: 'conceptual: Art 226 vs Art 32',
      },
    ],
    suggestedPlanAction: {
      title: 'Focused 30-min Drill: CSAT Reasoning',
      durationMinutes: 30,
      targetTopicLabel: 'CSAT Reasoning',
      requiresApproval: true,
    },
    creditsConsumed: 1,
    providerLabel: 'Study Buddy Demo Tutor (Deterministic)',
    createdAt: '2026-12-07T05:31:00.000Z',
  },
];

describe('Phase 24 (P24-02): Persistent Study Buddy AI Companion UI, Dual-Mode Switcher & Exam Lockout Shield', () => {
  it('renders External-AI Copilot mode (0 Credits, grounded prompt preview, Import Centre handoff)', () => {
    const html = renderToStaticMarkup(
      createElement(
        CompanionProvider,
        {
          activePath: '/app/planner',
          initialOpen: true,
          initialMode: 'external_copilot',
          initialContext: BASE_CONTEXT,
          initialCopilotResult: SAMPLE_COPILOT_RESULT,
        },
        createElement(StudyBuddyCompanionDrawer),
      ),
    );

    expect(html).toContain('Study Buddy Companion');
    expect(html).toContain('0 Credits');
    expect(html).toContain('Generate Grounded Prompt');
    expect(html).toContain('Open in Import Centre');
    expect(html).toContain('/app/imports?artifact=study_plan');
    expect(html).toContain('schema_version');
  });

  it('renders Integrated Tutor consent gate when integratedAiAccepted is false', () => {
    const html = renderToStaticMarkup(
      createElement(
        CompanionProvider,
        {
          activePath: '/app',
          initialOpen: true,
          initialMode: 'integrated_tutor',
          initialContext: {
            ...BASE_CONTEXT,
            consent: {
              integratedAiAccepted: false,
              acceptedAt: null,
              policyVersion: '2026-12-01',
            },
          },
        },
        createElement(StudyBuddyCompanionDrawer),
      ),
    );

    expect(html).toContain('Enable Integrated Study Buddy Tutor');
    expect(html).toContain('Accept &amp; Enable Integrated Tutor');
    expect(html).toContain('Use 0-Credit External Copilot Instead');
    expect(html).not.toContain('Ask Study Buddy');
  });

  it('renders active Integrated Tutor chat with citations, non-destructive plan proposal, quota bar, and UTC time', () => {
    const html = renderToStaticMarkup(
      createElement(
        CompanionProvider,
        {
          activePath: '/app/planner',
          initialOpen: true,
          initialMode: 'integrated_tutor',
          initialContext: BASE_CONTEXT,
          initialMessages: SAMPLE_MESSAGES,
        },
        createElement(StudyBuddyCompanionDrawer),
      ),
    );

    expect(html).toContain('39 / 40 credits left');
    expect(html).toContain('CSAT Reasoning (35% mastery)');
    expect(html).toContain('Suggested Plan Action');
    expect(html).toContain('Preview — won&#x27;t change your plan until you approve');
    expect(html).toContain('/app/planner');
    expect(html).toContain(formatCompanionUtcTime('2026-12-07T05:31:00.000Z'));
    expect(html).toContain('Ask Study Buddy');
  });

  it('renders fail-closed unconfigured provider state with 1-click fallback to 0-Credit External Copilot', () => {
    const html = renderToStaticMarkup(
      createElement(
        CompanionProvider,
        {
          activePath: '/app',
          initialOpen: true,
          initialMode: 'integrated_tutor',
          initialContext: {
            ...BASE_CONTEXT,
            runtimeMode: 'unconfigured',
          },
        },
        createElement(StudyBuddyCompanionDrawer),
      ),
    );

    expect(html).toContain('Integrated AI Provider Not Configured');
    expect(html).toContain('GEMINI_API_KEY');
    expect(html).toContain('Switch to 0-Credit External Copilot');
    expect(html).not.toContain('Ask Study Buddy');
  });

  it('engages Server-Authoritative Graded Exam Lockout Shield and blocks both Copilot & Tutor inputs', () => {
    const html = renderToStaticMarkup(
      createElement(
        CompanionProvider,
        {
          activePath: '/app/exams',
          initialOpen: true,
          initialMode: 'integrated_tutor',
          initialContext: {
            ...BASE_CONTEXT,
            activeRoute: '/app/exams',
            examLockout: {
              active: true,
              attemptId: 'att_locked_1',
              testId: 'test_devika_upsc_csat',
              testTitle: 'UPSC Prelims Polity & CSAT Mock #1',
              mode: 'examination',
              lockedReason:
                'AI Companion is locked while graded examination "UPSC Prelims Polity & CSAT Mock #1" is in progress.',
            },
          },
        },
        createElement(StudyBuddyCompanionDrawer),
      ),
    );

    expect(html).toContain('Study Buddy is paused during your exam');
    expect(html).toContain('UPSC Prelims Polity &amp; CSAT Mock #1');
    expect(html).toContain('Refresh Lockout Status');
    expect(html).not.toContain('Generate Grounded Prompt');
    expect(html).not.toContain('Ask Study Buddy');
  });

  it('wires Companion trigger into AppShell and ranks Companion/Copilot commands #1 in CommandPalette', () => {
    const navItems = buildLearnerWorkspaceNav(
      { roles: ['independent_learner'], memberships: [] },
      '/app',
    );

    const shellHtml = renderToStaticMarkup(
      createElement(
        AppShell,
        {
          navItems,
          activePath: '/app',
          userDisplayName: 'Maya Sen',
        },
        createElement('div', null, 'Workspace Body'),
      ),
    );
    expect(shellHtml).toContain('data-tour="ai-companion-trigger"');
    expect(shellHtml).toContain('Open Study Buddy AI Companion');

    const entries = buildCommandEntries(navItems, {
      canToggleTheme: true,
      canOpenCompanion: true,
    });
    const companionMatches = filterCommandEntries(entries, 'companion');
    expect(companionMatches[0]?.label).toBe('Open Study Buddy AI Companion');

    const copilotMatches = filterCommandEntries(entries, 'copilot');
    expect(copilotMatches[0]?.label).toBe('Open Zero-Credit External-AI Copilot');

    const paletteHtml = renderToStaticMarkup(
      createElement(CommandPalette, {
        open: true,
        onClose: vi.fn(),
        navItems,
        onOpenCompanion: vi.fn(),
      }),
    );
    expect(paletteHtml).toContain('Open Study Buddy AI Companion');
    expect(paletteHtml).toContain('Open Zero-Credit External-AI Copilot');
  });

  it('satisfies zero #hex, zero --color-status-*, zero @/server/ client imports, and zero emoji icons across src/components/companion/', () => {
    const companionDir = path.join(process.cwd(), 'src', 'components', 'companion');
    const files = collectTsFiles(companionDir);
    expect(files.length).toBeGreaterThanOrEqual(4);

    for (const filePath of files) {
      const content = readFileSync(filePath, 'utf8');
      const rel = path.relative(process.cwd(), filePath).replace(/\\/g, '/');

      expect(content, `${rel} must not contain inline #hex`).not.toMatch(
        /#[0-9a-fA-F]{3,8}\b/,
      );
      expect(content, `${rel} must not use --color-status-`).not.toContain(
        '--color-status-',
      );
      expect(content, `${rel} must not import @/server/`).not.toContain(
        '@/server/',
      );
      expect(content, `${rel} must not use emoji UI icons`).not.toMatch(
        /[\u{1F300}-\u{1FAFF}]/u,
      );
    }
  });
});
