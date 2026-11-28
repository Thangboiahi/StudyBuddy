import 'server-only';
import { cookies } from 'next/headers';
import { buildSignInUrl } from '@/lib/security/redirect';
import {
  SESSION_COOKIE_NAME,
  getActiveSessionService,
  type SessionService,
} from './session-service';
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
  app: ['independent_learner', 'student'],
  institution: ['teacher', 'institution_admin', 'institution_staff'],
  creator: ['creator'],
  parent: ['parent_guardian'],
  developer: ['developer'],
  admin: ['platform_admin'],
};

const WORKSPACE_DEFAULT_RETURN_TO: Record<WorkspaceKind, string> = {
  learner: '/app',
  app: '/app',
  institution: '/institution',
  creator: '/creator',
  parent: '/app',
  developer: '/app',
  admin: '/admin',
};

/**
 * Fail-closed Phase 1 session provider stub retained for unit tests and offline mode (ADR-0003).
 */
export class DenyByDefaultSessionProvider implements AuthSessionPort {
  async getVerifiedSession(): Promise<ActorContext | null> {
    return null;
  }
}

/**
 * Server-side HTTP-only session cookie provider backed by SessionService (ADR-0003).
 * Never trusts client role headers or token claims for concurrent/institutional roles.
 */
export class CookieSessionProvider implements AuthSessionPort {
  constructor(
    private readonly explicitCookie?: string,
    private readonly serviceOverride?: SessionService,
    private readonly checkRevoked = false,
  ) {}

  async getVerifiedSession(): Promise<ActorContext | null> {
    let cookieValue = this.explicitCookie;

    if (cookieValue === undefined) {
      try {
        const cookieStore = await cookies();
        cookieValue = cookieStore.get(SESSION_COOKIE_NAME)?.value;
      } catch {
        // When invoked outside a Next.js request scope without an explicit cookie, fail closed.
        return null;
      }
    }

    const service = this.serviceOverride ?? getActiveSessionService();
    const verification = await service.verifySession(
      cookieValue,
      this.checkRevoked,
    );

    if (!verification.ok) {
      return null;
    }

    const { identity } = verification;
    return {
      userId: identity.uid,
      email: identity.email,
      displayName: identity.displayName,
      emailVerified: identity.emailVerified,
      // Baseline universal role only; scoped roles and tenant memberships are resolved in P2-04.
      roles: ['independent_learner'],
      sessionIssuedAt: new Date(identity.authTime * 1000).toISOString(),
      expiresAt: new Date(identity.expiresAt * 1000).toISOString(),
    };
  }
}

const defaultSessionProvider: AuthSessionPort = new CookieSessionProvider();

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
    readonly returnTo?: string;
  },
): Promise<WorkspaceAccessResult> {
  const authResult = await requireAuth(options?.provider);

  if (!authResult.allowed) {
    return {
      allowed: false,
      status: 401,
      reason: 'unauthenticated',
      workspace,
      signInUrl: buildSignInUrl(
        options?.returnTo ?? WORKSPACE_DEFAULT_RETURN_TO[workspace],
        WORKSPACE_DEFAULT_RETURN_TO[workspace],
      ),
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
