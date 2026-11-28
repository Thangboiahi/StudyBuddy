import 'server-only';
import type {
  AccountRole,
  ActorContext,
  AuthGuardResult,
  AuthSessionPort,
  WorkspaceAccessResult,
  WorkspaceKind,
} from './types';

const WORKSPACE_ALLOWED_ROLES: Record<WorkspaceKind, readonly AccountRole[]> = {
  learner: ['independent_learner', 'student'],
  institution: ['teacher', 'institution_admin', 'institution_staff'],
  creator: ['creator'],
  parent: ['parent_guardian'],
  developer: ['developer'],
  admin: ['platform_admin'],
};

/**
 * Fail-closed Phase 1 session provider stub (ADR-0003).
 * Always returns `null` until Phase 2 wires cryptographic Firebase Admin session verification.
 */
export class DenyByDefaultSessionProvider implements AuthSessionPort {
  async getVerifiedSession(): Promise<ActorContext | null> {
    return null;
  }
}

const defaultSessionProvider: AuthSessionPort =
  new DenyByDefaultSessionProvider();

export function hasWorkspaceRole(
  actor: ActorContext,
  workspace: WorkspaceKind,
): boolean {
  const allowedRoles = WORKSPACE_ALLOWED_ROLES[workspace];
  return actor.roles.some((role) => allowedRoles.includes(role));
}

/**
 * Authoritative server-side authentication gate (ADR-0003).
 * Fails closed with 401 when no verified server session is present.
 */
export async function requireAuth(
  provider: AuthSessionPort = defaultSessionProvider,
): Promise<AuthGuardResult> {
  const actor = await provider.getVerifiedSession();

  if (!actor || actor.userId.trim().length === 0) {
    return {
      allowed: false,
      status: 401,
      reason: 'unauthenticated',
    };
  }

  return {
    allowed: true,
    actor,
  };
}

/**
 * Authoritative server-side workspace authorization gate (ADR-0003 / ADR-0006).
 * Enforces authentication (401), role authorization (403), and institutional tenant scoping (403).
 */
export async function requireWorkspaceAccess(
  workspace: WorkspaceKind,
  options?: {
    readonly provider?: AuthSessionPort;
    readonly requiredTenantId?: string;
  },
): Promise<WorkspaceAccessResult> {
  const authResult = await requireAuth(options?.provider);

  if (!authResult.allowed) {
    return {
      allowed: false,
      status: 401,
      reason: 'unauthenticated',
      workspace,
    };
  }

  if (!hasWorkspaceRole(authResult.actor, workspace)) {
    return {
      allowed: false,
      status: 403,
      reason: 'forbidden',
      workspace,
    };
  }

  if (workspace === 'institution') {
    const actorTenant = authResult.actor.activeTenantId?.trim();
    if (!actorTenant) {
      return {
        allowed: false,
        status: 403,
        reason: 'missing_tenant_scope',
        workspace,
      };
    }

    if (
      options?.requiredTenantId &&
      actorTenant !== options.requiredTenantId
    ) {
      return {
        allowed: false,
        status: 403,
        reason: 'forbidden',
        workspace,
      };
    }
  }

  return {
    allowed: true,
    actor: authResult.actor,
    workspace,
  };
}
