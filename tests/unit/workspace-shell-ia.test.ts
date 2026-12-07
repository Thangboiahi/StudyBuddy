import fs from 'node:fs';
import path from 'node:path';
import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it, vi } from 'vitest';
import {
  AppShell,
  WorkspaceSessionNavProvider,
  buildLearnerWorkspaceNav,
  getDefaultExpandedGroups,
} from '@/components/layout/AppShell';
import { CommandPalette } from '@/components/layout/CommandPalette';
import {
  buildCommandEntries,
  filterCommandEntries,
} from '@/components/layout/workspace-nav';
import { ThemeProvider } from '@/components/theme/ThemeProvider';
import { MasteryBar, MetricStatTile, ProgressRing } from '@/components/ui';
import {
  ActionDrawerForm,
  WorkspacePageHeader,
} from '@/components/workspace/WorkspaceChrome';

vi.mock('next/navigation', () => ({
  usePathname: () => '/app',
}));

const ROOT_DIR = process.cwd();

describe('Phase 22 — Role-Adaptive AppShell IA, Command Palette & Shared Primitives (P22-01)', () => {
  it('preserves buildLearnerWorkspaceNav route coverage and enriches items with groups, icons, keywords, and 0 Credits badge', () => {
    const navItems = buildLearnerWorkspaceNav(
      { roles: ['independent_learner', 'creator'], memberships: [] },
      '/app/prompt-studio',
    );

    const promptStudio = navItems.find(
      (item) => item.href === '/app/prompt-studio',
    );
    expect(promptStudio).toBeDefined();
    expect(promptStudio?.active).toBe(true);
    expect(promptStudio?.group).toBe('learning');
    expect(promptStudio?.badge).toBe('0 Credits');
    expect(promptStudio?.iconId).toBe('sparkles');

    const progressItem = navItems.find((item) => item.href === '/app/progress');
    expect(progressItem?.group).toBe('assessments');
    expect(progressItem?.keywords).toContain('error');

    const discoverItem = navItems.find((item) => item.href === '/app/discover');
    expect(discoverItem?.group).toBe('marketplace');
  });

  it('expands role-appropriate navigation groups and always keeps the active path group expanded', () => {
    expect(
      getDefaultExpandedGroups('/app', ['independent_learner']),
    ).toEqual(['learning']);

    const teacherGroups = getDefaultExpandedGroups('/app/assignments', [
      'teacher',
    ]);
    expect(teacherGroups).toContain('assessments');
    expect(teacherGroups).toContain('institution');

    const creatorGroups = getDefaultExpandedGroups('/creator', ['creator']);
    expect(creatorGroups).toContain('marketplace');

    const opsGroups = getDefaultExpandedGroups('/app/platform-ops', [
      'platform_operator',
    ]);
    expect(opsGroups).toContain('platform');

    // Active path's group is always expanded even if role list doesn't prioritize it
    const activeMarketplace = getDefaultExpandedGroups('/app/discover', [
      'independent_learner',
    ]);
    expect(activeMarketplace).toContain('marketplace');
    expect(activeMarketplace).toContain('learning');
  });

  it('filters CommandPalette entries by label, group, and domain keywords and renders accessible combobox/dialog markup', () => {
    const navItems = buildLearnerWorkspaceNav(
      { roles: ['independent_learner', 'teacher'], memberships: [] },
      '/app',
    );
    const entries = buildCommandEntries(navItems, {
      canToggleTheme: true,
      isDark: false,
    });

    const errorMatches = filterCommandEntries(entries, 'error');
    expect(errorMatches.some((item) => item.href === '/app/progress')).toBe(
      true,
    );

    const jsonMatches = filterCommandEntries(entries, 'json');
    expect(jsonMatches.some((item) => item.href === '/app/imports')).toBe(true);
    expect(jsonMatches.some((item) => item.href === '/app/prompt-studio')).toBe(
      true,
    );

    const gradingMatches = filterCommandEntries(entries, 'grading');
    expect(gradingMatches.some((item) => item.href === '/app/results')).toBe(
      true,
    );
    expect(
      gradingMatches.some((item) => item.href === '/app/assignments'),
    ).toBe(true);

    const webhookMatches = filterCommandEntries(entries, 'webhook');
    expect(
      webhookMatches.some((item) => item.href === '/app/developers'),
    ).toBe(true);
    expect(
      webhookMatches.some((item) => item.href === '/app/integrations'),
    ).toBe(true);

    const paletteHtml = renderToStaticMarkup(
      createElement(CommandPalette, {
        open: true,
        onClose: () => {},
        navItems,
        onToggleTheme: () => {},
        isDark: false,
      }),
    );
    expect(paletteHtml).toContain('role="dialog"');
    expect(paletteHtml).toContain('aria-modal="true"');
    expect(paletteHtml).toContain('role="combobox"');
    expect(paletteHtml).toContain('role="listbox"');
    expect(paletteHtml).toContain('Switch to Dark Theme');
    expect(paletteHtml).not.toMatch(/#[0-9a-fA-F]{3,8}/);
  });

  it('renders AppShell with skip link, grouped collapsible nav, Cmd+K trigger, mobile bottom quick-bar, and zero #hex literals', () => {
    const html = renderToStaticMarkup(
      createElement(
        ThemeProvider,
        null,
        createElement(
          WorkspaceSessionNavProvider,
          {
            roles: ['independent_learner'],
            memberships: [],
            workspaceMode: 'learner',
            userDisplayName: 'Maya Sen',
          },
          createElement(
            AppShell,
            {
              contextLabel: 'Personal Learner',
              activePath: '/app',
            },
            'Dashboard body',
          ),
        ),
      ),
    );

    expect(html).toContain('sb-skip-link');
    expect(html).toContain('href="#main-content"');
    expect(html).toContain('My Learning');
    expect(html).toContain('Assessments &amp; Mastery');
    expect(html).toContain('Open quick navigation and commands');
    expect(html).toContain('aria-label="Mobile quick navigation"');
    expect(html).toContain('Today');
    expect(html).toContain('Planner');
    expect(html).toContain('Exams');
    expect(html).toContain('Progress');
    expect(html).toContain('More');
    expect(html).toContain('Maya Sen');
    expect(html).toContain('pb-20 lg:pb-8');
    expect(html).not.toMatch(/#[0-9a-fA-F]{3,8}/);
  });

  it('renders ProgressRing, MasteryBar, MetricStatTile, WorkspacePageHeader, and ActionDrawerForm cleanly with zero #hex literals', () => {
    const html = renderToStaticMarkup(
      createElement(
        'div',
        null,
        createElement(WorkspacePageHeader, {
          groupLabel: 'My Learning',
          title: 'Today Hub',
          subtitle: 'Focused daily plan and deadlines.',
        }),
        createElement(ProgressRing, {
          value: 72,
          label: 'Schedule Coverage',
          sublabel: '13 of 18 tasks',
        }),
        createElement(MasteryBar, {
          label: 'Indian Polity',
          value: 82,
          threshold: 70,
          meta: '12/14 verified',
        }),
        createElement(MetricStatTile, {
          label: 'Planned Focus',
          value: '110 min',
          caption: '3 blocks today',
        }),
        createElement(
          ActionDrawerForm,
          {
            open: true,
            onClose: () => {},
            title: 'Add Personal Goal',
            onSubmit: () => {},
          },
          createElement('input', { type: 'text', 'aria-label': 'Goal title' }),
        ),
      ),
    );

    expect(html).toContain('Today Hub');
    expect(html).toContain('role="progressbar"');
    expect(html).toContain('aria-valuenow="72"');
    expect(html).toContain('aria-valuenow="82"');
    expect(html).toContain('72%');
    expect(html).toContain('110 min');
    expect(html).toContain('Add Personal Goal');
    expect(html).not.toMatch(/#[0-9a-fA-F]{3,8}/);

    const newFiles = [
      'src/components/layout/AppShell.tsx',
      'src/components/layout/CommandPalette.tsx',
      'src/components/layout/WorkspaceIcons.tsx',
      'src/components/layout/workspace-nav.ts',
      'src/components/ui/DataViz.tsx',
      'src/components/workspace/WorkspaceChrome.tsx',
    ];
    for (const file of newFiles) {
      const content = fs.readFileSync(path.join(ROOT_DIR, file), 'utf8');
      expect(content, `${file} must not import @/server/`).not.toMatch(
        /from\s+['"]@\/server\//,
      );
      expect(content, `${file} must not contain #hex`).not.toMatch(
        /#[0-9a-fA-F]{3,8}/,
      );
    }
  });

  it('includes Switch Demo Role (Sign In) in Command Palette and AppShell only when Demo Mode is enabled (P25-01B)', () => {
    const navItems = buildLearnerWorkspaceNav(
      { roles: ['independent_learner'], memberships: [] },
      '/app',
    );

    const demoEntries = buildCommandEntries(navItems, {
      canToggleTheme: true,
      demoModeEnabled: true,
    });
    const prodEntries = buildCommandEntries(navItems, {
      canToggleTheme: true,
      demoModeEnabled: false,
    });

    expect(
      demoEntries.some(
        (entry) =>
          entry.href === '/auth/sign-in' &&
          entry.label === 'Switch Demo Role (Sign In)',
      ),
    ).toBe(true);
    expect(
      filterCommandEntries(demoEntries, 'switch role').some(
        (entry) => entry.href === '/auth/sign-in',
      ),
    ).toBe(true);
    expect(prodEntries.some((entry) => entry.href === '/auth/sign-in')).toBe(
      false,
    );

    const envRecord = process.env as Record<string, string | undefined>;
    const previous = envRecord.NEXT_PUBLIC_STUDY_BUDDY_DEMO_MODE;
    try {
      envRecord.NEXT_PUBLIC_STUDY_BUDDY_DEMO_MODE = 'true';
      const demoShellHtml = renderToStaticMarkup(
        createElement(
          ThemeProvider,
          null,
          createElement(
            AppShell,
            { contextLabel: 'Personal Learner', activePath: '/app' },
            'Body',
          ),
        ),
      );
      expect(demoShellHtml).toContain('Switch Role');
      expect(demoShellHtml).toContain('href="/auth/sign-in"');

      envRecord.NEXT_PUBLIC_STUDY_BUDDY_DEMO_MODE = 'false';
      const prodShellHtml = renderToStaticMarkup(
        createElement(
          ThemeProvider,
          null,
          createElement(
            AppShell,
            { contextLabel: 'Personal Learner', activePath: '/app' },
            'Body',
          ),
        ),
      );
      expect(prodShellHtml).not.toContain('Switch Role');
    } finally {
      if (previous === undefined) {
        delete envRecord.NEXT_PUBLIC_STUDY_BUDDY_DEMO_MODE;
      } else {
        envRecord.NEXT_PUBLIC_STUDY_BUDDY_DEMO_MODE = previous;
      }
    }
  });
});
