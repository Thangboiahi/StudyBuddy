import 'server-only';

export type AuditEventType =
  | 'auth.session.created'
  | 'auth.session.logout'
  | 'auth.session.rejected'
  | 'account.profile.updated'
  | 'account.theme.updated'
  | 'access.role.granted'
  | 'access.role.revoked'
  | 'entitlement.granted'
  | 'entitlement.revoked'
  | 'entitlement.evaluated.denied'
  | 'guardian.link.created'
  | 'guardian.link.status_changed'
  | 'guardian.link.revoked'
  | 'guardian.access.denied'
  | 'import.draft.approved'
  | 'import.draft.materialized'
  | 'planner.source.version_published'
  | 'planner.plan.adopted'
  | 'planner.source_update.applied'
  | 'calendar_sync.completed'
  | 'calendar_sync.conflict_detected'
  | 'error_notebook.entry_recorded'
  | 'adaptive_planning.proposal_created'
  | 'adaptive_planning.proposal_reviewed'
  | 'question_bank.bank_created'
  | 'question_bank.question_created'
  | 'question_bank.question_revised'
  | 'question_bank.draft_imported'
  | 'assessment.test.created'
  | 'assessment.test.updated'
  | 'assessment.test.published'
  | 'assessment.attempt.lobby_entered'
  | 'assessment.attempt.started'
  | 'assessment.attempt.submitted'
  | 'assessment.attempt.expired'
  | 'assessment.evaluation.completed'
  | 'assessment.evaluation.ai_recorded'
  | 'assessment.evaluation.human_reviewed'
  | 'assessment.evaluation.recalculated'
  | 'assessment.result.released'
  | 'learning_loop.activity_linked'
  | 'learning_loop.evaluation_synced'
  | 'marketplace.creator.updated'
  | 'marketplace.listing.created'
  | 'marketplace.listing.published'
  | 'marketplace.access.granted'
  | 'marketplace.review.submitted'
  | 'commerce.order.settled'
  | 'commerce.order.refunded'
  | 'commerce.subscription.activated'
  | 'commerce.subscription.cancelled'
  | 'commerce.payout.settled'
  | 'institution.created'
  | 'institution.membership.updated'
  | 'institution.cohort.updated'
  | 'institution.assignment.created'
  | 'institution.assignment.distributed'
  | 'institution.assignment.submitted'
  | 'institution.assignment.evaluated'
  | 'institution.consent.updated'
  | 'developer.app.registered'
  | 'developer.credential.issued'
  | 'developer.credential.rotated'
  | 'developer.credential.revoked'
  | 'developer.oauth.authorized'
  | 'developer.token.issued'
  | 'developer.token.revoked'
  | 'developer.webhook.registered'
  | 'developer.webhook.dead_lettered'
  | 'integration.connection.registered'
  | 'integration.connection.revoked'
  | 'integration.sso.linked'
  | 'integration.sso.revoked'
  | 'integration.distribution.dispatched'
  | 'live.session.created'
  | 'live.session.started'
  | 'live.session.ended'
  | 'live.session.cancelled'
  | 'live.attendance.recorded'
  | 'live.recording.published'
  | 'live.recording.revoked'
  | 'platform.slo.updated'
  | 'platform.flag.updated'
  | 'platform.residency.updated'
  | 'platform.lifecycle_job.requested'
  | 'platform.lifecycle_job.completed'
  | 'platform.incident.updated'
  | 'platform.dr_drill.recorded'
  | 'platform.release_gate.evaluated'
  | 'companion.consent.updated'
  | 'companion.copilot.generated'
  | 'companion.chat.completed'
  | 'companion.lockout.blocked';

export type AuditOutcome = 'success' | 'denied' | 'failure';

export type AuditMetadataValue = string | number | boolean | null;

export interface AuditEvent {
  readonly id: string;
  readonly schemaVersion: 1;
  readonly eventType: AuditEventType;
  readonly occurredAt: string;
  readonly actorUserId: string;
  readonly actorRoleContext: string;
  readonly tenantId: string | null;
  readonly targetResourceType: string;
  readonly targetResourceId: string;
  readonly outcome: AuditOutcome;
  readonly reasonCode: string;
  readonly requestId: string;
  readonly metadata: Record<string, AuditMetadataValue>;
}

export interface AppendAuditEventInput {
  readonly eventType: AuditEventType;
  readonly actorUserId: string;
  readonly actorRoleContext: string;
  readonly tenantId: string | null;
  readonly targetResourceType: string;
  readonly targetResourceId: string;
  readonly outcome: AuditOutcome;
  readonly reasonCode: string;
  readonly requestId: string;
  readonly metadata?: Record<string, unknown>;
}

export interface PersistedAuditEventInput {
  readonly eventType: AuditEventType;
  readonly actorUserId: string;
  readonly actorRoleContext: string;
  readonly tenantId: string | null;
  readonly targetResourceType: string;
  readonly targetResourceId: string;
  readonly outcome: AuditOutcome;
  readonly reasonCode: string;
  readonly requestId: string;
  readonly metadata: Record<string, AuditMetadataValue>;
}

export type AuditErrorCode =
  | 'PERSISTENCE_NOT_CONFIGURED'
  | 'INVALID_AUDIT_INPUT'
  | 'AUDIT_STORAGE_ERROR';

export class AuditRepositoryError extends Error {
  constructor(
    public readonly code: AuditErrorCode,
    message: string,
  ) {
    super(message);
    this.name = 'AuditRepositoryError';
  }
}

/**
 * Strictly append-only repository interface per ADR-0010.
 * Intentionally exposes NO update() or delete() methods.
 */
export interface AuditEventRepository {
  readonly providerName: string;
  isConfigured(): boolean;
  append(input: PersistedAuditEventInput): Promise<AuditEvent>;
  listRecent(limit?: number): Promise<AuditEvent[]>;
}
