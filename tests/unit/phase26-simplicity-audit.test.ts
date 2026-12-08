import fs from 'node:fs';
import path from 'node:path';
import React from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vitest';

import {
  AppShell,
  buildLearnerWorkspaceNav,
  getRolePrimaryNavHrefs,
} from '@/components/layout/AppShell';
import {
  CardActionMenu,
  CompactFilterBar,
  InfoChipPopover,
  WorkspacePageHeader,
} from '@/components/workspace/WorkspaceChrome';

const REPO_ROOT = process.cwd();

const USER_FACING_SCAN_ROOTS = [
  'src/components',
  'src/app/(public)',
  'src/app/(app)',
  'src/app/(institution)',
  'src/app/(creator)',
  'src/app/(admin)',
] as const;

/**
 * Documented Compulsory Technical Zones (per docs/design/PLAIN_LANGUAGE_AND_SIMPLICITY.md).
 * These 3 workspaces keep accurate developer / LMS / SRE terminology while still using
 * compact progressive-disclosure chrome.
 */
const COMPULSORY_TECHNICAL_ZONE_FILES = new Set<string>([
  'src/components/workspace/DeveloperPortalView.tsx',
  'src/components/workspace/IntegrationsPortalView.tsx',
  'src/components/workspace/PlatformOpsWorkspaceView.tsx',
]);

/**
 * Files containing documented external-AI JSON schema templates/examples where technical
 * JSON field names are intentionally shown inside code blocks.
 */
const SCHEMA_TEMPLATE_EXEMPT_FILES = new Set<string>([
  'src/components/workspace/PromptStudioView.tsx',
  'src/components/workspace/ImportCentreView.tsx',
  'src/components/help/help-content.ts',
]);

const STRICT_BANNED_JARGON_PATTERNS: ReadonlyArray<{
  readonly label: string;
  readonly regex: RegExp;
}> = [
  { label: 'ADR reference', regex: /\bADR-\d{4}\b/ },
  { label: 'Principle 15', regex: /\bPrinciple 15\b/ },
  { label: 'Zero-PII', regex: /\bZero-PII\b/i },
  { label: 'fail-closed', regex: /\bfail-closed\b/i },
  { label: 'Non-Transitivity', regex: /\bNon-Transitivity\b/i },
  { label: 'HTTP 401 · PROTECTED', regex: /HTTP 401\s*·\s*PROTECTED/i },
  { label: 'LIVE_PROVIDER_NOT_CONFIGURED', regex: /LIVE_PROVIDER_NOT_CONFIGURED/ },
];

const INTERNAL_MODEL_UI_COPY_PATTERNS: ReadonlyArray<{
  readonly label: string;
  readonly regex: RegExp;
}> = [
  { label: 'PersonalPlanInstance', regex: /\bPersonalPlanInstance\b/ },
  { label: 'workspaceScope', regex: /\bworkspaceScope\b/ },
  { label: 'ImmutableQuestionSnapshot', regex: /\bImmutableQuestionSnapshot\b/ },
  { label: 'PublishedTestSnapshot', regex: /\bPublishedTestSnapshot\b/ },
];

function collectFilesRecursive(
  dirRelative: string,
  extensions: readonly string[],
): string[] {
  const absoluteDir = path.join(REPO_ROOT, dirRelative);
  if (!fs.existsSync(absoluteDir)) {
    return [];
  }
  const results: string[] = [];
  const entries = fs.readdirSync(absoluteDir, { withFileTypes: true });
  for (const entry of entries) {
    const childRelative = path.posix.join(dirRelative, entry.name);
    if (entry.isDirectory()) {
      if (entry.name === 'node_modules' || entry.name === '.next') {
        continue;
      }
      results.push(...collectFilesRecursive(childRelative, extensions));
    } else if (
      entry.isFile() &&
      extensions.some((ext) => entry.name.endsWith(ext))
    ) {
      results.push(childRelative);
    }
  }
  return results.sort();
}

/**
 * Extracts user-visible copy candidates from JSX text nodes and standard UI string props
 * (`title`, `subtitle`, `description`, `label`, `body`, `placeholder`, `aria-label`)
 * so TypeScript field/interface identifiers do not trigger false positives while any
 * user-facing leak is caught immediately.
 */
function extractUserVisibleCopySegments(source: string): string[] {
  const withoutComments = source
    .replace(/\/\*[\s\S]*?\*\//g, ' ')
    .replace(/(^|\s)\/\/.*$/gm, ' ');

  const segments: string[] = [];

  // 1. User-facing JSX props with literal string values
  const propRegex =
    /\b(?:title|subtitle|description|label|body|placeholder|aria-label|badgeLabel)\s*=\s*(?:"([^"]*)"|'([^']*)'|\{`([^`]*)`\})/g;
  let propMatch: RegExpExecArray | null;
  while ((propMatch = propRegex.exec(withoutComments)) !== null) {
    const value = propMatch[1] ?? propMatch[2] ?? propMatch[3] ?? '';
    if (value.trim().length > 0) {
      segments.push(value);
    }
  }

  // 2. Plain text inside JSX element tags (`>text</tag>`)
  // Requiring a closing tag `</` eliminates TypeScript generic angle brackets like `useState<T>(null)`.
  const jsxTextRegex = />([^<>{};=]+)<\/[A-Za-z][A-Za-z0-9.]*>/g;
  let textMatch: RegExpExecArray | null;
  while ((textMatch = jsxTextRegex.exec(withoutComments)) !== null) {
    const value = textMatch[1]?.trim() ?? '';
    if (value.length > 0) {
      segments.push(value);
    }
  }

  return segments;
}

describe('Phase 26 — Repo-Wide Plain-Language, Navigation & Simplicity Audit', () => {
  it('blocks internal engineering jargon across all non-technical user-facing files', () => {
    const allFiles = USER_FACING_SCAN_ROOTS.flatMap((root) =>
      collectFilesRecursive(root, ['.ts', '.tsx']),
    );

    expect(allFiles.length).toBeGreaterThan(50);

    const strictViolations: string[] = [];
    const modelCopyViolations: string[] = [];

    for (const relPath of allFiles) {
      if (COMPULSORY_TECHNICAL_ZONE_FILES.has(relPath)) {
        continue;
      }

      const content = fs.readFileSync(path.join(REPO_ROOT, relPath), 'utf8');

      // Strip code-only comments before scanning for strict engineering jargon
      const codeWithoutBlockComments = content
        .replace(/\/\*[\s\S]*?\*\//g, ' ')
        .replace(/^\s*\/\/.*$/gm, ' ');

      for (const { label, regex } of STRICT_BANNED_JARGON_PATTERNS) {
        if (regex.test(codeWithoutBlockComments)) {
          strictViolations.push(`${relPath} matched banned jargon [${label}]`);
        }
      }

      if (
        relPath.endsWith('.tsx') &&
        !SCHEMA_TEMPLATE_EXEMPT_FILES.has(relPath)
      ) {
        const visibleSegments = extractUserVisibleCopySegments(content);
        for (const segment of visibleSegments) {
          for (const { label, regex } of INTERNAL_MODEL_UI_COPY_PATTERNS) {
            if (regex.test(segment)) {
              modelCopyViolations.push(
                `${relPath} exposed [${label}] in UI copy: "${segment.slice(0, 80)}"`,
              );
            }
          }
        }
      }
    }

    expect(strictViolations).toEqual([]);
    expect(modelCopyViolations).toEqual([]);
  });

  it('preserves accurate compulsory technical terminology inside Developer, Integrations & Platform Ops zones', () => {
    const developerSource = fs.readFileSync(
      path.join(REPO_ROOT, 'src/components/workspace/DeveloperPortalView.tsx'),
      'utf8',
    );
    const integrationsSource = fs.readFileSync(
      path.join(REPO_ROOT, 'src/components/workspace/IntegrationsPortalView.tsx'),
      'utf8',
    );
    const opsSource = fs.readFileSync(
      path.join(REPO_ROOT, 'src/components/workspace/PlatformOpsWorkspaceView.tsx'),
      'utf8',
    );

    expect(developerSource).toContain('OAuth');
    expect(developerSource).toContain('HMAC-SHA256');
    expect(developerSource).toContain('OpenAPI 3.1.0');

    expect(integrationsSource).toContain('DD-oodle');
    expect(integrationsSource).toContain('SSO');

    expect(opsSource).toContain('SLO');
    expect(opsSource).toContain('Kill Switch');
  });

  it('enforces <= 6 primary sidebar routes for all 8 roles while keeping 100% of authorized /app/* routes reachable via More tools', () => {
    const allRoles = [
      'independent_learner',
      'student',
      'teacher',
      'creator',
      'institution_admin',
      'developer',
      'platform_operator',
      'guardian_observer',
    ] as const;

    for (const role of allRoles) {
      const primaryHrefs = getRolePrimaryNavHrefs([role]);
      expect(primaryHrefs.length).toBeGreaterThanOrEqual(1);
      expect(primaryHrefs.length).toBeLessThanOrEqual(6);

      const memberships =
        role === 'institution_admin' || role === 'teacher' || role === 'student'
          ? [
              {
                institutionId: 'inst-demo-01',
                membershipStatus: 'active' as const,
                roles: [role],
              },
            ]
          : [];

      const navContext = {
        roles: [role],
        memberships,
        workspaceMode: 'learner' as const,
      };
      const authorizedRoutes = buildLearnerWorkspaceNav(navContext, '/app');
      expect(authorizedRoutes.length).toBeGreaterThan(0);

      const html = renderToStaticMarkup(
        React.createElement(
          AppShell,
          {
            workspaceMode: 'learner',
            sessionNav: navContext,
            activePath: '/app',
            userDisplayName: `Test ${role}`,
          },
          React.createElement('div', null, 'Workspace Body'),
        ),
      );

      expect(html).toContain('Main spaces');
      expect(html).toContain('More tools');
      expect(html).toContain('aria-expanded=');

      for (const route of authorizedRoutes) {
        expect(html).toContain(`href="${route.href}"`);
      }
    }
  });

  it('renders progressive-disclosure chrome primitives with accessible touch targets and ARIA semantics', () => {
    const html = renderToStaticMarkup(
      React.createElement(
        'div',
        null,
        React.createElement(WorkspacePageHeader, {
          groupLabel: 'My Learning',
          title: 'Study Planner & Schedule',
          subtitle: 'Plan your daily focus sessions cleanly.',
          infoPopover: {
            label: 'How your plan works',
            title: 'Your personal schedule stays safe',
            body: 'Updates from courses never overwrite your personal calendar.',
          },
          secondaryActions: [
            { id: 'export', label: 'Export schedule' },
            { id: 'import', label: 'Import draft' },
          ],
          actions: React.createElement('button', { type: 'button' }, 'Add Task'),
        }),
        React.createElement(CompactFilterBar, {
          searchValue: '',
          onSearchChange: () => {},
          searchPlaceholder: 'Search tasks...',
          activeAdvancedFilterCount: 1,
          advancedFilterContent: React.createElement(
            'div',
            null,
            'Status filter options',
          ),
        }),
        React.createElement(InfoChipPopover, {
          label: 'Private to you',
          title: 'Personal Privacy',
          body: 'Only you can view your private notes.',
        }),
        React.createElement(CardActionMenu, {
          ariaLabel: 'Task actions',
          items: [
            { id: 'edit', label: 'Edit task' },
            { id: 'delete', label: 'Delete task', destructive: true },
          ],
        }),
      ),
    );

    expect(html).toContain('Study Planner &amp; Schedule');
    expect(html).toContain('How your plan works');
    expect(html).toContain('Private to you');
    expect(html).toContain('aria-label="Task actions"');
    expect(html).toContain('min-h-11');
    expect(html).toContain('aria-expanded="false"');
    expect(html).toContain('aria-haspopup=');
  });

  it('enforces repo-wide static hygiene: zero #hex literals, zero @/server/ client imports, and zero --color-status-* tokens', () => {
    const appAndComponentFiles = [
      ...collectFilesRecursive('src/app', ['.ts', '.tsx', '.css']),
      ...collectFilesRecursive('src/components', ['.ts', '.tsx', '.css']),
    ];

    const hexViolations: string[] = [];
    const statusTokenViolations: string[] = [];
    const serverImportViolations: string[] = [];

    const hexColorRegex = /#(?:[0-9a-fA-F]{3}|[0-9a-fA-F]{6}|[0-9a-fA-F]{8})\b/;
    const statusTokenRegex = /--color-status-/;
    const serverImportRegex = /from\s+['"]@\/server\//;

    for (const relPath of appAndComponentFiles) {
      const content = fs.readFileSync(path.join(REPO_ROOT, relPath), 'utf8');

      if (relPath !== 'src/app/globals.css') {
        const lines = content.split('\n');
        lines.forEach((line, idx) => {
          // Ignore URL fragments like href="#main-content" or id="#..."
          const withoutUrlFragments = line.replace(
            /(?:href|url)\s*=\s*["']#[a-zA-Z0-9_-]+["']/g,
            '',
          );
          if (hexColorRegex.test(withoutUrlFragments)) {
            hexViolations.push(`${relPath}:${idx + 1}`);
          }
        });
      }

      if (statusTokenRegex.test(content)) {
        statusTokenViolations.push(relPath);
      }

      if (
        (relPath.startsWith('src/components/') ||
          relPath.startsWith('src/app/(public)/')) &&
        serverImportRegex.test(content)
      ) {
        serverImportViolations.push(relPath);
      }
    }

    expect(hexViolations).toEqual([]);
    expect(statusTokenViolations).toEqual([]);
    expect(serverImportViolations).toEqual([]);
  });
});
