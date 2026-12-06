#!/usr/bin/env node
/**
 * AI Study Buddy — Environment & Runtime Mode Doctor
 *
 * Inspects `.env.local`, `.env`, and process.env to diagnose the active runtime
 * persistence mode without ever printing secret values or private keys.
 * Always exits 0 as an informational diagnostic tool.
 */

import fs from 'node:fs';
import path from 'node:path';

const PLACEHOLDER_PREFIXES = ['placeholder', 'your-', 'changeme', 'example'];

function isPlaceholder(value) {
  if (!value || typeof value !== 'string') {
    return true;
  }
  const normalized = value.trim().toLowerCase();
  if (!normalized) {
    return true;
  }
  return PLACEHOLDER_PREFIXES.some((prefix) => normalized.startsWith(prefix));
}

function loadEnvFile(filePath, target) {
  if (!fs.existsSync(filePath)) {
    return false;
  }
  const content = fs.readFileSync(filePath, 'utf8');
  for (const rawLine of content.split(/\r?\n/)) {
    const line = rawLine.trim();
    if (!line || line.startsWith('#')) {
      continue;
    }
    const eqIndex = line.indexOf('=');
    if (eqIndex <= 0) {
      continue;
    }
    const key = line.slice(0, eqIndex).trim();
    let value = line.slice(eqIndex + 1).trim();
    if (
      (value.startsWith('"') && value.endsWith('"')) ||
      (value.startsWith("'") && value.endsWith("'"))
    ) {
      value = value.slice(1, -1);
    }
    if (target[key] === undefined) {
      target[key] = value;
    }
  }
  return true;
}

const cwd = process.cwd();
const envSnapshot = { ...process.env };
const hasEnvLocal = loadEnvFile(path.join(cwd, '.env.local'), envSnapshot);
const hasEnv = loadEnvFile(path.join(cwd, '.env'), envSnapshot);

const nodeEnv = envSnapshot.NODE_ENV || 'development';
const isProd = nodeEnv === 'production';

const hasLiveAdmin =
  !isPlaceholder(envSnapshot.FIREBASE_PROJECT_ID) &&
  !isPlaceholder(envSnapshot.FIREBASE_CLIENT_EMAIL) &&
  !isPlaceholder(envSnapshot.FIREBASE_PRIVATE_KEY);

const hasLiveClient =
  !isPlaceholder(envSnapshot.NEXT_PUBLIC_FIREBASE_API_KEY) &&
  !isPlaceholder(envSnapshot.NEXT_PUBLIC_FIREBASE_AUTH_DOMAIN) &&
  !isPlaceholder(envSnapshot.NEXT_PUBLIC_FIREBASE_PROJECT_ID);

const hasEmulatorHosts =
  !isProd &&
  (!isPlaceholder(envSnapshot.FIREBASE_AUTH_EMULATOR_HOST) ||
    !isPlaceholder(envSnapshot.FIRESTORE_EMULATOR_HOST));

const demoAllowed =
  envSnapshot.STUDY_BUDDY_DEMO_MODE === 'true' &&
  (!isProd ||
    (envSnapshot.ALLOW_DEMO_MODE_IN_PREVIEW === 'true' && !hasLiveAdmin));

let activeMode = 'unconfigured';
if (demoAllowed) {
  activeMode = 'demo';
} else if (hasEmulatorHosts) {
  activeMode = 'firebase_emulator';
} else if (hasLiveAdmin) {
  activeMode = 'firebase_live';
}

function statusOf(key, allowNonSecretValue = false) {
  const value = envSnapshot[key];
  if (!value || value.trim().length === 0) {
    return 'MISSING';
  }
  if (isPlaceholder(value)) {
    return 'PLACEHOLDER';
  }
  return allowNonSecretValue ? `SET (${value.trim()})` : 'SET (redacted)';
}

console.log('AI Study Buddy — Environment Doctor');
console.log('===================================');
console.log(`NODE_ENV:                 ${nodeEnv}`);
console.log(`.env.local present:       ${hasEnvLocal ? 'yes' : 'no'}`);
console.log(`.env present:             ${hasEnv ? 'yes' : 'no'}`);
console.log(`Active Runtime Mode:      ${activeMode}`);
console.log('');
console.log('Mode A — Interactive Demo Mode:');
console.log(`  STUDY_BUDDY_DEMO_MODE:             ${statusOf('STUDY_BUDDY_DEMO_MODE', true)}`);
console.log(`  NEXT_PUBLIC_STUDY_BUDDY_DEMO_MODE: ${statusOf('NEXT_PUBLIC_STUDY_BUDDY_DEMO_MODE', true)}`);
console.log(`  ALLOW_DEMO_MODE_IN_PREVIEW:        ${statusOf('ALLOW_DEMO_MODE_IN_PREVIEW', true)}`);
console.log('');
console.log('Mode B — Local Firebase Emulator Suite:');
console.log(`  FIREBASE_AUTH_EMULATOR_HOST:           ${isProd ? 'DISABLED IN PRODUCTION' : statusOf('FIREBASE_AUTH_EMULATOR_HOST', true)}`);
console.log(`  FIRESTORE_EMULATOR_HOST:               ${isProd ? 'DISABLED IN PRODUCTION' : statusOf('FIRESTORE_EMULATOR_HOST', true)}`);
console.log(`  NEXT_PUBLIC_FIREBASE_AUTH_EMULATOR_URL:${isProd ? 'DISABLED IN PRODUCTION' : statusOf('NEXT_PUBLIC_FIREBASE_AUTH_EMULATOR_URL', true)}`);
console.log('');
console.log('Mode C — Live Firebase Admin & Client:');
console.log(`  FIREBASE_PROJECT_ID:               ${statusOf('FIREBASE_PROJECT_ID', true)}`);
console.log(`  FIREBASE_CLIENT_EMAIL:             ${statusOf('FIREBASE_CLIENT_EMAIL')}`);
console.log(`  FIREBASE_PRIVATE_KEY:              ${statusOf('FIREBASE_PRIVATE_KEY')}`);
console.log(`  NEXT_PUBLIC_FIREBASE_API_KEY:      ${statusOf('NEXT_PUBLIC_FIREBASE_API_KEY')}`);
console.log(`  NEXT_PUBLIC_FIREBASE_AUTH_DOMAIN:  ${statusOf('NEXT_PUBLIC_FIREBASE_AUTH_DOMAIN', true)}`);
console.log(`  NEXT_PUBLIC_FIREBASE_PROJECT_ID:   ${statusOf('NEXT_PUBLIC_FIREBASE_PROJECT_ID', true)}`);
console.log('');
console.log('Optional Integrations:');
console.log(`  GEMINI_API_KEY:                    ${statusOf('GEMINI_API_KEY')}`);
console.log(`  PAYMENT_GATEWAY_WEBHOOK_SECRET:    ${statusOf('PAYMENT_GATEWAY_WEBHOOK_SECRET')}`);
console.log(`  GOOGLE_CALENDAR_CLIENT_ID:         ${statusOf('GOOGLE_CALENDAR_CLIENT_ID')}`);
console.log(`  ENABLE_GUARDIAN_SUPERVISION:       ${statusOf('ENABLE_GUARDIAN_SUPERVISION', true)}`);
console.log('');

if (activeMode === 'unconfigured') {
  console.log('Next step: copy .env.example to .env.local and enable either Demo Mode or Firebase Emulators.');
} else if (activeMode === 'firebase_live' && !hasLiveClient) {
  console.log('Notice: Live Firebase Admin is set, but NEXT_PUBLIC_FIREBASE_* client config is incomplete.');
} else {
  console.log(`Ready in '${activeMode}' mode.`);
}

process.exit(0);
