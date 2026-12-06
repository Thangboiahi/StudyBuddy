import 'server-only';
import { isDemoModeEnabled } from '@/server/demo/config';
import { getDemoRepositories } from '@/server/demo/store';
import { FirestoreAuditRepository } from './firestore-audit-repository';
import { redactAuditMetadata } from './redaction';
import type {
  AppendAuditEventInput,
  AuditEvent,
  AuditEventRepository,
} from './types';

export const defaultAuditRepository: AuditEventRepository =
  new FirestoreAuditRepository();

let testingAuditRepository: AuditEventRepository | null = null;

export function getActiveAuditRepository(): AuditEventRepository {
  if (testingAuditRepository) {
    return testingAuditRepository;
  }
  if (isDemoModeEnabled()) {
    return getDemoRepositories().audit;
  }
  return defaultAuditRepository;
}

export function setAuditRepositoryForTesting(
  repository: AuditEventRepository | null,
): void {
  testingAuditRepository = repository;
}

export async function logEvent(
  input: AppendAuditEventInput,
  repository: AuditEventRepository = getActiveAuditRepository(),
): Promise<AuditEvent> {
  return repository.append({
    eventType: input.eventType,
    actorUserId: input.actorUserId,
    actorRoleContext: input.actorRoleContext,
    tenantId: input.tenantId,
    targetResourceType: input.targetResourceType,
    targetResourceId: input.targetResourceId,
    outcome: input.outcome,
    reasonCode: input.reasonCode,
    requestId: input.requestId,
    metadata: redactAuditMetadata(input.metadata),
  });
}

export async function listEvents(
  limit = 50,
  repository: AuditEventRepository = getActiveAuditRepository(),
): Promise<AuditEvent[]> {
  return repository.listRecent(limit);
}

/**
 * Best-effort audit emission helper for HTTP route handlers so unconfigured audit stores
 * or transient telemetry issues never break user auth/account flows or leak sensitive payloads.
 */
export async function logEventBestEffort(
  input: AppendAuditEventInput,
  repository: AuditEventRepository = getActiveAuditRepository(),
): Promise<void> {
  if (!repository.isConfigured()) {
    return;
  }
  try {
    await logEvent(input, repository);
  } catch {
    // Non-blocking audit emission intentionally suppresses storage errors.
  }
}

export const AuditEventLogger = {
  logEvent,
  listEvents,
  logEventBestEffort,
} as const;
