import 'server-only';
import type { AuditMetadataValue } from './types';

export const REDACTED_AUDIT_VALUE = '[REDACTED]' as const;
export const MAX_AUDIT_METADATA_STRING_LENGTH = 200;

export const SENSITIVE_KEY_PATTERN =
  /(password|secret|token|cookie|authorization|api_?key|email|phone|private_?key|answer_?text|private_?note|raw_?body|ssn|credit_?card)/i;

function truncateString(value: string): string {
  if (value.length <= MAX_AUDIT_METADATA_STRING_LENGTH) {
    return value;
  }
  return `${value.slice(0, MAX_AUDIT_METADATA_STRING_LENGTH - 3)}...`;
}

function sanitizeNestedValue(
  value: unknown,
  seen: WeakSet<object>,
  depth: number,
): unknown {
  if (value === null || value === undefined) {
    return null;
  }
  if (typeof value === 'string') {
    return truncateString(value);
  }
  if (typeof value === 'number') {
    return Number.isFinite(value) ? value : null;
  }
  if (typeof value === 'boolean') {
    return value;
  }
  if (typeof value === 'bigint') {
    return value.toString();
  }
  if (typeof value !== 'object') {
    return String(value);
  }

  if (seen.has(value)) {
    return '[Circular]';
  }
  if (depth >= 4) {
    return '[Truncated]';
  }

  seen.add(value);
  try {
    if (Array.isArray(value)) {
      return value
        .slice(0, 20)
        .map((item) => sanitizeNestedValue(item, seen, depth + 1));
    }

    const sanitizedObj: Record<string, unknown> = {};
    for (const [k, v] of Object.entries(value as Record<string, unknown>)) {
      if (SENSITIVE_KEY_PATTERN.test(k)) {
        sanitizedObj[k] = REDACTED_AUDIT_VALUE;
      } else {
        sanitizedObj[k] = sanitizeNestedValue(v, seen, depth + 1);
      }
    }
    return sanitizedObj;
  } finally {
    seen.delete(value);
  }
}

/**
 * Sanitizes and bounds audit metadata per ADR-0010.
 * Replaces sensitive keys with "[REDACTED]", protects against circular references,
 * coerces nested structures into bounded scalars, and limits string lengths.
 */
export function redactAuditMetadata(
  raw?: Record<string, unknown>,
): Record<string, AuditMetadataValue> {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) {
    return {};
  }

  const output: Record<string, AuditMetadataValue> = {};

  for (const [key, value] of Object.entries(raw)) {
    const trimmedKey = key.trim();
    if (trimmedKey.length === 0) {
      continue;
    }

    if (SENSITIVE_KEY_PATTERN.test(trimmedKey)) {
      output[trimmedKey] = REDACTED_AUDIT_VALUE;
      continue;
    }

    if (value === null || value === undefined) {
      output[trimmedKey] = null;
      continue;
    }

    if (typeof value === 'string') {
      output[trimmedKey] = truncateString(value);
      continue;
    }

    if (typeof value === 'number') {
      output[trimmedKey] = Number.isFinite(value) ? value : null;
      continue;
    }

    if (typeof value === 'boolean') {
      output[trimmedKey] = value;
      continue;
    }

    if (typeof value === 'bigint') {
      output[trimmedKey] = truncateString(value.toString());
      continue;
    }

    if (typeof value === 'object') {
      try {
        const sanitized = sanitizeNestedValue(value, new WeakSet<object>(), 0);
        const serialized = JSON.stringify(sanitized);
        output[trimmedKey] = truncateString(serialized ?? '[Unserializable]');
      } catch {
        output[trimmedKey] = '[Unserializable]';
      }
      continue;
    }

    output[trimmedKey] = truncateString(String(value));
  }

  return output;
}
