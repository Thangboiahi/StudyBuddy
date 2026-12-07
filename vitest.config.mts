import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { defineConfig } from 'vitest/config';

const rootDir = path.dirname(fileURLToPath(import.meta.url));

export default defineConfig({
  oxc: {
    jsx: {
      runtime: 'automatic',
    },
  },
  resolve: {
    alias: {
      '@': path.resolve(rootDir, 'src'),
      // In Vitest (Node test environment), neutralize Next.js's server-only marker throw
      // so server-only unit tests run cleanly while Next.js bundler still enforces it in builds.
      'server-only': path.resolve(rootDir, 'tests/helpers/server-only-mock.ts'),
    },
  },
  test: {
    environment: 'node',
    include: ['tests/**/*.test.ts'],
    exclude: ['tests/e2e/**', '**/node_modules/**', '**/dist/**'],
    clearMocks: true,
  },
});
