import fs from 'node:fs';
import path from 'node:path';
import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import {
  AppShell,
  WorkspaceSessionNavProvider,
  buildRoleAwareWorkspaceNav,
} from '@/components/layout/AppShell';
import { MemoryAuditRepository } from '@/server/audit/memory-audit-repository';
import { setAuditRepositoryForTesting } from '@/server/audit/audit-service';
import { isGuardianSupervisionEnabled } from '@/server/config/env';
import { FirestoreGuardianRepository } from '@/server/guardian/firestore-guardian-repository';
import {
  assertGuardianExcludedFromPrivateData,
  evaluateGuardianAccess,
  revokeGuardianLinkWithAudit,
  setGuardianRepositoryForTesting,
} from '@/server/guardian/guardian-service';
import { MemoryGuardianRepository } from '@/server/guardian/memory-guardian-repository';
import { GuardianRepositoryError } from '@/server/guardian/types';

vi.mock('next/navigation', () => ({
  usePathname: () => '/app',
}));

const ROOT_DIR = process.cwd();

describe('ADR-0008 guardian supervision feature flag & access evaluator', () => {
  const guardianRepo = new MemoryGuardianRepository();
  const auditRepo = new MemoryAuditRepository();
  const originalEnvValue = process.env.ENABLE_GUARDIAN_SUPERVISION;

  beforeEach(() => {
    guardianRepo.clear();
    auditRepo.clear();
    setGuardianRepositoryForTesting(guardianRepo);
    setAuditRepositoryForTesting(auditRepo);
    delete process.env.ENABLE_GUARDIAN_SUPERVISION;
  });

  afterEach(() => {
    setGuardianRepositoryForTesting(null);
    setAuditRepositoryForTesting(null);
    if (originalEnvValue === undefined) {
      delete process.env.ENABLE_GUARDIAN_SUPERVISION;
    } else {
      process.env.ENABLE_GUARDIAN_SUPERVISION = originalEnvValue;
    }
  });

  it('defaults isGuardianSupervisionEnabled() to false and enables only for "true" or "1"', () => {
    expect(isGuardianSupervisionEnabled(undefined)).toBe(false);
    expect(isGuardianSupervisionEnabled('')).toBe(false);
    expect(isGuardianSupervisionEnabled('false')).toBe(false);
    expect(isGuardianSupervisionEnabled('0')).toBe(false);
    expect(isGuardianSupervisionEnabled('yes')).toBe(false);
    expect(isGuardianSupervisionEnabled()).toBe(false);

    process.env.ENABLE_GUARDIAN_SUPERVISION = 'true';
    expect(isGuardianSupervisionEnabled()).toBe(true);

    process.env.ENABLE_GUARDIAN_SUPERVISION = '1';
    expect(isGuardianSupervisionEnabled()).toBe(true);
  });

  it('denies all guardian access with DENIED_FEATURE_DISABLED when feature flag is off', async () => {
    await guardianRepo.createLink({
      id: 'glink-signed-off',
      guardianUserId: 'guardian-1',
      learnerUserId: 'learner-1',
      relationshipType: 'parent',
      jurisdictionCode: 'US',
      ageBandPolicyKey: 'minor_under_13',
      legalReviewSignedOff: true,
      status: 'active',
      consentMethod: 'verified_micro_tx',
      consentVersion: '2026-11',
      consentVerifiedAt: '2026-11-28T00:00:00.000Z',
      visibilityPermissions: {
        viewSummaryProgress: true,
        viewInstitutionalDeadlines: true,
        viewScheduledSessions: true,
        viewOfficialTestResults: true,
        receiveSafetyAlerts: true,
      },
      approvalGates: {
        approvePaidPurchases: true,
        approvePublicSharing: true,
        approveExternalIntegrations: true,
      },
    });

    const decision = await evaluateGuardianAccess({
      guardianUserId: 'guardian-1',
      learnerUserId: 'learner-1',
      checkType: 'visibility',
      permissionKey: 'viewSummaryProgress',
    });

    expect(decision).toEqual({
      allowed: false,
      reasonCode: 'DENIED_FEATURE_DISABLED',
      linkId: null,
    });
  });

  it('denies with DENIED_LEGAL_GATE_PENDING when feature flag is enabled but legalReviewSignedOff is false', async () => {
    await guardianRepo.createLink({
      id: 'glink-unreviewed',
      guardianUserId: 'guardian-2',
      learnerUserId: 'learner-2',
      relationshipType: 'legal_guardian',
      jurisdictionCode: 'IN',
      ageBandPolicyKey: 'class_10_12',
      legalReviewSignedOff: false,
      status: 'active',
      consentMethod: 'parent_email_otp',
      consentVersion: '2026-11',
      consentVerifiedAt: '2026-11-28T00:00:00.000Z',
      visibilityPermissions: {
        viewSummaryProgress: true,
        viewInstitutionalDeadlines: true,
        viewScheduledSessions: false,
        viewOfficialTestResults: true,
        receiveSafetyAlerts: true,
      },
      approvalGates: {
        approvePaidPurchases: true,
        approvePublicSharing: false,
        approveExternalIntegrations: false,
      },
    });

    const decision = await evaluateGuardianAccess(
      {
        guardianUserId: 'guardian-2',
        learnerUserId: 'learner-2',
        checkType: 'visibility',
        permissionKey: 'viewSummaryProgress',
      },
      { featureEnabled: true },
    );

    expect(decision).toEqual({
      allowed: false,
      reasonCode: 'DENIED_LEGAL_GATE_PENDING',
      linkId: 'glink-unreviewed',
    });
  });

  it('enforces explicit granted permissions, approval gates, and inactive/missing link states when enabled + signed off', async () => {
    await guardianRepo.createLink({
      id: 'glink-active',
      guardianUserId: 'guardian-3',
      learnerUserId: 'learner-3',
      relationshipType: 'parent',
      jurisdictionCode: 'GB',
      ageBandPolicyKey: 'age_13_15',
      legalReviewSignedOff: true,
      status: 'active',
      consentMethod: 'id_check',
      consentVersion: '2026-11',
      consentVerifiedAt: '2026-11-28T00:00:00.000Z',
      visibilityPermissions: {
        viewSummaryProgress: true,
        viewInstitutionalDeadlines: true,
        viewScheduledSessions: false,
        viewOfficialTestResults: true,
        receiveSafetyAlerts: true,
      },
      approvalGates: {
        approvePaidPurchases: true,
        approvePublicSharing: false,
        approveExternalIntegrations: false,
      },
    });

    await guardianRepo.createLink({
      id: 'glink-paused',
      guardianUserId: 'guardian-3',
      learnerUserId: 'learner-paused',
      relationshipType: 'parent',
      jurisdictionCode: 'GB',
      ageBandPolicyKey: 'age_13_15',
      legalReviewSignedOff: true,
      status: 'paused',
      consentMethod: 'id_check',
      consentVersion: '2026-11',
      consentVerifiedAt: '2026-11-28T00:00:00.000Z',
      visibilityPermissions: {
        viewSummaryProgress: true,
        viewInstitutionalDeadlines: true,
        viewScheduledSessions: true,
        viewOfficialTestResults: true,
        receiveSafetyAlerts: true,
      },
      approvalGates: {
        approvePaidPurchases: true,
        approvePublicSharing: true,
        approveExternalIntegrations: true,
      },
    });

    expect(
      await evaluateGuardianAccess(
        {
          guardianUserId: 'guardian-3',
          learnerUserId: 'learner-3',
          checkType: 'visibility',
          permissionKey: 'viewSummaryProgress',
        },
        { featureEnabled: true },
      ),
    ).toEqual({
      allowed: true,
      reasonCode: 'GRANTED_GUARDIAN_PERMISSION',
      linkId: 'glink-active',
    });

    expect(
      await evaluateGuardianAccess(
        {
          guardianUserId: 'guardian-3',
          learnerUserId: 'learner-3',
          checkType: 'approval',
          permissionKey: 'approvePaidPurchases',
        },
        { featureEnabled: true },
      ),
    ).toEqual({
      allowed: true,
      reasonCode: 'GRANTED_GUARDIAN_PERMISSION',
      linkId: 'glink-active',
    });

    expect(
      await evaluateGuardianAccess(
        {
          guardianUserId: 'guardian-3',
          learnerUserId: 'learner-3',
          checkType: 'visibility',
          permissionKey: 'viewScheduledSessions',
        },
        { featureEnabled: true },
      ),
    ).toEqual({
      allowed: false,
      reasonCode: 'DENIED_PERMISSION_NOT_GRANTED',
      linkId: 'glink-active',
    });

    expect(
      await evaluateGuardianAccess(
        {
          guardianUserId: 'guardian-3',
          learnerUserId: 'learner-3',
          checkType: 'approval',
          permissionKey: 'approvePublicSharing',
        },
        { featureEnabled: true },
      ),
    ).toEqual({
      allowed: false,
      reasonCode: 'DENIED_PERMISSION_NOT_GRANTED',
      linkId: 'glink-active',
    });

    expect(
      await evaluateGuardianAccess(
        {
          guardianUserId: 'guardian-3',
          learnerUserId: 'learner-paused',
          checkType: 'visibility',
          permissionKey: 'viewSummaryProgress',
        },
        { featureEnabled: true },
      ),
    ).toEqual({
      allowed: false,
      reasonCode: 'DENIED_LINK_INACTIVE',
      linkId: 'glink-paused',
    });

    expect(
      await evaluateGuardianAccess(
        {
          guardianUserId: 'guardian-3',
          learnerUserId: 'learner-unknown',
          checkType: 'visibility',
          permissionKey: 'viewSummaryProgress',
        },
        { featureEnabled: true },
      ),
    ).toEqual({
      allowed: false,
      reasonCode: 'DENIED_NO_ACTIVE_LINK',
      linkId: null,
    });
  });

  it('unconditionally blocks private learner data categories via assertGuardianExcludedFromPrivateData', () => {
    const categories = [
      'private_notes',
      'scratchpads',
      'bookmarks',
      'error_notebook_reflections',
      'unsubmitted_practice_drafts',
    ] as const;

    for (const category of categories) {
      expect(assertGuardianExcludedFromPrivateData(category)).toEqual({
        allowed: false,
        reasonCode: 'DENIED_PRIVATE_LEARNER_DATA',
        linkId: null,
      });
    }
  });

  it('revokes a guardian link and emits a redacted ADR-0010 audit event without PII', async () => {
    await guardianRepo.createLink({
      id: 'glink-revoke-target',
      guardianUserId: 'guardian-9',
      learnerUserId: 'learner-9',
      relationshipType: 'parent',
      jurisdictionCode: 'US',
      ageBandPolicyKey: 'minor_under_13',
      legalReviewSignedOff: true,
      status: 'active',
      consentMethod: 'verified_card',
      consentVersion: '2026-11',
      consentVerifiedAt: '2026-11-28T00:00:00.000Z',
      visibilityPermissions: {
        viewSummaryProgress: true,
        viewInstitutionalDeadlines: false,
        viewScheduledSessions: false,
        viewOfficialTestResults: false,
        receiveSafetyAlerts: true,
      },
      approvalGates: {
        approvePaidPurchases: false,
        approvePublicSharing: false,
        approveExternalIntegrations: false,
      },
    });

    const revoked = await revokeGuardianLinkWithAudit({
      linkId: 'glink-revoke-target',
      actorUserId: 'learner-9',
      reason: 'learner_withdrew_consent',
      requestId: 'req-revoke-1',
    });

    expect(revoked?.status).toBe('revoked');
    expect(revoked?.revokedAt).not.toBeNull();

    const decisionAfterRevoke = await evaluateGuardianAccess(
      {
        guardianUserId: 'guardian-9',
        learnerUserId: 'learner-9',
        checkType: 'visibility',
        permissionKey: 'viewSummaryProgress',
      },
      { featureEnabled: true },
    );
    expect(decisionAfterRevoke.allowed).toBe(false);
    expect(decisionAfterRevoke.reasonCode).toBe('DENIED_LINK_INACTIVE');

    const events = await auditRepo.listRecent(10);
    expect(events).toHaveLength(1);
    expect(events[0]?.eventType).toBe('guardian.link.revoked');
    expect(events[0]?.outcome).toBe('success');
    expect(events[0]?.reasonCode).toBe('GUARDIAN_LINK_REVOKED');
    expect(events[0]?.targetResourceId).toBe('glink-revoke-target');
    expect(JSON.stringify(events[0]?.metadata)).not.toContain('@');
  });

  it('fails closed in FirestoreGuardianRepository when Firebase Admin is unconfigured', async () => {
    const firestoreRepo = new FirestoreGuardianRepository();
    expect(firestoreRepo.isConfigured()).toBe(false);
    await expect(
      firestoreRepo.listLinksForGuardian('guardian-1'),
    ).rejects.toThrowError(GuardianRepositoryError);
  });
});

describe('Role-aware AppShell navigation & Phase 2 exit security boundaries', () => {
  it('builds role-aware navigation items cleanly from session roles and active memberships', () => {
    const learnerOnly = buildRoleAwareWorkspaceNav(
      { roles: ['independent_learner'], memberships: [] },
      '/app',
    );
    expect(learnerOnly.map((item) => item.href)).toEqual([
      '/app',
      '/app/account',
      '/theme',
    ]);
    expect(learnerOnly[0]?.active).toBe(true);

    const multiRole = buildRoleAwareWorkspaceNav(
      {
        roles: ['independent_learner', 'teacher', 'creator', 'platform_admin'],
        memberships: [{ institutionId: 'inst-1', membershipStatus: 'active' }],
      },
      '/institution',
    );
    expect(multiRole.map((item) => item.href)).toEqual([
      '/app',
      '/app/account',
      '/institution',
      '/creator',
      '/admin',
      '/theme',
    ]);
    expect(multiRole.find((i) => i.href === '/institution')?.active).toBe(true);

    // Revoked/inactive membership must not surface /institution even if a stale role label was passed
    const revokedMembership = buildRoleAwareWorkspaceNav({
      roles: ['independent_learner', 'teacher'],
      memberships: [{ institutionId: 'inst-1', membershipStatus: 'revoked' }],
    });
    expect(revokedMembership.map((item) => item.href)).toEqual([
      '/app',
      '/app/account',
      '/theme',
    ]);
  });

  it('hydrates AppShell navigation automatically via WorkspaceSessionNavProvider', () => {
    const html = renderToStaticMarkup(
      createElement(
        WorkspaceSessionNavProvider,
        {
          roles: ['independent_learner', 'creator'],
          memberships: [],
        },
        createElement(
          AppShell,
          { contextLabel: 'Personal Learner', activePath: '/app' },
          'Content',
        ),
      ),
    );

    expect(html).toContain('href="/app"');
    expect(html).toContain('href="/app/account"');
    expect(html).toContain('href="/creator"');
    expect(html).not.toContain('href="/institution"');
    expect(html).not.toContain('href="/admin"');
  });

  it('retains default-deny firestore.rules and ACCEPTED ADR-0007..0010 records at Phase 2 exit', () => {
    const rules = fs.readFileSync(path.join(ROOT_DIR, 'firestore.rules'), 'utf8');
    expect(rules).toContain('allow read, write: if false;');
    expect(rules).not.toMatch(/allow\s+(read|write)\s*:\s*if\s+true/);

    const accountPage = fs.readFileSync(
      path.join(ROOT_DIR, 'src/app/(app)/app/account/page.tsx'),
      'utf8',
    );
    expect(accountPage).toContain('isGuardianSupervisionEnabled');
    expect(accountPage).toContain('DISABLED (Pending Legal Gate — ADR-0008)');

    const phase2Adrs = [
      'docs/architecture/adr/ADR-0007-tenant-model-and-scoped-role-inheritance.md',
      'docs/architecture/adr/ADR-0008-parent-guardian-relationship-consent-and-age-access.md',
      'docs/architecture/adr/ADR-0009-central-entitlement-evaluation-contract.md',
      'docs/architecture/adr/ADR-0010-audit-log-retention-and-pii-redaction.md',
    ];
    for (const adrPath of phase2Adrs) {
      const content = fs.readFileSync(path.join(ROOT_DIR, adrPath), 'utf8');
      expect(content).toMatch(/\*\*Status:\*\*\s*ACCEPTED/);
    }
  });
});
