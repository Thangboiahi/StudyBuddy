# Firebase Setup, Local Emulators & Runtime Modes

AI Study Buddy supports three distinct, fail-closed runtime modes so developers can preview the entire platform locally, test against real Firebase Auth and Firestore security rules via the Firebase Emulator Suite, or deploy with live Firebase Production credentials.

---

## Runtime Mode Precedence

`getRuntimePersistenceMode()` in `src/server/config/env.ts` resolves the active mode dynamically at call time in strict precedence order:

1. **`demo`** — Active when `STUDY_BUDDY_DEMO_MODE="true"` (and in `NODE_ENV="production"` only when `ALLOW_DEMO_MODE_IN_PREVIEW="true"` AND live Firebase Admin credentials are not configured). Uses deterministic in-memory demo repositories and the 8-persona switcher.
2. **`firebase_emulator`** — Non-production only (`NODE_ENV !== "production"`). Active when `FIREBASE_AUTH_EMULATOR_HOST` or `FIRESTORE_EMULATOR_HOST` is set. Connects Firebase Admin SDK and client Auth SDK to the local Firebase Emulator Suite without requiring production private keys.
3. **`firebase_live`** — Active when `FIREBASE_PROJECT_ID`, `FIREBASE_CLIENT_EMAIL`, and `FIREBASE_PRIVATE_KEY` are all set to non-placeholder values.
4. **`unconfigured`** — Fail-closed fallback. Protected Auth and Firestore repositories reject requests with `AUTH_NOT_CONFIGURED` / `PERSISTENCE_NOT_CONFIGURED`.

> **Production Fail-Closed Guarantee:** When `NODE_ENV === "production"`, `getFirebaseEmulatorConfig()` ALWAYS returns `{ authEmulatorHost: null, firestoreEmulatorHost: null, enabled: false }` and `getFirebaseAuthEmulatorUrl()` ALWAYS returns `null`. Emulator hosts can never hijack a production deployment.

---

## Mode A — Interactive Demo Mode (Zero External Setup)

Best for UI exploration, multi-role workflows, and Playwright/browser QA.

1. Copy `.env.example` to `.env.local`.
2. Ensure these two variables are enabled:
   ```env
   STUDY_BUDDY_DEMO_MODE=true
   NEXT_PUBLIC_STUDY_BUDDY_DEMO_MODE=true
   ```
3. Run diagnostics and start the app:
   ```bash
   npm run env:doctor
   npm run dev
   ```

---

## Mode B — Local Firebase Emulator Suite (Auth + Firestore + Rules)

Best for testing real Firebase Authentication tokens, Firestore persistence, composite indexes (`firestore.indexes.json`), and security rules (`firestore.rules`) locally with zero cloud billing.

### Prerequisites
- Node.js 20+
- Java Runtime Environment (JRE 11+) required by Firebase Firestore Emulator
- Firebase CLI (`npm install -g firebase-tools` or `npx firebase-tools`)

### Step-by-step Setup

1. Optionally copy `.firebaserc.example` to `.firebaserc` (`.firebaserc` is gitignored):
   ```bash
   cp .firebaserc.example .firebaserc
   ```
2. Update `.env.local` for Emulator Mode (make sure `STUDY_BUDDY_DEMO_MODE=false`):
   ```env
   STUDY_BUDDY_DEMO_MODE=false
   NEXT_PUBLIC_STUDY_BUDDY_DEMO_MODE=false

   FIREBASE_PROJECT_ID=demo-study-buddy-local
   FIREBASE_AUTH_EMULATOR_HOST=127.0.0.1:9099
   FIRESTORE_EMULATOR_HOST=127.0.0.1:8080

   NEXT_PUBLIC_FIREBASE_PROJECT_ID=demo-study-buddy-local
   NEXT_PUBLIC_FIREBASE_AUTH_EMULATOR_URL=http://127.0.0.1:9099
   ```
3. Verify configuration:
   ```bash
   npm run env:doctor
   ```
4. Start the Firebase Emulator Suite (`Auth` on `9099`, `Firestore` on `8080`, `Emulator UI` on `4000`):
   ```bash
   npm run emulators:start
   ```
5. In a second terminal, seed the 8 persona users and starter Firestore records into the running emulators:
   ```bash
   npm run emulators:seed
   ```
6. Start the Next.js server:
   ```bash
   npm run dev
   ```
7. Inspect Auth users and Firestore documents at `http://127.0.0.1:4000`.

> **Safety Check:** `scripts/seed-emulator.mjs` refuses to run unless `FIREBASE_AUTH_EMULATOR_HOST` and `FIRESTORE_EMULATOR_HOST` are set and `NODE_ENV !== "production"`. It can never accidentally write to a live Firebase project.

---

## Mode C — Live Firebase Production / Staging

1. Create a Firebase project and enable **Firebase Authentication** (Email/Password + Google Sign-In) and **Cloud Firestore**.
2. Deploy security rules and indexes:
   ```bash
   firebase deploy --only firestore:rules,firestore:indexes
   ```
3. Generate a Firebase Admin service account private key in Firebase Console -> Project Settings -> Service Accounts. Never commit the JSON file (`*.service-account*.json` is gitignored).
4. Configure `.env.local` or your deployment platform's secret manager (Cloud Run / Secret Manager / Vercel):
   - Clear `STUDY_BUDDY_DEMO_MODE`, `ALLOW_DEMO_MODE_IN_PREVIEW`, and all emulator host/URL variables.
   - Set `FIREBASE_PROJECT_ID`, `FIREBASE_CLIENT_EMAIL`, and `FIREBASE_PRIVATE_KEY` (preserving `\n` line breaks).
   - Set all `NEXT_PUBLIC_FIREBASE_*` web config values from Firebase Project Settings.
   - Set optional integrations (`GEMINI_API_KEY`, `PAYMENT_GATEWAY_WEBHOOK_SECRET`, `GOOGLE_CALENDAR_CLIENT_ID`, `GOOGLE_CALENDAR_CLIENT_SECRET`, `ENABLE_GUARDIAN_SUPERVISION`).
5. Confirm with `npm run env:doctor` that `Active Runtime Mode: firebase_live` is reported before starting or deploying.
