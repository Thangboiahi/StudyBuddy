import { existsSync, readdirSync, readFileSync, statSync } from 'node:fs';
import path from 'node:path';
import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it, vi } from 'vitest';

vi.mock('next/navigation', () => ({
  usePathname: () => '/app/help',
}));

import {
  ContextualGuideDrawer,
  DEFAULT_CONTEXTUAL_GUIDE,
  HELP_ARTICLES,
  HelpCenterView,
  SAMPLE_TEMPLATES,
  buildArticleMarkdown,
  filterHelpArticles,
  filterSampleTemplates,
  getContextualGuideForPath,
  getHelpArticleBySlug,
} from '@/components/help';
import { CommandPalette } from '@/components/layout/CommandPalette';
import {
  buildCommandEntries,
  buildLearnerWorkspaceNav,
  filterCommandEntries,
  inferGroupForPath,
} from '@/components/layout/workspace-nav';
import { getTourById } from '@/components/onboarding';
import { validateImportPayload } from '@/server/prompt-studio/import-pipeline';

const ROOT_DIR = process.cwd();

function collectFiles(dir: string, exts: readonly string[]): string[] {
  const out: string[] = [];
  for (const entry of readdirSync(dir)) {
    const full = path.join(dir, entry);
    const st = statSync(full);
    if (st.isDirectory()) {
      out.push(...collectFiles(full, exts));
    } else if (exts.some((ext) => entry.endsWith(ext))) {
      out.push(full);
    }
  }
  return out;
}

describe('Phase 23 — Contextual Guide Drawers, /app/help Hub & Sample Templates (P23-02)', () => {
  it('resolves tailored contextual guides across core workspaces and falls back cleanly on unknown routes', () => {
    const targetPaths = [
      '/app',
      '/app/planner',
      '/app/exams',
      '/app/institutions',
      '/app/platform-ops',
      '/app/creator',
      '/app/creator/payouts',
      '/app/help',
    ];

    for (const routePath of targetPaths) {
      const guide = getContextualGuideForPath(routePath);
      expect(guide.path).toBe(routePath);
      expect(guide.title.trim().length).toBeGreaterThan(0);
      expect(guide.summary.trim().length).toBeGreaterThan(0);
      expect(guide.quickSteps.length).toBeGreaterThanOrEqual(2);
      expect(guide.keyRule.trim().length).toBeGreaterThan(0);
      for (const slug of guide.relatedArticleSlugs) {
        expect(
          getHelpArticleBySlug(slug),
          `Contextual guide ${routePath} references valid article "${slug}"`,
        ).not.toBeNull();
      }
      if (guide.relatedTourId) {
        expect(getTourById(guide.relatedTourId)).not.toBeNull();
      }
    }

    // Sub-paths, query strings, and unknown paths
    expect(getContextualGuideForPath('/app/planner?tab=errors').path).toBe(
      '/app/planner',
    );
    expect(getContextualGuideForPath('/app/creator/payouts/').path).toBe(
      '/app/creator/payouts',
    );
    expect(getContextualGuideForPath('/app/unknown-route')).toEqual(
      DEFAULT_CONTEXTUAL_GUIDE,
    );
  });

  it('provides >= 8 Blueprint Section 19.7 articles with working keyword/category filters and Markdown exports', () => {
    expect(HELP_ARTICLES.length).toBeGreaterThanOrEqual(8);

    const jsonArticles = filterHelpArticles('JSON');
    expect(
      jsonArticles.some((a) => a.slug === 'json-import-validation-and-staging'),
    ).toBe(true);

    const entitlementArticles = filterHelpArticles(
      'entitlement',
      'institutions_and_creators',
    );
    expect(
      entitlementArticles.some(
        (a) => a.slug === 'creator-marketplace-and-entitlements',
      ),
    ).toBe(true);

    expect(filterHelpArticles('nonexistent-xyz-term-999')).toHaveLength(0);

    for (const article of HELP_ARTICLES) {
      const md = buildArticleMarkdown(article);
      expect(md).toContain(`# ${article.title}`);
      expect(md).toContain(`## ${article.sections[0]?.heading ?? ''}`);
      expect(md).toContain('- [ ] ');
      expect(article.filename.endsWith('.md')).toBe(true);
    }
  });

  it('provides valid JSON.parse sample templates aligned with schema_version 1.0.0 import validation', () => {
    expect(SAMPLE_TEMPLATES.length).toBeGreaterThanOrEqual(4);
    expect(filterSampleTemplates('prompt').length).toBeGreaterThanOrEqual(1);

    const syllabusTemplate = SAMPLE_TEMPLATES.find(
      (t) => t.id === 'sample-syllabus-json',
    );
    const studyPlanTemplate = SAMPLE_TEMPLATES.find(
      (t) => t.id === 'sample-study-plan-json',
    );
    const questionBankTemplate = SAMPLE_TEMPLATES.find(
      (t) => t.id === 'sample-question-bank-json',
    );

    expect(syllabusTemplate).toBeDefined();
    expect(studyPlanTemplate).toBeDefined();
    expect(questionBankTemplate).toBeDefined();

    for (const jsonTemplate of [
      syllabusTemplate!,
      studyPlanTemplate!,
      questionBankTemplate!,
    ]) {
      const parsed = JSON.parse(jsonTemplate.content) as Record<string, unknown>;
      expect(parsed.schema_version).toBe('1.0.0');
    }

    const syllabusReport = validateImportPayload(
      syllabusTemplate!.content,
      'syllabus',
    );
    expect(syllabusReport.valid).toBe(true);
    expect(syllabusReport.errorsCount).toBe(0);

    const studyPlanReport = validateImportPayload(
      studyPlanTemplate!.content,
      'study_plan',
    );
    expect(studyPlanReport.valid).toBe(true);
    expect(studyPlanReport.errorsCount).toBe(0);
  });

  it('renders HelpCenterView & ContextualGuideDrawer cleanly via SSR and maintains zero #hex, --color-status-*, @/server/, or emoji leaks', () => {
    const defaultHtml = renderToStaticMarkup(
      createElement(HelpCenterView, {
        userRoles: ['independent_learner', 'creator'],
      }),
    );
    expect(defaultHtml).toContain('Tutorials, Guides &amp; Templates');
    expect(defaultHtml).toContain('Browse Prompt Studio');
    expect(defaultHtml).toContain('Search tutorials and guides');
    expect(defaultHtml).toContain('Getting Started: One Universal Account');
    expect(defaultHtml).not.toMatch(/#[0-9a-fA-F]{3,8}\b/);

    // Deep-linked ?article=<slug> opens Guide Reader drawer immediately with Download .md & Print Guide
    const readerHtml = renderToStaticMarkup(
      createElement(HelpCenterView, {
        initialArticleSlug: 'living-study-planner-and-error-notebook',
      }),
    );
    expect(readerHtml).toContain('role="dialog"');
    expect(readerHtml).toContain('Download .md');
    expect(readerHtml).toContain('Print Guide');
    expect(readerHtml).toContain('Derived Schedules Never Silently Overwrite');

    // Templates tab renders Copy Template & direct workspace links
    const templatesHtml = renderToStaticMarkup(
      createElement(HelpCenterView, {
        initialTab: 'templates',
      }),
    );
    expect(templatesHtml).toContain('Copy Template');
    expect(templatesHtml).toContain('Download File');
    expect(templatesHtml).toContain('href="/app/imports"');
    expect(templatesHtml).toContain('href="/app/prompt-studio"');
    expect(templatesHtml).toContain('href="/app/question-bank"');

    // Shortcuts tab
    const shortcutsHtml = renderToStaticMarkup(
      createElement(HelpCenterView, {
        initialTab: 'shortcuts',
      }),
    );
    expect(shortcutsHtml).toContain('Global Keyboard Navigation');
    expect(shortcutsHtml).toContain('Cmd / Ctrl + K');

    // ContextualGuideDrawer open vs closed
    expect(
      renderToStaticMarkup(
        createElement(ContextualGuideDrawer, {
          open: false,
          onClose: () => {},
          pathname: '/app/planner',
        }),
      ),
    ).toBe('');

    const drawerHtml = renderToStaticMarkup(
      createElement(ContextualGuideDrawer, {
        open: true,
        onClose: () => {},
        pathname: '/app/planner',
        onStartTour: () => {},
      }),
    );
    expect(drawerHtml).toContain('role="dialog"');
    expect(drawerHtml).toContain('Living Study Planner Guide');
    expect(drawerHtml).toContain('Key Privacy &amp; Integrity Rule');
    expect(drawerHtml).toContain('Start Interactive Page Tour');
    expect(drawerHtml).toContain('/app/help?article=living-study-planner-and-error-notebook');
    expect(drawerHtml).toContain('Browse Full Help Center');
    expect(drawerHtml).not.toMatch(/#[0-9a-fA-F]{3,8}\b/);

    const helpFiles = collectFiles(
      path.join(ROOT_DIR, 'src', 'components', 'help'),
      ['.ts', '.tsx'],
    );
    expect(helpFiles.length).toBeGreaterThanOrEqual(3);

    const emojiPattern = /[\u{1F300}-\u{1FAFF}\u{2600}-\u{27BF}]/u;
    for (const filePath of helpFiles) {
      const content = readFileSync(filePath, 'utf8');
      const rel = path.relative(ROOT_DIR, filePath).replace(/\\/g, '/');
      expect(content, `${rel} must not contain #hex literals`).not.toMatch(
        /#[0-9a-fA-F]{3,8}\b/,
      );
      expect(content, `${rel} must not contain --color-status-*`).not.toContain(
        '--color-status-',
      );
      expect(content, `${rel} must not import @/server/`).not.toContain(
        '@/server/',
      );
      expect(content, `${rel} must not contain emoji UI icons`).not.toMatch(
        emojiPattern,
      );
    }
  });

  it('wires /app/help into AppShell navigation, route tree, and CommandPalette Contextual Page Guide action', () => {
    const pageFile = path.join(
      ROOT_DIR,
      'src',
      'app',
      '(app)',
      'app',
      'help',
      'page.tsx',
    );
    expect(existsSync(pageFile)).toBe(true);
    expect(inferGroupForPath('/app/help')).toBe('platform');

    const navItems = buildLearnerWorkspaceNav(
      { roles: ['independent_learner'], memberships: [] },
      '/app/help',
    );
    const helpNav = navItems.find((item) => item.href === '/app/help');
    expect(helpNav).toBeDefined();
    expect(helpNav?.active).toBe(true);
    expect(helpNav?.group).toBe('platform');

    const entries = buildCommandEntries(navItems, {
      canToggleTheme: true,
      isDark: false,
      canOpenWizard: true,
      canStartTour: true,
      canOpenPageGuide: true,
      activeTourLabel: 'Today Hub Tour',
    });

    const pageGuideMatches = filterCommandEntries(entries, 'page guide');
    expect(
      pageGuideMatches.some((item) => item.actionId === 'open-page-guide'),
    ).toBe(true);
    expect(pageGuideMatches[0]?.actionId).toBe('open-page-guide');

    const helpRouteMatches = filterCommandEntries(entries, 'templates');
    expect(helpRouteMatches.some((item) => item.href === '/app/help')).toBe(
      true,
    );

    const paletteHtml = renderToStaticMarkup(
      createElement(CommandPalette, {
        open: true,
        onClose: () => {},
        navItems,
        onToggleTheme: () => {},
        onOpenWizard: () => {},
        onStartTour: () => {},
        onOpenPageGuide: () => {},
        activeTourLabel: 'Today Hub Tour',
      }),
    );
    expect(paletteHtml).toContain('Open Contextual Page Guide');
    expect(paletteHtml).toContain('Help &amp; Tutorials');
  });
});
