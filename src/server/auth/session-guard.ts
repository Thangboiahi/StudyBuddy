import 'server-only';
import { cookies } from 'next/headers';
import { buildSignInUrl } from '@/lib/security/redirect';
import {
  DEMO_PERSONA_COOKIE_NAME,
  isDemoModeEnabled,
} from '@/server/demo/config';
import { getDemoPersonaById } from '@/server/demo/personas';
import { ensureDemoDataSeeded } from '@/server/demo/seed-demo-data';
import {
  buildUserAccessSnapshot,
  evaluateWorkspaceAccess,
} from '@/server/access/access-service';
import type {
  AccessDecision,
  RoleKind,
  UserAccessSnapshot,
  WorkspaceKey,
} from '@/server/access/types';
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
  WorkspaceSession,
} from './types';

const WORKSPACE_ALLOWED_ROLES: Record<WorkspaceKind, readonly AccountRole[]> = {
  learner: ['independent_learner', 'student'],
  app: ['independent_learner', 'student'],
  institution: [
    'teacher',
    'student',
    'institution_member',
    'institution_admin',
    'institution_staff',
  ],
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

function toWorkspaceKey(workspace: WorkspaceKind): WorkspaceKey | null {
  switch (workspace) {
    case 'learner':
    case 'app':
      return 'app';
    case 'institution':
      return 'institution';
    case 'creator':
      return 'creator';
    case 'admin':
      return 'admin';
    default:
      return null;
  }
}

function normalizeRoleKinds(roles: readonly AccountRole[]): RoleKind[] {
  return roles.map((role) =>
    role === 'institution_staff' ? 'institution_member' : role,
  );
}

/**
 * Fail-closed Phase 1 session provider stub retained for unit tests and offline mode (ADR-0003).
 */
export class DenyByDefaultSessionProvider implements AuthSessionPort {
  async getVerifiedSession(): Promise<ActorContext | null> {
    return null;
  }
}

/**
 * Server-side HTTP-only session cookie provider backed by SessionService + AccessRepository (ADR-0003 / ADR-0007).
 * Never trusts client role headers or token claims for concurrent/institutional roles.
 */
export class CookieSessionProvider implements AuthSessionPort {
  constructor(
    private readonly explicitCookie?: string,
    private readonly serviceOverride?: SessionService,
    private readonly checkRevoked = false,
  ) {}

  async getVerifiedSession(): Promise<WorkspaceSession | null> {
    let cookieValue = this.explicitCookie;
    let cookieStore: Awaited<ReturnType<typeof cookies>> | null = null;

    if (cookieValue === undefined) {
      try {
        cookieStore = await cookies();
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
      if (
        this.explicitCookie === undefined &&
        cookieStore !== null &&
        isDemoModeEnabled()
      ) {
        const personaCookie = cookieStore.get(DEMO_PERSONA_COOKIE_NAME)?.value;
        const persona = getDemoPersonaById(personaCookie);
        if (persona) {
          await ensureDemoDataSeeded();
          const accessSnapshot = await buildUserAccessSnapshot(persona.userId);
          const nowMs = Date.now();
          return {
            userId: persona.userId,
            email: persona.email,
            displayName: persona.displayName,
            emailVerified: true,
            roles: accessSnapshot.roles,
            activeTenantId: accessSnapshot.activeTenantId,
            memberships: accessSnapshot.memberships,
            assignments: accessSnapshot.activeAssignments,
            institutions: accessSnapshot.institutions,
            allowedWorkspaces: accessSnapshot.allowedWorkspaces,
            sessionIssuedAt: new Date(nowMs).toISOString(),
            expiresAt: new Date(nowMs + 24 * 60 * 60 * 1000).toISOString(),
          };
        }
      }
      return null;
    }

    const { identity } = verification;
    const accessSnapshot = await buildUserAccessSnapshot(identity.uid);

    return {
      userId: identity.uid,
      email: identity.email,
      displayName: identity.displayName,
      emailVerified: identity.emailVerified,
      roles: accessSnapshot.roles,
      activeTenantId: accessSnapshot.activeTenantId,
      memberships: accessSnapshot.memberships,
      assignments: accessSnapshot.activeAssignments,
      institutions: accessSnapshot.institutions,
      allowedWorkspaces: accessSnapshot.allowedWorkspaces,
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

function buildWorkspaceSessionFromActor(
  actor: ActorContext,
  snapshot?: UserAccessSnapshot,
): WorkspaceSession {
  const roleKinds = snapshot
    ? [...snapshot.roles]
    : normalizeRoleKinds(actor.roles);

  const allowedWorkspaces: WorkspaceKey[] = snapshot
    ? [...snapshot.allowedWorkspaces]
    : actor.allowedWorkspaces
      ? [...actor.allowedWorkspaces]
      : [
          'app',
          ...(roleKinds.some(
            (r) =>
              r === 'institution_admin' ||
              r === 'teacher' ||
              r === 'student' ||
              r === 'institution_member',
          )
            ? (['institution'] as const)
            : []),
          ...(roleKinds.includes('creator') ? (['creator'] as const) : []),
          ...(roleKinds.includes('platform_admin') ? (['admin'] as const) : []),
        ];

  return {
    ...actor,
    roles: roleKinds,
    activeTenantId: snapshot?.activeTenantId ?? actor.activeTenantId ?? null,
    memberships: snapshot?.memberships ?? actor.memberships ?? [],
    assignments: snapshot?.activeAssignments ?? actor.assignments ?? [],
    institutions: snapshot?.institutions ?? actor.institutions ?? [],
    allowedWorkspaces,
  };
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
 * Authoritative server-side workspace authorization gate (ADR-0003 / ADR-0006 / ADR-0007).
 * Enforces authentication (401), server-resolved role grants (403), and institutional tenant isolation (403).
 */
export async function requireWorkspaceAccess(
  workspace: WorkspaceKind,
  options?: {
    readonly provider?: AuthSessionPort;
    readonly requiredTenantId?: string | null;
    readonly tenantId?: string | null;
    readonly requireInstitutionAdmin?: boolean;
    readonly returnTo?: string;
  },
): Promise<WorkspaceAccessResult> {
  const authResult = await requireAuth(options?.provider);

  if (!authResult.allowed) {
    const decision: AccessDecision = {
      allowed: false,
      reasonCode: 'DENIED_UNAUTHENTICATED',
      matchedAssignmentIds: [],
      tenantId: null,
    };
    return {
      allowed: false,
      ok: false,
      status: 401,
      reason: 'unauthenticated',
      reasonCode: decision.reasonCode,
      workspace,
      signInUrl: buildSignInUrl(
        options?.returnTo ?? WORKSPACE_DEFAULT_RETURN_TO[workspace],
        WORKSPACE_DEFAULT_RETURN_TO[workspace],
      ),
      decision,
    };
  }

  const { actor } = authResult;
  const requestedTenantId =
    options?.tenantId ?? options?.requiredTenantId ?? undefined;
  const mappedWorkspaceKey = toWorkspaceKey(workspace);

  // Full server snapshot path (CookieSessionProvider or hydrated WorkspaceSession)
  if (
    mappedWorkspaceKey !== null &&
    actor.assignments !== undefined &&
    actor.memberships !== undefined
  ) {
    const snapshot: UserAccessSnapshot = {
      userId: actor.userId,
      roles: normalizeRoleKinds(actor.roles),
      activeAssignments: actor.assignments,
      allAssignments: actor.assignments,
      memberships: actor.memberships,
      institutions: actor.institutions ?? [],
      activeTenantId: actor.activeTenantId ?? null,
      allowedWorkspaces: actor.allowedWorkspaces ?? ['app'],
    };

    const decision = await evaluateWorkspaceAccess({
      userId: actor.userId,
      workspace: mappedWorkspaceKey,
      tenantId: requestedTenantId,
      requireInstitutionAdmin: options?.requireInstitutionAdmin,
      snapshot,
    });

    const session = buildWorkspaceSessionFromActor(actor, snapshot);

    if (!decision.allowed) {
      return {
        allowed: false,
        ok: false,
        status: 403,
        reason:
          workspace === 'institution' &&
          !snapshot.activeTenantId &&
          !requestedTenantId &&
          decision.reasonCode === 'DENIED_MISSING_ROLE'
            ? 'missing_tenant_scope'
            : 'forbidden',
        reasonCode: decision.reasonCode,
        workspace,
        decision,
      };
    }

    const effectiveSession: WorkspaceSession =
      decision.tenantId !== null && decision.tenantId !== session.activeTenantId
        ? { ...session, activeTenantId: decision.tenantId }
        : session;

    return {
      allowed: true,
      ok: true,
      actor: effectiveSession,
      session: effectiveSession,
      workspace,
      decision,
    };
  }

  // Fallback compatibility path for in-process mock AuthSessionPort stubs (e.g., session-guard.test.ts)
  const session = buildWorkspaceSessionFromActor(actor);

  if (!hasWorkspaceRole(actor, workspace)) {
    const decision: AccessDecision = {
      allowed: false,
      reasonCode: 'DENIED_MISSING_ROLE',
      matchedAssignmentIds: [],
      tenantId: requestedTenantId ?? null,
    };
    return {
      allowed: false,
      ok: false,
      status: 403,
      reason: 'forbidden',
      reasonCode: decision.reasonCode,
      workspace,
      decision,
    };
  }

  if (workspace === 'institution') {
    const actorTenant = actor.activeTenantId?.trim();
    if (!actorTenant) {
      const decision: AccessDecision = {
        allowed: false,
        reasonCode: 'DENIED_MISSING_ROLE',
        matchedAssignmentIds: [],
        tenantId: null,
      };
      return {
        allowed: false,
        ok: false,
        status: 403,
        reason: 'missing_tenant_scope',
        reasonCode: decision.reasonCode,
        workspace,
        decision,
      };
    }

    if (requestedTenantId && actorTenant !== requestedTenantId) {
      const decision: AccessDecision = {
        allowed: false,
        reasonCode: 'DENIED_TENANT_MISMATCH',
        matchedAssignmentIds: [],
        tenantId: requestedTenantId,
      };
      return {
        allowed: false,
        ok: false,
        status: 403,
        reason: 'forbidden',
        reasonCode: decision.reasonCode,
        workspace,
        decision,
      };
    }

    if (
      options?.requireInstitutionAdmin &&
      !actor.roles.includes('institution_admin')
    ) {
      const decision: AccessDecision = {
        allowed: false,
        reasonCode: 'DENIED_MISSING_ROLE',
        matchedAssignmentIds: [],
        tenantId: actorTenant,
      };
      return {
        allowed: false,
        ok: false,
        status: 403,
        reason: 'forbidden',
        reasonCode: decision.reasonCode,
        workspace,
        decision,
      };
    }
  }

  const grantedDecision: AccessDecision = {
    allowed: true,
    reasonCode:
      mappedWorkspaceKey === 'app'
        ? 'GRANTED_PERSONAL_ACCOUNT'
        : 'GRANTED_SCOPED_ROLE',
    matchedAssignmentIds: [],
    tenantId: workspace === 'institution' ? (session.activeTenantId ?? null) : null,
  };

  return {
    allowed: true,
    ok: true,
    actor,
    session,
    workspace,
    decision: grantedDecision,
  };
}
