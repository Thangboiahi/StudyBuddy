# Study Buddy TypeScript SDK (`sdk/typescript`)

Official dependency-free TypeScript SDK for the **Study Buddy Public REST API v1** (`/api/v1/*`).

- **OpenAPI 3.1.0 Contract:** [`../../docs/api/openapi-v1.json`](../../docs/api/openapi-v1.json)
- **Architecture ADR:** [`../../docs/architecture/adr/ADR-0011-developer-api-auth-oauth-scopes-and-usage-metering.md`](../../docs/architecture/adr/ADR-0011-developer-api-auth-oauth-scopes-and-usage-metering.md)
- **Developer Portal UI:** `/app/developers`

---

## Features

1. **Zero external dependencies** — uses standard `fetch` and Node `node:crypto`.
2. **OAuth 2.0 Flows** — supports `exchangeClientCredentials` and `exchangeAuthorizationCode` with PKCE (`S256`).
3. **Restricted Non-Admin Scopes** — typed `StudyBuddyDeveloperScope` union (`syllabuses:read`, `study-plans:read`, `study-plans:create`, `study-plans:update`, `tests:read`, `tests:create`, `tests:publish`, `attempts:read`, `attempts:create`, `results:read`, `analytics:read`, `assignments:read`, `webhooks:manage`).
4. **Idempotency & Rate-Limit Metadata** — automatic `Idempotency-Key` header forwarding and structured `StudyBuddySdkError` carrying `rateLimitRemaining`, `rateLimitResetAt`, and `retryAfterSeconds`.
5. **Constant-Time Webhook Signature Verification** — `verifyStudyBuddyWebhookSignature` validates `X-StudyBuddy-Signature: t=<unixSeconds>,v1=<hmacSha256Hex>` with a 300-second replay window.

---

## Quick Start

```ts
import {
  StudyBuddyClient,
  verifyStudyBuddyWebhookSignature,
} from './study-buddy-sdk';

const client = new StudyBuddyClient({
  baseUrl: 'https://studybuddy.example.com',
});

// 1. Exchange Client Credentials for a short-lived Bearer token (<= 3600s)
await client.exchangeClientCredentials({
  clientId: 'devcred_example123',
  clientSecret: process.env.STUDYBUDDY_CLIENT_SECRET!,
  scopes: ['syllabuses:read', 'tests:read', 'results:read'],
});

// 2. Call versioned /api/v1/* endpoints
const syllabuses = await client.listSyllabuses();
const result = await client.getResult('att_12345');

// 3. Verify incoming webhook deliveries
const verified = verifyStudyBuddyWebhookSignature({
  signingSecret: process.env.STUDYBUDDY_WEBHOOK_SECRET!,
  payloadJson: rawRequestBody,
  signatureHeader: requestHeaders['x-studybuddy-signature'],
  toleranceSeconds: 300,
});

if (!verified.valid) {
  throw new Error(`Invalid webhook signature: ${verified.reason}`);
}
```
