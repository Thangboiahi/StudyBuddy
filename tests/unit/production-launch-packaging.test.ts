import fs from 'node:fs';
import path from 'node:path';
import { afterEach, describe, expect, it } from 'vitest';
import nextConfig from '../../next.config';
import { GET as getHealth } from '@/app/api/health/route';
import {
  getFirebaseEmulatorConfig,
  isDemoModeEnabled,
} from '@/server/config/env';

const ROOT_DIR = process.cwd();

function readRootFile(relativePath: string): string {
  return fs.readFileSync(path.join(ROOT_DIR, relativePath), 'utf8');
}

const SECRET_PATTERNS = [
  /AIza[0-9A-Za-z_-]{35}/,
  /-----BEGIN (?:RSA |EC )?PRIVATE KEY-----/,
  /ghp_[A-Za-z0-9]{20,}/,
  /sk_live_[A-Za-z0-9]{16,}/,
];

describe('Phase 25 Production Launch Packaging & Fail-Closed Guards', () => {
  const originalEnv = {
    NODE_ENV: process.env.NODE_ENV,
    STUDY_BUDDY_DEMO_MODE: process.env.STUDY_BUDDY_DEMO_MODE,
    ALLOW_DEMO_MODE_IN_PREVIEW: process.env.ALLOW_DEMO_MODE_IN_PREVIEW,
    FIREBASE_AUTH_EMULATOR_HOST: process.env.FIREBASE_AUTH_EMULATOR_HOST,
    FIRESTORE_EMULATOR_HOST: process.env.FIRESTORE_EMULATOR_HOST,
    FIREBASE_PROJECT_ID: process.env.FIREBASE_PROJECT_ID,
    FIREBASE_CLIENT_EMAIL: process.env.FIREBASE_CLIENT_EMAIL,
    FIREBASE_PRIVATE_KEY: process.env.FIREBASE_PRIVATE_KEY,
    NEXT_PUBLIC_APP_ENV: process.env.NEXT_PUBLIC_APP_ENV,
  };

  afterEach(() => {
    for (const [key, value] of Object.entries(originalEnv)) {
      if (value === undefined) {
        delete process.env[key];
      } else {
        process.env[key] = value;
      }
    }
  });

  it('ships a hardened multi-stage production Dockerfile with non-root user, fail-closed demo defaults, and healthcheck', () => {
    const dockerfile = readRootFile('Dockerfile');

    expect(dockerfile).toContain('FROM node:22-alpine');
    expect(dockerfile).toContain('.next/standalone');
    expect(dockerfile).toContain('USER nextjs');
    expect(dockerfile).toContain('EXPOSE 8080');
    expect(dockerfile).toContain('STUDY_BUDDY_DEMO_MODE="false"');
    expect(dockerfile).toContain('ALLOW_DEMO_MODE_IN_PREVIEW="false"');
    expect(dockerfile).toContain('/api/health');
    expect(dockerfile).toContain('CMD ["node", "server.js"]');

    for (const pattern of SECRET_PATTERNS) {
      expect(dockerfile).not.toMatch(pattern);
    }
  });

  it('excludes secrets, git history, dependencies, build output, and test reports in .dockerignore', () => {
    const dockerignore = readRootFile('.dockerignore');

    expect(dockerignore).toMatch(/^\.env\*$/m);
    expect(dockerignore).toMatch(/^\.git$/m);
    expect(dockerignore).toMatch(/^node_modules$/m);
    expect(dockerignore).toMatch(/^\.next$/m);
    expect(dockerignore).toMatch(/^playwright-report$/m);
    expect(dockerignore).toMatch(/^test-results$/m);
  });

  it('provides a valid schema-backed vercel.json with zero embedded secrets', () => {
    const raw = readRootFile('vercel.json');
    const parsed = JSON.parse(raw) as { $schema?: string; framework?: string };

    expect(parsed.framework).toBe('nextjs');
    expect(parsed.$schema).toBe('https://openapi.vercel.sh/vercel.json');
    for (const pattern of SECRET_PATTERNS) {
      expect(raw).not.toMatch(pattern);
    }
  });

  it('defines hardened CI verify and e2e jobs in .github/workflows/ci.yml', () => {
    const ciYaml = readRootFile('.github/workflows/ci.yml');

    expect(ciYaml).toContain('actions/checkout@v4');
    expect(ciYaml).toContain('actions/setup-node@v4');
    expect(ciYaml).toContain('verify:');
    expect(ciYaml).toContain('npm run lint');
    expect(ciYaml).toContain('npm run typecheck');
    expect(ciYaml).toContain('npm test');
    expect(ciYaml).toContain('npm run build');
    expect(ciYaml).toContain('e2e:');
    expect(ciYaml).toContain('needs: verify');
    expect(ciYaml).toContain('npx playwright install --with-deps chromium');
    expect(ciYaml).toContain('npm run test:e2e');
    expect(ciYaml).toContain('actions/upload-artifact@v4');
    expect(ciYaml).toContain('playwright-report/');
  });

  it('preserves standalone output, firebase-admin externalization, allowedDevOrigins, and production security headers in next.config.ts', async () => {
    expect(nextConfig.output).toBe('standalone');
    expect(nextConfig.poweredByHeader).toBe(false);
    expect(nextConfig.serverExternalPackages).toContain('firebase-admin');
    expect(nextConfig.allowedDevOrigins).toEqual(
      expect.arrayContaining(['127.0.0.1', 'localhost']),
    );
    expect(typeof nextConfig.headers).toBe('function');

    // Production mode (demo/preview flags disabled) must emit strict X-Frame-Options: DENY
    process.env.STUDY_BUDDY_DEMO_MODE = 'false';
    process.env.ALLOW_DEMO_MODE_IN_PREVIEW = 'false';
    const prodHeaderRules = await nextConfig.headers!();
    const rootRule = prodHeaderRules.find((rule) => rule.source === '/(.*)');
    expect(rootRule).toBeDefined();
    const prodHeaderMap = new Map(
      (rootRule?.headers ?? []).map((header) => [header.key, header.value]),
    );

    expect(prodHeaderMap.get('X-Content-Type-Options')).toBe('nosniff');
    expect(prodHeaderMap.get('X-Frame-Options')).toBe('DENY');
    expect(prodHeaderMap.get('Referrer-Policy')).toBe(
      'strict-origin-when-cross-origin',
    );
    expect(prodHeaderMap.get('Permissions-Policy')).toBe(
      'camera=(), microphone=(), geolocation=()',
    );

    // Demo/Preview framing mode keeps non-frame headers while omitting X-Frame-Options for preview iframes
    process.env.STUDY_BUDDY_DEMO_MODE = 'true';
    const previewHeaderRules = await nextConfig.headers!();
    const previewRule = previewHeaderRules.find(
      (rule) => rule.source === '/(.*)',
    );
    const previewHeaderMap = new Map(
      (previewRule?.headers ?? []).map((header) => [header.key, header.value]),
    );
    expect(previewHeaderMap.get('X-Content-Type-Options')).toBe('nosniff');
    expect(previewHeaderMap.has('X-Frame-Options')).toBe(false);
  });

  it('fails closed in production for demo mode and Firebase emulators, and exposes non-sensitive runtimeMode on /api/health', async () => {
    (process.env as Record<string, string | undefined>).NODE_ENV = 'production';
    process.env.NEXT_PUBLIC_APP_ENV = 'production';
    process.env.STUDY_BUDDY_DEMO_MODE = 'true';
    delete process.env.ALLOW_DEMO_MODE_IN_PREVIEW;
    process.env.FIREBASE_AUTH_EMULATOR_HOST = '127.0.0.1:9099';
    process.env.FIRESTORE_EMULATOR_HOST = '127.0.0.1:8080';
    delete process.env.FIREBASE_PROJECT_ID;
    delete process.env.FIREBASE_CLIENT_EMAIL;
    delete process.env.FIREBASE_PRIVATE_KEY;

    expect(isDemoModeEnabled()).toBe(false);
    expect(getFirebaseEmulatorConfig().enabled).toBe(false);

    const response = await getHealth();
    const body = (await response.json()) as {
      status: string;
      service: string;
      environment: string;
      runtimeMode: string;
      timestamp: string;
    };

    expect(response.status).toBe(200);
    expect(response.headers.get('cache-control')).toBe('no-store');
    expect(body.status).toBe('ok');
    expect(body.service).toBe('study-buddy');
    expect(body.environment).toBe('production');
    expect(body.runtimeMode).toBe('unconfigured');
  });
});
