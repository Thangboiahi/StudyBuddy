#!/usr/bin/env node
/**
 * Cross-platform memory-bounded production Next.js build wrapper.
 * Ensures NODE_ENV=production, NEXT_TELEMETRY_DISABLED=1, and a bounded
 * V8 heap limit (--max-old-space-size=1024) so builds succeed reliably
 * in memory-constrained containers (4 GB / 0 swap) as well as CI and Windows.
 */

import { spawnSync } from 'node:child_process';
import { createRequire } from 'node:module';

const require = createRequire(import.meta.url);
const nextBin = require.resolve('next/dist/bin/next');

const existingNodeOptions = process.env.NODE_OPTIONS?.trim() ?? '';
const nodeOptions = existingNodeOptions.includes('--max-old-space-size')
  ? existingNodeOptions
  : `${existingNodeOptions} --max-old-space-size=1024`.trim();

const result = spawnSync(process.execPath, [nextBin, 'build', '--no-lint'], {
  stdio: 'inherit',
  env: {
    ...process.env,
    NODE_ENV: 'production',
    NEXT_TELEMETRY_DISABLED: '1',
    NODE_OPTIONS: nodeOptions,
  },
});

if (result.error) {
  console.error(result.error);
  process.exit(1);
}

process.exit(result.status ?? 1);
