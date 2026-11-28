import 'server-only';

/**
 * Canonical concurrent roles held on a single Universal Learner Account.
 * Aligned with docs/architecture/IDENTITY_AND_AUTHORIZATION.md.
 */
export type AccountRole =
  | 'independent_learner'
  | 'student'
  | 'parent_guardian'
  | 'creator'
  | 'teacher'
  | 'institution_admin'
  | 'institution_staff'
  | 'developer'
  | 'platform_admin';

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
  readonly activeTenantId?: string;
  readonly sessionIssuedAt: string;
  readonly expiresAt?: string;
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
      readonly actor: ActorContext;
      readonly workspace: WorkspaceKind;
    }
  | {
      readonly allowed: false;
      readonly status: 401 | 403;
      readonly reason: 'unauthenticated' | 'forbidden' | 'missing_tenant_scope';
      readonly workspace: WorkspaceKind;
      readonly signInUrl?: string;
    };
