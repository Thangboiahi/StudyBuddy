# Study Buddy Python SDK (`sdk/python`)

Official dependency-free Python 3.10+ SDK for the **Study Buddy Public REST API v1** (`/api/v1/*`).

- **OpenAPI 3.1.0 Contract:** [`../../docs/api/openapi-v1.json`](../../docs/api/openapi-v1.json)
- **Architecture ADR:** [`../../docs/architecture/adr/ADR-0011-developer-api-auth-oauth-scopes-and-usage-metering.md`](../../docs/architecture/adr/ADR-0011-developer-api-auth-oauth-scopes-and-usage-metering.md)
- **Developer Portal UI:** `/app/developers`

---

## Features

1. **Standard-Library Only** — uses `urllib.request`, `hmac`, `hashlib`, `json`, and `time` with zero third-party pip requirements.
2. **OAuth 2.0 Support** — `exchange_client_credentials` and `exchange_authorization_code` (PKCE `S256`).
3. **Idempotent Mutations & Rate-Limit Metadata** — passes `Idempotency-Key` headers and raises `StudyBuddyApiError` with `rate_limit_remaining`, `rate_limit_reset_at`, and `retry_after_seconds`.
4. **Constant-Time Webhook Verification** — `verify_webhook_signature` validates `X-StudyBuddy-Signature: t=<unixSeconds>,v1=<hmacSha256Hex>` with `hmac.compare_digest` and a 300-second replay tolerance window.

---

## Quick Start

```python
import os
from study_buddy_sdk import StudyBuddyClient, verify_webhook_signature

client = StudyBuddyClient(base_url="https://studybuddy.example.com")

# 1. Exchange Client Credentials for a short-lived Bearer token
client.exchange_client_credentials(
    client_id="devcred_example123",
    client_secret=os.environ["STUDYBUDDY_CLIENT_SECRET"],
    scopes=["syllabuses:read", "tests:read", "results:read"],
)

# 2. Fetch syllabuses and candidate-safe results
syllabuses = client.list_syllabuses()
result = client.get_result(attempt_id="att_12345")

# 3. Verify incoming webhook signatures
verification = verify_webhook_signature(
    signing_secret=os.environ["STUDYBUDDY_WEBHOOK_SECRET"],
    payload_json=raw_body_str,
    signature_header=headers["X-StudyBuddy-Signature"],
    tolerance_seconds=300,
)
if not verification["valid"]:
    raise RuntimeError(f"Webhook verification failed: {verification['reason']}")
```
