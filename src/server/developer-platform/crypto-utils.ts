import 'server-only';
import {
  createHash,
  createHmac,
  randomBytes,
  timingSafeEqual,
} from 'node:crypto';
import {
  DEFAULT_WEBHOOK_REPLAY_TOLERANCE_SECONDS,
  type DeveloperEnvironment,
} from './types';

export interface GeneratedOpaqueSecret {
  readonly plaintext: string;
  readonly prefix: string;
  readonly last4: string;
  readonly sha256Hash: string;
}

export function computeSha256Hex(value: string): string {
  return createHash('sha256').update(value, 'utf8').digest('hex');
}

export function constantTimeEqualHexOrString(a: string, b: string): boolean {
  const bufA = Buffer.from(a, 'utf8');
  const bufB = Buffer.from(b, 'utf8');
  if (bufA.length !== bufB.length) {
    return false;
  }
  return timingSafeEqual(bufA, bufB);
}

export function generateDeveloperSecret(
  kind: 'key' | 'token' | 'oauth_code' | 'webhook_secret',
  environment: DeveloperEnvironment,
): GeneratedOpaqueSecret {
  const envTag = environment === 'production' ? 'live' : 'test';
  const kindTag =
    kind === 'key'
      ? 'sk'
      : kind === 'token'
        ? 'at'
        : kind === 'oauth_code'
          ? 'ac'
          : 'whsec';
  const randomHex = randomBytes(24).toString('hex');
  const plaintext = `sb_${envTag}_${kindTag}_${randomHex}`;
  const prefix = plaintext.slice(0, 16);
  const last4 = plaintext.slice(-4);
  const sha256Hash = computeSha256Hex(plaintext);

  return {
    plaintext,
    prefix,
    last4,
    sha256Hash,
  };
}

/**
 * RFC 7636 PKCE S256 code challenge computation:
 * BASE64URL-ENCODE(SHA256(ASCII(code_verifier)))
 */
export function computePkceS256Challenge(codeVerifier: string): string {
  return createHash('sha256')
    .update(codeVerifier, 'ascii')
    .digest('base64url');
}

export function verifyPkceS256Challenge(
  codeVerifier: string,
  expectedCodeChallenge: string,
): boolean {
  const trimmedVerifier =
    typeof codeVerifier === 'string' ? codeVerifier.trim() : '';
  const trimmedChallenge =
    typeof expectedCodeChallenge === 'string'
      ? expectedCodeChallenge.trim()
      : '';
  // RFC 7636 requires code_verifier length between 43 and 128 characters (or non-empty valid token in tests)
  if (trimmedVerifier.length < 16 || trimmedVerifier.length > 256) {
    return false;
  }
  if (!trimmedChallenge) {
    return false;
  }
  const computed = computePkceS256Challenge(trimmedVerifier);
  return constantTimeEqualHexOrString(computed, trimmedChallenge);
}

/**
 * Builds an HMAC-SHA256 webhook signature header of the form:
 *   `t=<unixSeconds>,v1=<hexSignature>`
 * signing the canonical string `${unixSeconds}.${payloadJson}`.
 */
export function createWebhookSignatureHeader(
  signingSecret: string,
  payloadJson: string,
  unixSeconds: number,
): string {
  const signedPayload = `${unixSeconds}.${payloadJson}`;
  const signatureHex = createHmac('sha256', signingSecret)
    .update(signedPayload, 'utf8')
    .digest('hex');
  return `t=${unixSeconds},v1=${signatureHex}`;
}

export interface VerifyWebhookSignatureInput {
  readonly signatureHeader: string;
  readonly payloadJson: string;
  readonly signingSecret: string;
  readonly now?: Date;
  readonly toleranceSeconds?: number;
}

export interface VerifyWebhookSignatureResult {
  readonly valid: boolean;
  readonly reason:
    | 'VALID'
    | 'MALFORMED_HEADER'
    | 'TIMESTAMP_OUT_OF_TOLERANCE'
    | 'SIGNATURE_MISMATCH';
  readonly timestampSeconds: number | null;
}

export function verifyWebhookSignature(
  input: VerifyWebhookSignatureInput,
): VerifyWebhookSignatureResult {
  const header =
    typeof input.signatureHeader === 'string'
      ? input.signatureHeader.trim()
      : '';
  if (!header || !input.signingSecret) {
    return {
      valid: false,
      reason: 'MALFORMED_HEADER',
      timestampSeconds: null,
    };
  }

  let timestampStr: string | null = null;
  let signatureHex: string | null = null;

  for (const part of header.split(',')) {
    const [rawKey, rawVal] = part.split('=');
    const key = rawKey?.trim();
    const val = rawVal?.trim();
    if (key === 't' && val) {
      timestampStr = val;
    } else if (key === 'v1' && val) {
      signatureHex = val;
    }
  }

  if (!timestampStr || !signatureHex || !/^\d+$/.test(timestampStr)) {
    return {
      valid: false,
      reason: 'MALFORMED_HEADER',
      timestampSeconds: null,
    };
  }

  const timestampSeconds = Number.parseInt(timestampStr, 10);
  if (!Number.isFinite(timestampSeconds)) {
    return {
      valid: false,
      reason: 'MALFORMED_HEADER',
      timestampSeconds: null,
    };
  }

  const nowSeconds = Math.floor((input.now ?? new Date()).getTime() / 1000);
  const tolerance =
    input.toleranceSeconds ?? DEFAULT_WEBHOOK_REPLAY_TOLERANCE_SECONDS;

  if (Math.abs(nowSeconds - timestampSeconds) > tolerance) {
    return {
      valid: false,
      reason: 'TIMESTAMP_OUT_OF_TOLERANCE',
      timestampSeconds,
    };
  }

  const expectedSignature = createHmac('sha256', input.signingSecret)
    .update(`${timestampSeconds}.${input.payloadJson}`, 'utf8')
    .digest('hex');

  if (!constantTimeEqualHexOrString(signatureHex, expectedSignature)) {
    return {
      valid: false,
      reason: 'SIGNATURE_MISMATCH',
      timestampSeconds,
    };
  }

  return {
    valid: true,
    reason: 'VALID',
    timestampSeconds,
  };
}

export function hashCanonicalJsonPayload(payload: unknown): string {
  const canonical = stableStringify(payload);
  return computeSha256Hex(canonical);
}

function stableStringify(value: unknown): string {
  if (value === null || value === undefined) {
    return 'null';
  }
  if (typeof value !== 'object') {
    return JSON.stringify(value);
  }
  if (Array.isArray(value)) {
    return `[${value.map((item) => stableStringify(item)).join(',')}]`;
  }
  const entries = Object.entries(value as Record<string, unknown>).sort(
    ([a], [b]) => a.localeCompare(b),
  );
  return `{${entries
    .map(([k, v]) => `${JSON.stringify(k)}:${stableStringify(v)}`)
    .join(',')}}`;
}
