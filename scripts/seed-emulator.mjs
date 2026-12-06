#!/usr/bin/env node
/**
 * AI Study Buddy — Firebase Emulator Suite Seeder
 *
 * Seeds the 8 Study Buddy demo personas into Firebase Auth Emulator and
 * starter institutional/account/platform documents into Firestore Emulator.
 *
 * FAIL-CLOSED SAFETY GUARD:
 * - Refuses to run when NODE_ENV === 'production'.
 * - Refuses to run unless BOTH FIREBASE_AUTH_EMULATOR_HOST and
 *   FIRESTORE_EMULATOR_HOST are explicitly set to non-placeholder values.
 */

import fs from 'node:fs';
import path from 'node:path';
import { getApps, initializeApp } from 'firebase-admin/app';
import { getAuth } from 'firebase-admin/auth';
import { getFirestore } from 'firebase-admin/firestore';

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

function loadEnvFileIfMissing(filePath) {
  if (!fs.existsSync(filePath)) {
    return;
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
    if (process.env[key] === undefined) {
      process.env[key] = value;
    }
  }
}

const cwd = process.cwd();
loadEnvFileIfMissing(path.join(cwd, '.env.local'));
loadEnvFileIfMissing(path.join(cwd, '.env'));

if (process.env.NODE_ENV === 'production') {
  console.error(
    'REFUSED: scripts/seed-emulator.mjs cannot run when NODE_ENV === "production".',
  );
  process.exit(1);
}

const authEmulatorHost = process.env.FIREBASE_AUTH_EMULATOR_HOST?.trim() || '';
const firestoreEmulatorHost =
  process.env.FIRESTORE_EMULATOR_HOST?.trim() || '';

if (isPlaceholder(authEmulatorHost) || isPlaceholder(firestoreEmulatorHost)) {
  console.error(
    'REFUSED: Missing FIREBASE_AUTH_EMULATOR_HOST or FIRESTORE_EMULATOR_HOST.',
  );
  console.error(
    'Set FIREBASE_AUTH_EMULATOR_HOST=127.0.0.1:9099 and FIRESTORE_EMULATOR_HOST=127.0.0.1:8080, then start emulators with: npm run emulators:start',
  );
  process.exit(1);
}

const projectId =
  process.env.FIREBASE_PROJECT_ID?.trim() || 'demo-study-buddy-local';
const SEED_PASSWORD = process.env.DEMO_EMULATOR_SEED_PASSWORD || 'DemoPass123!';

const DEMO_USERS = [
  {
    uid: 'demo_maya_sen',
    email: 'maya.sen@demo.studybuddy.local',
    displayName: 'Maya Sen',
    roles: ['independent_learner'],
  },
  {
    uid: 'demo_arjun_verma',
    email: 'arjun.verma@demo.studybuddy.local',
    displayName: 'Arjun Verma',
    roles: ['student', 'independent_learner'],
  },
  {
    uid: 'demo_kavita_rao',
    email: 'kavita.rao@demo.studybuddy.local',
    displayName: 'Dr. Kavita Rao',
    roles: ['teacher'],
  },
  {
    uid: 'demo_rohan_mehta',
    email: 'rohan.mehta@demo.studybuddy.local',
    displayName: 'Rohan Mehta',
    roles: ['institution_admin'],
  },
  {
    uid: 'demo_sunita_verma',
    email: 'sunita.verma@demo.studybuddy.local',
    displayName: 'Sunita Verma',
    roles: ['guardian_observer'],
  },
  {
    uid: 'demo_devika_nair',
    email: 'devika.nair@demo.studybuddy.local',
    displayName: 'Devika Nair',
    roles: ['creator'],
  },
  {
    uid: 'demo_nikhil_joshi',
    email: 'nikhil.joshi@demo.studybuddy.local',
    displayName: 'Nikhil Joshi',
    roles: ['developer'],
  },
  {
    uid: 'demo_aarav_kapoor',
    email: 'aarav.kapoor@demo.studybuddy.local',
    displayName: 'Aarav Kapoor',
    roles: ['platform_operator'],
  },
];

async function upsertEmulatorAuthUser(auth, user) {
  try {
    await auth.getUser(user.uid);
    await auth.updateUser(user.uid, {
      email: user.email,
      displayName: user.displayName,
      emailVerified: true,
    });
  } catch {
    await auth.createUser({
      uid: user.uid,
      email: user.email,
      displayName: user.displayName,
      emailVerified: true,
      password: SEED_PASSWORD,
    });
  }
  await auth.setCustomUserClaims(user.uid, { demoRoles: user.roles });
}

async function main() {
  const appName = `studybuddy-emulator-seed-${projectId}`;
  const app =
    getApps().find((c) => c.name === appName) ??
    initializeApp({ projectId }, appName);

  const auth = getAuth(app);
  const db = getFirestore(app);
  const nowIso = new Date().toISOString();

  for (const user of DEMO_USERS) {
    await upsertEmulatorAuthUser(auth, user);
    await db
      .collection('users')
      .doc(user.uid)
      .set(
        {
          id: user.uid,
          userId: user.uid,
          ownerUserId: user.uid,
          workspaceScope: 'personal',
          ownerScope: 'personal',
          schemaVersion: 1,
          email: user.email,
          emailVerified: true,
          displayName: user.displayName,
          preferredLocale: 'en',
          timezone: 'UTC',
          roles: user.roles,
          seededForEmulator: true,
          updatedAt: nowIso,
        },
        { merge: true },
      );
  }

  await db
    .collection('institutions')
    .doc('inst_apex_academy')
    .set(
      {
        id: 'inst_apex_academy',
        slug: 'apex-academy',
        name: 'Apex Academy',
        status: 'active',
        residencyRegion: 'IN',
        updatedAt: nowIso,
      },
      { merge: true },
    );

  await db
    .collection('cohorts')
    .doc('cohort_class12_physics')
    .set(
      {
        id: 'cohort_class12_physics',
        institutionId: 'inst_apex_academy',
        name: 'Class 12 Science — Physics Honors',
        status: 'active',
        updatedAt: nowIso,
      },
      { merge: true },
    );

  await db
    .collection('platformFeatureFlags')
    .doc('adaptive_planner_v1')
    .set(
      {
        id: 'adaptive_planner_v1',
        key: 'adaptive_planner_v1',
        enabled: true,
        killSwitchActive: false,
        updatedAt: nowIso,
      },
      { merge: true },
    );

  console.log(
    `Seeded ${DEMO_USERS.length} Auth Emulator users and core Firestore Emulator documents for project "${projectId}".`,
  );
  process.exit(0);
}

main().catch((err) => {
  console.error('Failed to seed Firebase Emulators:', err?.message || err);
  process.exit(1);
});
