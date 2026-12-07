import { existsSync, readdirSync, readFileSync, statSync } from 'node:fs';
import path from 'node:path';
import { createElement, type ComponentType, type ReactNode } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it, vi } from 'vitest';

vi.mock('next/navigation', () => ({
  useRouter: () => ({
    push: vi.fn(),
    replace: vi.fn(),
    refresh: vi.fn(),
    prefetch: vi.fn(),
    back: vi.fn(),
  }),
  usePathname: () => '/app',
  useSearchParams: () => new URLSearchParams(),
}));

import { AppShell } from '@/components/layout/AppShell';
import { CommandPalette } from '@/components/layout/CommandPalette';
import {
  buildLearnerWorkspaceNav,
  buildRoleAwareWorkspaceNav,
  type AppShellNavItem,
} from '@/components/layout/workspace-nav';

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

describe('Phase 22 Cross-Workspace UX, Route, Token & Accessibility Audit (P22-05)', () => {
  it('resolves every /app/* navigation href in workspace-nav.ts to an existing page.tsx under src/app/(app)/app/', () => {
    const root = process.cwd();
    const allRoles = [
      'independent_learner',
      'student',
      'teacher',
      'evaluator',
      'creator',
      'institution_member',
      'institution_admin',
      'platform_admin',
      'developer',
      'guardian_observer',
    ];

    const navLists: AppShellNavItem[][] = [
      buildLearnerWorkspaceNav({ roles: allRoles }, '/app'),
      buildRoleAwareWorkspaceNav(
        {
          roles: allRoles,
          memberships: [{ institutionId: 'inst-1', membershipStatus: 'active' }],
          workspaceMode: 'default',
        },
        '/app',
      ),
      buildRoleAwareWorkspaceNav(
        {
          roles: allRoles,
          memberships: [{ institutionId: 'inst-1', membershipStatus: 'active' }],
          workspaceMode: 'learner',
        },
        '/app',
      ),
    ];

    const checkedHrefs = new Set<string>();
    for (const list of navLists) {
      for (const item of list) {
        const cleanHref = item.href.split('?')[0] ?? item.href;
        if (cleanHref.startsWith('/app')) {
          checkedHrefs.add(cleanHref);
          const subPath = cleanHref.replace(/^\/app\/?/, '');
          const pagePath = subPath
            ? path.join(root, 'src', 'app', '(app)', 'app', subPath, 'page.tsx')
            : path.join(root, 'src', 'app', '(app)', 'app', 'page.tsx');
          expect(
            existsSync(pagePath),
            `Navigation href ${cleanHref} must map to ${pagePath}`,
          ).toBe(true);
        }
      }
    }

    expect(checkedHrefs.size).toBeGreaterThanOrEqual(18);
  });

  it('enforces zero #hex literals, zero --color-status-*, zero @/server/ client imports, and zero /login links', () => {
    const root = process.cwd();
    const uiFiles = [
      ...collectFiles(path.join(root, 'src', 'app'), ['.ts', '.tsx']),
      ...collectFiles(path.join(root, 'src', 'components'), ['.ts', '.tsx']),
    ];

    for (const filePath of uiFiles) {
      const content = readFileSync(filePath, 'utf8');
      const rel = path.relative(root, filePath).replace(/\\/g, '/');

      if (!rel.endsWith('src/app/globals.css')) {
        expect(content, `${rel} must not contain inline #hex literals`).not.toMatch(
          /#[0-9a-fA-F]{3,8}\b/,
        );
      }
      expect(content, `${rel} must not use invalid --color-status-*`).not.toContain(
        '--color-status-',
      );
    }

    for (const filePath of collectFiles(path.join(root, 'src', 'components'), [
      '.ts',
      '.tsx',
    ])) {
      const content = readFileSync(filePath, 'utf8');
      const rel = path.relative(root, filePath).replace(/\\/g, '/');
      expect(content, `${rel} must not import @/server/`).not.toContain('@/server/');
    }

    for (const filePath of collectFiles(path.join(root, 'src'), ['.ts', '.tsx'])) {
      const content = readFileSync(filePath, 'utf8');
      const rel = path.relative(root, filePath).replace(/\\/g, '/');
      expect(content, `${rel} must not contain stray /login href`).not.toMatch(
        /href=["']\/login["']/,
      );
    }
  });

  it('verifies all 22 primary workspace views and AccountPreferencesPanel use WorkspacePageHeader consistently', () => {
    const root = process.cwd();
    const primaryViewFiles = [
      'src/components/workspace/LearnerDashboardView.tsx',
      'src/components/workspace/LearningPlannerView.tsx',
      'src/components/workspace/LearningProgressView.tsx',
      'src/components/workspace/SyllabusManagerView.tsx',
      'src/components/workspace/ResourceLibraryView.tsx',
      'src/components/workspace/PromptStudioView.tsx',
      'src/components/workspace/ImportCentreView.tsx',
      'src/components/workspace/ExamWorkspaceView.tsx',
      'src/components/workspace/ResultsAnalyticsView.tsx',
      'src/components/workspace/QuestionBankView.tsx',
      'src/components/workspace/TestBuilderView.tsx',
      'src/components/workspace/MarketplaceDiscoveryView.tsx',
      'src/components/workspace/CommerceCheckoutView.tsx',
      'src/components/workspace/CreatorWorkspaceView.tsx',
      'src/components/workspace/CreatorPayoutsView.tsx',
      'src/components/workspace/InstitutionWorkspaceView.tsx',
      'src/components/workspace/AssignmentsWorkspaceView.tsx',
      'src/components/workspace/LiveLearningWorkspaceView.tsx',
      'src/components/workspace/DeveloperPortalView.tsx',
      'src/components/workspace/IntegrationsPortalView.tsx',
      'src/components/workspace/PlatformOpsWorkspaceView.tsx',
      'src/components/account/AccountPreferencesPanel.tsx',
      'src/components/help/HelpCenterView.tsx',
    ];

    expect(primaryViewFiles).toHaveLength(23);

    for (const rel of primaryViewFiles) {
      const full = path.join(root, rel);
      expect(existsSync(full), `${rel} must exist`).toBe(true);
      const content = readFileSync(full, 'utf8');
      expect(content, `${rel} must render WorkspacePageHeader`).toContain(
        'WorkspacePageHeader',
      );
      expect(content, `${rel} must actually invoke <WorkspacePageHeader`).toContain(
        '<WorkspacePageHeader',
      );
    }
  });

  it('verifies AppShell and CommandPalette render accessible ARIA landmarks, skip link, and mobile quick-bar', () => {
    const Shell = AppShell as ComponentType<{
      readonly activePath?: string;
      readonly sessionNav?: {
        readonly roles: readonly string[];
        readonly workspaceMode?: 'default' | 'learner';
      };
      readonly userDisplayName?: string;
      readonly children?: ReactNode;
    }>;

    const navItems = buildLearnerWorkspaceNav(
      { roles: ['independent_learner', 'teacher'], workspaceMode: 'learner' },
      '/app',
    );

    const shellHtml = renderToStaticMarkup(
      createElement(
        Shell,
        {
          activePath: '/app',
          sessionNav: {
            roles: ['independent_learner', 'teacher'],
            workspaceMode: 'learner',
          },
          userDisplayName: 'Maya Sen',
        },
        createElement('div', null, 'Workspace body'),
      ),
    );

    expect(shellHtml).toContain('href="#main-content"');
    expect(shellHtml).toContain('Skip to main content');
    expect(shellHtml).toContain('id="main-content"');
    expect(shellHtml).toContain('aria-label="Workspace sidebar"');
    expect(shellHtml).toContain('aria-label="Mobile quick navigation"');

    const paletteHtml = renderToStaticMarkup(
      createElement(CommandPalette, {
        open: true,
        onClose: () => {},
        navItems,
        isDark: false,
      }),
    );

    expect(paletteHtml).toContain('role="dialog"');
    expect(paletteHtml).toContain('aria-modal="true"');
    expect(paletteHtml).toContain('role="combobox"');
    expect(paletteHtml).toContain('role="listbox"');
    expect(paletteHtml).toContain('max-h-[calc(100dvh-1rem)]');
  });
});
