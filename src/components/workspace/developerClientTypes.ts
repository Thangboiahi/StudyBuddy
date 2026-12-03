export type DeveloperEnvironmentClient = 'sandbox' | 'production';

export type DeveloperPlanTierClient =
  | 'developer_free'
  | 'developer_pro'
  | 'institution'
  | 'enterprise'
  | 'pay_as_you_go';

export type DeveloperAppStatusClient = 'active' | 'suspended' | 'revoked';

export type DeveloperScopeClient =
  | 'syllabuses:read'
  | 'study-plans:read'
  | 'study-plans:create'
  | 'study-plans:update'
  | 'tests:read'
  | 'tests:create'
  | 'tests:publish'
  | 'attempts:read'
  | 'attempts:create'
  | 'results:read'
  | 'analytics:read'
  | 'assignments:read'
  | 'webhooks:manage';

export type DeveloperCredentialStatusClient = 'active' | 'rotated' | 'revoked';

export type WebhookEventNameClient =
  | 'study_plan.created'
  | 'schedule.completed'
  | 'test.published'
  | 'test_attempt.started'
  | 'test_attempt.submitted'
  | 'test_evaluation.completed'
  | 'test_result.published'
  | 'entitlement.granted'
  | 'entitlement.revoked'
  | 'purchase.completed'
  | 'institution.assignment.created'
  | 'institution.assignment.completed'
  | 'resource.imported'
  | 'question_bank.imported';

export type WebhookEndpointStatusClient = 'active' | 'paused' | 'revoked';

export type WebhookDeliveryStatusClient =
  | 'pending'
  | 'delivered'
  | 'retrying'
  | 'dead_letter';

export type DeveloperUsageUnitClient =
  | 'api_requests'
  | 'completed_attempts'
  | 'ai_evaluated_answers'
  | 'webhook_deliveries'
  | 'active_learners';

export interface DeveloperAppClient {
  readonly id: string;
  readonly schemaVersion: 1;
  readonly ownerUserId: string;
  readonly tenantId: string | null;
  readonly name: string;
  readonly description: string;
  readonly environment: DeveloperEnvironmentClient;
  readonly tier: DeveloperPlanTierClient;
  readonly redirectUris: readonly string[];
  readonly allowedScopes: readonly DeveloperScopeClient[];
  readonly rateLimitPerMinute: number;
  readonly status: DeveloperAppStatusClient;
  readonly createdAt: string;
  readonly updatedAt: string;
}

export interface DeveloperCredentialClient {
  readonly id: string;
  readonly schemaVersion: 1;
  readonly appId: string;
  readonly ownerUserId: string;
  readonly tenantId: string | null;
  readonly keyPrefix: string;
  readonly scopes: readonly DeveloperScopeClient[];
  readonly status: DeveloperCredentialStatusClient;
  readonly expiresAt: string | null;
  readonly lastUsedAt: string | null;
  readonly rotatedFromCredentialId: string | null;
  readonly createdAt: string;
  readonly revokedAt: string | null;
}

export interface DeveloperWebhookEndpointClient {
  readonly id: string;
  readonly schemaVersion: 1;
  readonly appId: string;
  readonly ownerUserId: string;
  readonly tenantId: string | null;
  readonly url: string;
  readonly subscribedEvents: readonly WebhookEventNameClient[];
  readonly signingSecretLast4: string;
  readonly status: WebhookEndpointStatusClient;
  readonly createdAt: string;
  readonly updatedAt: string;
}

export interface WebhookDeliveryClient {
  readonly id: string;
  readonly schemaVersion: 1;
  readonly eventId: string;
  readonly endpointId: string;
  readonly appId: string;
  readonly tenantId: string | null;
  readonly eventName: WebhookEventNameClient;
  readonly schemaVersionPayload: '1.0.0';
  readonly timestamp: string;
  readonly signatureHeader: string;
  readonly payloadJson: string;
  readonly attemptCount: number;
  readonly maxAttempts: number;
  readonly status: WebhookDeliveryStatusClient;
  readonly lastError: string | null;
  readonly nextRetryAt: string | null;
  readonly deliveredAt: string | null;
  readonly createdAt: string;
  readonly updatedAt: string;
}

export interface DeveloperUsageMeterClient {
  readonly id: string;
  readonly schemaVersion: 1;
  readonly appId: string;
  readonly tenantId: string | null;
  readonly periodKey: string;
  readonly environment: DeveloperEnvironmentClient;
  readonly counts: Readonly<Record<DeveloperUsageUnitClient, number>>;
  readonly monthlyRequestQuota: number;
  readonly updatedAt: string;
}

export const ALL_DEVELOPER_SCOPES_CLIENT: readonly DeveloperScopeClient[] = [
  'syllabuses:read',
  'study-plans:read',
  'study-plans:create',
  'study-plans:update',
  'tests:read',
  'tests:create',
  'tests:publish',
  'attempts:read',
  'attempts:create',
  'results:read',
  'analytics:read',
  'assignments:read',
  'webhooks:manage',
] as const;

export const ALL_WEBHOOK_EVENTS_CLIENT: readonly WebhookEventNameClient[] = [
  'study_plan.created',
  'schedule.completed',
  'test.published',
  'test_attempt.started',
  'test_attempt.submitted',
  'test_evaluation.completed',
  'test_result.published',
  'entitlement.granted',
  'entitlement.revoked',
  'purchase.completed',
  'institution.assignment.created',
  'institution.assignment.completed',
  'resource.imported',
  'question_bank.imported',
] as const;
