import 'server-only';
import type {
  AccessDecision,
  AccessReasonCode,
  InstitutionMembership,
  InstitutionSummary,
  RoleAssignment,
  RoleKind,
  WorkspaceKey,
} from '@/server/access/types';

/**
 * Canonical concurrent roles held on a single Universal Learner Account.
 * Aligned with docs/architecture/IDENTITY_AND_AUTHORIZATION.md and ADR-0007.
 */
export type AccountRole = RoleKind | 'institution_staff';

/**
 * Isolated App Router workspace boundaries per ADR-0006.
 */
export type WorkspaceKind =
  | 'learner'
  | 'app'
  | 'institution'
  | 'creator'
  | 'parent'
  | 'developer'
  | 'admin';

/**
 * Verified server-side actor identity produced only by server-side session verification (ADR-0003).
 * Never constructed from untrusted client headers or client-supplied role parameters.
 */
export interface ActorContext {
  readonly userId: string;
  readonly email?: string | null;
  readonly displayName?: string | null;
  readonly emailVerified?: boolean;
  readonly roles: readonly AccountRole[];
  readonly activeTenantId?: string | null;
  readonly memberships?: readonly InstitutionMembership[];
  readonly assignments?: readonly RoleAssignment[];
  readonly institutions?: readonly InstitutionSummary[];
  readonly allowedWorkspaces?: readonly WorkspaceKey[];
  readonly sessionIssuedAt: string;
  readonly expiresAt?: string;
}

/**
 * Authoritative workspace session carrying server-resolved roles, memberships, and scoped grants (ADR-0007).
 */
export interface WorkspaceSession extends ActorContext {
  readonly roles: readonly RoleKind[];
  readonly activeTenantId: string | null;
  readonly memberships: readonly InstitutionMembership[];
  readonly assignments: readonly RoleAssignment[];
  readonly institutions: readonly InstitutionSummary[];
  readonly allowedWorkspaces: readonly WorkspaceKey[];
}

/**
 * Provider abstraction for session verification (ADR-0003).
 */
export interface AuthSessionPort {
  getVerifiedSession(): Promise<ActorContext | null>;
}

export type AuthGuardResult =
  | {
      readonly allowed: true;
      readonly actor: ActorContext;
    }
  | {
      readonly allowed: false;
      readonly status: 401;
      readonly reason: 'unauthenticated';
    };

export type WorkspaceAccessResult =
  | {
      readonly allowed: true;
      readonly ok: true;
      readonly actor: ActorContext;
      readonly session: WorkspaceSession;
      readonly workspace: WorkspaceKind;
      readonly decision: AccessDecision;
    }
  | {
      readonly allowed: false;
      readonly ok: false;
      readonly status: 401 | 403;
      readonly reason: 'unauthenticated' | 'forbidden' | 'missing_tenant_scope';
      readonly reasonCode: AccessReasonCode;
      readonly workspace: WorkspaceKind;
      readonly signInUrl?: string;
      readonly decision: AccessDecision;
    };
