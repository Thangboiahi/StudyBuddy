import fs from 'node:fs';
import path from 'node:path';
import { describe, expect, it } from 'vitest';

const ROOT_DIR = process.cwd();

function readRepoFile(relativePath: string): string {
  return fs.readFileSync(path.join(ROOT_DIR, relativePath), 'utf8');
}

function collectFilesRecursively(
  dirRelativePath: string,
  extensions: readonly string[],
): string[] {
  const startDir = path.join(ROOT_DIR, dirRelativePath);
  if (!fs.existsSync(startDir)) {
    return [];
  }

  const collected: string[] = [];
  const stack = [startDir];

  while (stack.length > 0) {
    const current = stack.pop();
    if (!current) {
      continue;
    }
    const entries = fs.readdirSync(current, { withFileTypes: true });
    for (const entry of entries) {
      const fullPath = path.join(current, entry.name);
      if (entry.isDirectory()) {
        stack.push(fullPath);
      } else if (
        entry.isFile() &&
        extensions.some((ext) => entry.name.endsWith(ext))
      ) {
        collected.push(path.relative(ROOT_DIR, fullPath).replaceAll('\\', '/'));
      }
    }
  }

  return collected.sort();
}

describe('Phase 1 Appendix A Foundation Audit', () => {
  it('preserves browser zoom in src/app/layout.tsx without user-scalable restrictions', () => {
    const rootLayout = readRepoFile('src/app/layout.tsx');
    expect(rootLayout).not.toMatch(/userScalable\s*:\s*false/);
    expect(rootLayout).not.toMatch(/user-scalable\s*=\s*no/i);
    expect(rootLayout).not.toMatch(/maximumScale\s*:\s*1(\b|\s|,)/);
    expect(rootLayout).not.toMatch(/maximum-scale\s*=\s*1(\b|\s|,|")/i);
  });

  it('enforces ADR-0002 / ADR-0006 public route-group isolation', () => {
    const publicFiles = collectFilesRecursively('src/app/(public)', ['.ts', '.tsx']);
    expect(publicFiles.length).toBeGreaterThan(0);

    const forbiddenImportPattern =
      /from\s+['"](?:@\/server\/|.*src\/server\/|.*\(app\)|.*\(institution\)|.*\(creator\)|.*\(admin\))/;

    for (const filePath of publicFiles) {
      const content = readRepoFile(filePath);
      expect(
        content,
        `Public file ${filePath} must not import server-only or protected workspace modules`,
      ).not.toMatch(forbiddenImportPattern);
    }
  });

  it('enforces fail-closed server session guards across all protected route-group layouts', () => {
    const protectedWorkspaces = [
      { layout: 'src/app/(app)/layout.tsx', role: 'learner' },
      { layout: 'src/app/(institution)/layout.tsx', role: 'institution' },
      { layout: 'src/app/(creator)/layout.tsx', role: 'creator' },
      { layout: 'src/app/(admin)/layout.tsx', role: 'admin' },
    ] as const;

    for (const workspace of protectedWorkspaces) {
      const content = readRepoFile(workspace.layout);
      expect(content).toContain("export const dynamic = 'force-dynamic';");
      expect(content).toContain('@/server/auth/session-guard');
      expect(content).toContain(`requireWorkspaceAccess('${workspace.role}')`);
      expect(content).toContain('WorkspaceAccessBoundary');
    }
  });

  it('provides loading.tsx, error.tsx, and global-error.tsx boundaries across route groups', () => {
    const routeGroups = ['(public)', '(app)', '(institution)', '(creator)', '(admin)'];
    for (const group of routeGroups) {
      expect(
        fs.existsSync(path.join(ROOT_DIR, 'src/app', group, 'loading.tsx')),
        `Missing loading.tsx in ${group}`,
      ).toBe(true);
    }

    const errorGroups = ['(app)', '(institution)', '(creator)', '(admin)'];
    for (const group of errorGroups) {
      expect(
        fs.existsSync(path.join(ROOT_DIR, 'src/app', group, 'error.tsx')),
        `Missing error.tsx in ${group}`,
      ).toBe(true);
    }

    expect(fs.existsSync(path.join(ROOT_DIR, 'src/app/error.tsx'))).toBe(true);
    expect(fs.existsSync(path.join(ROOT_DIR, 'src/app/global-error.tsx'))).toBe(true);
  });

  it('defines required semantic CSS tokens, z-index tiers, scroll-padding-top, and reduced-motion rules', () => {
    const css = readRepoFile('src/app/globals.css');
    const requiredTokens = [
      '--color-brand-primary',
      '--color-brand-secondary',
      '--color-brand-accent',
      '--color-bg',
      '--color-surface',
      '--color-text',
      '--color-border',
      '--color-focus',
      '--color-success',
      '--color-warning',
      '--color-danger',
      '--color-info',
      '--z-sticky',
      '--z-modal',
      '--z-toast',
      'prefers-reduced-motion',
      'scroll-padding-top',
    ];

    for (const token of requiredTokens) {
      expect(css, `Missing ${token} in src/app/globals.css`).toContain(token);
    }
  });

  it('contains zero inline #hex color literals across src/app and src/components', () => {
    const appFiles = collectFilesRecursively('src/app', ['.ts', '.tsx']);
    const componentFiles = collectFilesRecursively('src/components', ['.ts', '.tsx']);
    const targetFiles = [...appFiles, ...componentFiles];
    expect(targetFiles.length).toBeGreaterThan(0);

    const hexColorRegex = /#[0-9a-fA-F]{3,8}\b/g;

    for (const filePath of targetFiles) {
      const content = readRepoFile(filePath);
      const matches = content.match(hexColorRegex) ?? [];
      expect(
        matches,
        `Found inline #hex literal(s) in ${filePath}: ${matches.join(', ')}`,
      ).toEqual([]);
    }
  });

  it('verifies CI workflow, core governance specs, and ACCEPTED Phase 1 ADRs exist', () => {
    const requiredDocs = [
      '.github/workflows/ci.yml',
      'docs/architecture/DATA_MODEL.md',
      'docs/architecture/IDENTITY_AND_AUTHORIZATION.md',
      'docs/product/REQUIREMENTS_REGISTER.md',
    ];

    for (const filePath of requiredDocs) {
      expect(
        fs.existsSync(path.join(ROOT_DIR, filePath)),
        `Missing required deliverable ${filePath}`,
      ).toBe(true);
    }

    const adrFiles = [
      'docs/architecture/adr/ADR-0002-nextjs-deployment-topology-and-server-client-boundaries.md',
      'docs/architecture/adr/ADR-0003-firebase-auth-session-verification-and-protected-routes.md',
      'docs/architecture/adr/ADR-0004-firestore-collection-strategy-and-data-access-abstraction.md',
      'docs/architecture/adr/ADR-0005-theme-preference-persistence-and-export-import.md',
      'docs/architecture/adr/ADR-0006-route-bundle-boundaries-and-lazy-loading-strategy.md',
    ];

    for (const adrPath of adrFiles) {
      const content = readRepoFile(adrPath);
      expect(content, `${adrPath} must be marked ACCEPTED`).toMatch(
        /\*\*Status:\*\*\s*ACCEPTED/,
      );
    }
  });
});
