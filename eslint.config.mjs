import { defineConfig, globalIgnores } from 'eslint/config';
import next from 'eslint-config-next';

export default defineConfig([
  globalIgnores([
    '.next/**',
    '.next-dev/**',
    'node_modules/**',
    'out/**',
    'dist/**',
    'coverage/**',
    'playwright-report/**',
    'test-results/**',
    'blob-report/**',
    'next-env.d.ts',
  ]),
  {
    extends: [...next],
  },
  {
    // Enforce ADR-0002 & ADR-0006 boundaries: public routes, shared UI, and client lib
    // must never import server-only modules or protected workspace modules.
    files: [
      'src/app/(public)/**/*.{ts,tsx}',
      'src/components/**/*.{ts,tsx}',
      'src/lib/**/*.{ts,tsx}',
    ],
    rules: {
      'no-restricted-imports': [
        'error',
        {
          patterns: [
            {
              group: ['@/server/*', '../server/*', '../../server/*', '../../../server/*'],
              message:
                'ADR-0002 boundary violation: public routes, shared UI, and client lib modules must not import from src/server/*.',
            },
            {
              group: [
                '@/app/(app)/*',
                '@/app/(institution)/*',
                '@/app/(creator)/*',
                '@/app/(admin)/*',
              ],
              message:
                'ADR-0006 boundary violation: public/shared modules must not import protected workspace route modules.',
            },
          ],
        },
      ],
    },
  },
]);
