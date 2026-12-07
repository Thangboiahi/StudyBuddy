# Study Buddy (by DD oodle) — Production Deployment & Launch Runbook

**Document ID:** ASB-RUNBOOK-PROD-01  
**Version:** 1.0.0  
**Last Updated:** 2026-12-07  
**Canonical Product Spec:** [`docs/product/MASTER_BLUEPRINT.md`](../product/MASTER_BLUEPRINT.md) (Section 27, Section 44)  
**Companion Setup Guide:** [`FIREBASE_SETUP_AND_EMULATORS.md`](FIREBASE_SETUP_AND_EMULATORS.md)  
**Sign-Off Authority:** [`docs/progress/PLATFORM_RELEASE_READINESS_SIGN_OFF.md`](../progress/PLATFORM_RELEASE_READINESS_SIGN_OFF.md)

---

## 1. Environment Topology (Master Blueprint Section 44)

Study Buddy enforces a strict three-tier environment topology via `src/server/config/env.ts`. Every server boundary resolves its active persistence mode dynamically (`getRuntimePersistenceMode()`), failing closed whenever credentials are incomplete or mismatched.

| Environment | Persistence Mode | `NODE_ENV` | Demo Mode (`STUDY_BUDDY_DEMO_MODE`) | Preview Override (`ALLOW_DEMO_MODE_IN_PREVIEW`) | Firebase Emulators | Security & Data Boundary |
|---|---|---|---|---|---|---|
| **Local Dev / Interactive Demo** | `demo` (Mode A) or `firebase_emulator` (Mode B) | `development` | `true` (Demo) or `false` (Emulator) | `false` | Optional (`127.0.0.1:9099` / `8080`) | Ephemeral in-memory seed store or local emulator project (`demo-study-buddy-local`). Never connects to staging or production data. |
| **Preview / Staging** | `firebase_live` (Staging GCP project) *or* isolated `demo` preview (no live keys) | `production` | `false` (Staging) or `true` (UI Preview only, zero live keys) | `false` (Staging) or `true` (UI Preview only) | **Hard-disabled** (`enabled: false`) | Separate Firebase project (`study-buddy-staging`) with staging-only secrets. Production credentials must never be injected into preview/staging. |
| **Production** | **`firebase_live` (Mode C only)** | `production` | **`false` (mandatory)** | **`false` (mandatory)** | **Hard-disabled** (`enabled: false`) | Dedicated production GCP/Firebase project (`study-buddy-prod`), GCP Secret Manager bindings, default-deny `firestore.rules`, `X-Frame-Options: DENY`, `/api/demo/*` returns `404 no-store`. |

> **Fail-Closed Production Invariant:** When `NODE_ENV=production` and live Firebase Admin credentials (`FIREBASE_PROJECT_ID`, `FIREBASE_CLIENT_EMAIL`, `FIREBASE_PRIVATE_KEY`) are active, `isDemoModeEnabled()` and `getFirebaseEmulatorConfig().enabled` both evaluate to `false` unconditionally—even if a misconfigured flag is present.

---

## 2. Pre-Launch Firebase & Secret Provisioning (`G-01`–`G-06`)

Complete each gate below in **Staging** first, then repeat in **Production** with strictly separate projects and keys.

### 2.1 GCP / Firebase Project & Auth (`G-01`, `G-02`)
1. Create two isolated Google Cloud / Firebase projects: `study-buddy-staging` and `study-buddy-prod`.
2. Enable **Firebase Authentication** and configure:
   - **Sign-in providers:** Email/Password (required baseline) and optional Google OAuth provider.
   - **Authorised domains:** Register your production hostname (e.g., `app.studybuddy.example`) and remove unused localhost/preview domains from production.
3. Enable **Cloud Firestore** in Native mode in your target data-residency region (e.g., `asia-south1` or `us-central1`, aligned with Phase 19 `dataResidencyPolicies`).
4. Create a dedicated least-privilege service account for the Next.js server runtime (`firebase-adminsdk@...`) and store its private key in **Google Cloud Secret Manager** (or Vercel Encrypted Production Environment Variables). **Never commit service-account JSON or `.env.local` files to Git.**

### 2.2 Deploy Firestore Rules & Composite Indexes (`G-03`)
Authenticate the Firebase CLI against the target project and deploy the repository's default-deny rules and composite indexes before routing live user traffic:

```bash
# Authenticate and target the staging or production project
firebase login
firebase use <YOUR_FIREBASE_PROJECT_ID>

# Deploy default-deny Firestore security rules and composite indexes
firebase deploy --only firestore:rules,firestore:indexes
```

Verify in the Firebase Console that `firestore.rules` enforces default-deny for direct client reads/writes (all mutations route through authenticated, CSRF-protected Next.js API routes using Firebase Admin) and all composite indexes in `firestore.indexes.json` show status `Enabled`.

### 2.3 Required & Optional Environment Variables (`G-04`, `G-05`, `G-06`)

Use [`.env.example`](../../.env.example) as the canonical key checklist. Prefix **only** public Firebase client identifiers with `NEXT_PUBLIC_`. Keep all credentials server-only.

| Category | Variable | Required in Prod? | Notes |
|---|---|---|---|
| **Runtime & URLs** | `NODE_ENV=production` | Yes | Enforces production fail-closed guards. |
| | `NEXT_PUBLIC_APP_ENV=production` | Yes | Reported in non-sensitive `/api/health` payload. |
| | `APP_URL`, `NEXT_PUBLIC_APP_URL` | Yes | Canonical HTTPS origin (e.g., `https://studybuddy.example`) for CSRF origin validation. |
| **Demo & Legal Gates** | `STUDY_BUDDY_DEMO_MODE=false` | Yes | Must be `false`; `/api/demo/*` returns `404`. |
| | `NEXT_PUBLIC_STUDY_BUDDY_DEMO_MODE=false` | Yes | Ensures `/auth/sign-in` renders pure Firebase Auth UI. |
| | `ALLOW_DEMO_MODE_IN_PREVIEW=false` | Yes | Must be `false` in production. |
| | `ENABLE_GUARDIAN_SUPERVISION=false` | Yes | **Mandatory `ADR-0008` pre-release legal gate.** Keep `false` until legal/guardian consent counsel signs off. |
| **Firebase Client (Public)** | `NEXT_PUBLIC_FIREBASE_API_KEY`, `NEXT_PUBLIC_FIREBASE_AUTH_DOMAIN`, `NEXT_PUBLIC_FIREBASE_PROJECT_ID`, `NEXT_PUBLIC_FIREBASE_STORAGE_BUCKET`, `NEXT_PUBLIC_FIREBASE_MESSAGING_SENDER_ID`, `NEXT_PUBLIC_FIREBASE_APP_ID`, `NEXT_PUBLIC_FCM_VAPID_KEY` | Yes (`VAPID` optional) | Standard Firebase Web App configuration from Firebase Console. |
| **Firebase Admin (Secret)** | `FIREBASE_PROJECT_ID`, `FIREBASE_CLIENT_EMAIL`, `FIREBASE_PRIVATE_KEY` | Yes | Server-only secrets. Store `FIREBASE_PRIVATE_KEY` in Secret Manager with escaped `\n` or verbatim PEM newlines. |
| **Platform SRE Allowlist** | `PLATFORM_OPERATOR_USER_IDS` | Yes | Comma-separated Firebase UIDs of authorised platform operators for `/app/platform-ops` SLO, kill-switch, incident, DR, and release-readiness controls (`ADR-0013`). |
| **Optional Integrated AI** | `GEMINI_API_KEY`, `STUDY_BUDDY_GEMINI_MODEL` | Optional | Enables metered Phase 24 Integrated Tutor (`gemini-2.5-flash` default). If omitted, Integrated Tutor fails closed with `503 AI_PROVIDER_NOT_CONFIGURED` while zero-credit Prompt Studio & External-AI Copilot remain 100% functional. |
| **Optional Commerce / Sync** | `PAYMENT_GATEWAY_WEBHOOK_SECRET`, `GOOGLE_CALENDAR_CLIENT_ID`, `GOOGLE_CALENDAR_CLIENT_SECRET`, `GOOGLE_CALENDAR_REDIRECT_URI` | Optional | Server-only secrets for Phase 16 webhook signature verification and Phase 13 Google Calendar adapter sync. |

---

## 3. Turnkey Deployment Commands

### Option A — Google Cloud Run (Recommended — Blueprint Section 27 / `ADR-0002`)

The root [`Dockerfile`](../../Dockerfile) builds the standalone Next.js 15 server on `node:22-alpine`, runs as non-root `nextjs` (`uid 1001`), listens on `PORT=8080`, hard-defaults `STUDY_BUDDY_DEMO_MODE="false"` and `ALLOW_DEMO_MODE_IN_PREVIEW="false"`, and ships a built-in container `HEALTHCHECK` targeting `/api/health`.

#### 1. Store secrets in Google Cloud Secret Manager
```bash
export GCP_PROJECT_ID="study-buddy-prod"
export GCP_REGION="asia-south1"
export SERVICE_NAME="study-buddy"

# Create secrets once (supply real values via stdin/file outside shell history)
gcloud secrets create firebase-private-key --project="${GCP_PROJECT_ID}" --replication-policy="automatic"
gcloud secrets create gemini-api-key --project="${GCP_PROJECT_ID}" --replication-policy="automatic"
gcloud secrets create payment-webhook-secret --project="${GCP_PROJECT_ID}" --replication-policy="automatic"
```

Grant the Cloud Run runtime service account `roles/secretmanager.secretAccessor` on those secrets only.

#### 2. Build & push container image to Artifact Registry
```bash
export IMAGE_URI="${GCP_REGION}-docker.pkg.dev/${GCP_PROJECT_ID}/study-buddy/${SERVICE_NAME}:v1.0.0"

gcloud builds submit \
  --project="${GCP_PROJECT_ID}" \
  --tag="${IMAGE_URI}" \
  .
```

#### 3. Deploy to Cloud Run with `/api/health` startup & liveness probes
```bash
gcloud run deploy "${SERVICE_NAME}" \
  --project="${GCP_PROJECT_ID}" \
  --region="${GCP_REGION}" \
  --image="${IMAGE_URI}" \
  --platform="managed" \
  --allow-unauthenticated \
  --port=8080 \
  --cpu=2 \
  --memory=1Gi \
  --min-instances=1 \
  --max-instances=20 \
  --set-env-vars="NODE_ENV=production,NEXT_PUBLIC_APP_ENV=production,APP_URL=https://app.studybuddy.example,NEXT_PUBLIC_APP_URL=https://app.studybuddy.example,STUDY_BUDDY_DEMO_MODE=false,NEXT_PUBLIC_STUDY_BUDDY_DEMO_MODE=false,ALLOW_DEMO_MODE_IN_PREVIEW=false,ENABLE_GUARDIAN_SUPERVISION=false,FIREBASE_PROJECT_ID=${GCP_PROJECT_ID},FIREBASE_CLIENT_EMAIL=firebase-adminsdk@${GCP_PROJECT_ID}.iam.gserviceaccount.com,PLATFORM_OPERATOR_USER_IDS=<UID_1>,<UID_2>,STUDY_BUDDY_GEMINI_MODEL=gemini-2.5-flash" \
  --set-secrets="FIREBASE_PRIVATE_KEY=firebase-private-key:latest,GEMINI_API_KEY=gemini-api-key:latest,PAYMENT_GATEWAY_WEBHOOK_SECRET=payment-webhook-secret:latest"
```

#### 4. Configure Cloud Run HTTP health probes (declarative YAML or Console)
Verify that the Cloud Run service revision defines both probes against `/api/health` on port `8080`:
- **Startup probe:** `HTTP GET /api/health`, port `8080`, initial delay `5s`, period `10s`, timeout `5s`, failure threshold `3`.
- **Liveness probe:** `HTTP GET /api/health`, port `8080`, period `30s`, timeout `5s`, failure threshold `3`.

> **Build-Time `NEXT_PUBLIC_*` Note:** Because Next.js inlines `NEXT_PUBLIC_*` variables into the client bundle at build time, pass your target environment's non-secret `NEXT_PUBLIC_FIREBASE_*` and `NEXT_PUBLIC_APP_*` values during image build (via Cloud Build substitutions or `.env.production` generated securely in CI) — never bake server secrets (`FIREBASE_PRIVATE_KEY`, `GEMINI_API_KEY`, etc.) into Docker layers.

---

### Option B — Vercel Deployment

The root [`vercel.json`](../../vercel.json) declares `{ "framework": "nextjs" }` with zero embedded secrets.

1. Import the GitHub repository into Vercel and verify **Node.js Version = 22.x** in Project Settings.
2. Configure **Environment Variables** with a strict **Production** vs **Preview** split:
   - **Production scope:**
     - Set `NEXT_PUBLIC_APP_ENV=production`, `APP_URL` and `NEXT_PUBLIC_APP_URL` to your production domain.
     - Set `STUDY_BUDDY_DEMO_MODE=false`, `NEXT_PUBLIC_STUDY_BUDDY_DEMO_MODE=false`, `ALLOW_DEMO_MODE_IN_PREVIEW=false`, `ENABLE_GUARDIAN_SUPERVISION=false`.
     - Add Production `NEXT_PUBLIC_FIREBASE_*`, `FIREBASE_PROJECT_ID`, `FIREBASE_CLIENT_EMAIL`, `FIREBASE_PRIVATE_KEY`, `PLATFORM_OPERATOR_USER_IDS`, and optional server-only adapter secrets.
   - **Preview scope:**
     - Point exclusively to `study-buddy-staging` credentials (or enable isolated Preview Demo Mode with `STUDY_BUDDY_DEMO_MODE=true`, `NEXT_PUBLIC_STUDY_BUDDY_DEMO_MODE=true`, `ALLOW_DEMO_MODE_IN_PREVIEW=true` and **zero** live Firebase Admin credentials).
     - Never scope production secrets to Preview branches.
3. Deploy via Git push to `main` (guarded by `.github/workflows/ci.yml` `verify` + `e2e` checks) or `vercel --prod`.
4. Add the Vercel custom production domain to Firebase Auth → Settings → **Authorized domains**.

---

## 4. Launch Day Verification & Flipping `NO_GO` -> `CONDITIONAL_GO` / `GO`

Execute these checks in sequence against the deployed production URL (`PROD_URL`, e.g. `https://app.studybuddy.example`) before opening public traffic:

### Step 1 — Environment Doctor Check
Run the local/CI contract verifier with your target environment variables (without printing secrets):
```bash
npm run env:doctor
```
Confirm `runtimeMode: firebase_live`, `demoModeEnabled: false`, `emulatorEnabled: false`, and `guardianSupervisionEnabled: false` (unless legal sign-off is explicitly documented).

### Step 2 — Health Probe & Security Headers Check
```bash
curl -i -sS "${PROD_URL}/api/health"
```
Confirm:
- HTTP status is `200 OK`
- Header `Cache-Control: no-store`
- Headers include `X-Content-Type-Options: nosniff`, `X-Frame-Options: DENY`, `Referrer-Policy: strict-origin-when-cross-origin`, and `Permissions-Policy: camera=(), microphone=(), geolocation=()`
- JSON body contains `"status":"ok"`, `"service":"study-buddy"`, `"environment":"production"`, `"runtimeMode":"firebase_live"`, and zero secrets or credential names.

### Step 3 — Fail-Closed Demo Suppression Check
```bash
curl -i -sS "${PROD_URL}/api/demo/status"
curl -i -sS -X POST "${PROD_URL}/api/demo/persona" \
  -H "Content-Type: application/json" \
  -d '{"personaId":"demo_maya"}'
```
Confirm **both** endpoints return HTTP `404` with `Cache-Control: no-store`.

### Step 4 — Pure Production Sign-In UI Check
Open `${PROD_URL}/auth/sign-in` in a clean incognito browser window and verify:
- Standard Firebase Email/Password sign-in UI renders cleanly.
- Zero Demo Persona Switcher cards, zero Demo Mode badges, and zero top demo chrome exist anywhere in the DOM.
- Unauthenticated direct navigation to `${PROD_URL}/app` redirects cleanly to `/auth/sign-in?next=%2Fapp`.

### Step 5 — Staging Firestore DR Drill (`ADR-0013`)
1. Run an automated Cloud Firestore export/import restore drill in `study-buddy-staging` (`gcloud firestore export` -> isolated restore verification) and measure actual RTO and RPO against targets.
2. Sign in as an operator whose Firebase UID is listed in `PLATFORM_OPERATOR_USER_IDS`, open `/app/platform-ops`, and record the completed DR drill record (`drDrillRecords`) with measured RTO/RPO and zero unresolved `sev1`/`sev2` incidents.

### Step 6 — Operator Release Readiness Evaluation (`NO_GO` -> `CONDITIONAL_GO` / `GO`)
1. In `/app/platform-ops`, run a new **Release Readiness Evaluation** (`releaseReadinessEvaluations`) verifying all fail-closed checks:
   - Default-deny `firestore.rules` + indexes deployed
   - Production `firebase_live` persistence active and `/api/health` green
   - Demo endpoints returning `404`
   - Zero open `sev1`/`sev2` incidents and passing DR drill recorded
   - `ENABLE_GUARDIAN_SUPERVISION` matches legal sign-off status (`ADR-0008`)
2. Confirm the evaluation transitions from **`NO_GO`** to **`CONDITIONAL_GO`** (if optional adapters such as Guardian Supervision, Live Payments, or Integrated Gemini AI remain intentionally deferred) or **`GO`** (when all optional gates are also satisfied).
3. Record the deployment SHA, timestamp, operator UID, and verdict in [`docs/progress/PLATFORM_RELEASE_READINESS_SIGN_OFF.md`](../progress/PLATFORM_RELEASE_READINESS_SIGN_OFF.md).
