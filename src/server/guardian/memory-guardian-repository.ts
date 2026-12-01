import 'server-only';
import {
  GuardianRepositoryError,
  assertValidGuardianId,
  type CreateGuardianLinkInput,
  type GuardianLink,
  type GuardianLinkStatus,
  type GuardianRepository,
} from './types';

export class MemoryGuardianRepository implements GuardianRepository {
  readonly providerName = 'memory';
  private readonly links = new Map<string, GuardianLink>();
  private sequence = 0;

  isConfigured(): boolean {
    return true;
  }

  clear(): void {
    this.links.clear();
    this.sequence = 0;
  }

  async createLink(input: CreateGuardianLinkInput): Promise<GuardianLink> {
    const guardianUserId = assertValidGuardianId(
      input.guardianUserId,
      'guardianUserId',
    );
    const learnerUserId = assertValidGuardianId(
      input.learnerUserId,
      'learnerUserId',
    );

    if (guardianUserId === learnerUserId) {
      throw new GuardianRepositoryError(
        'INVALID_GUARDIAN_INPUT',
        'Guardian and learner must be distinct universal accounts.',
      );
    }

    const jurisdictionCode = input.jurisdictionCode.trim();
    const ageBandPolicyKey = input.ageBandPolicyKey.trim();
    const consentMethod = input.consentMethod.trim();
    const consentVersion = input.consentVersion.trim();

    if (
      jurisdictionCode.length === 0 ||
      ageBandPolicyKey.length === 0 ||
      consentMethod.length === 0 ||
      consentVersion.length === 0
    ) {
      throw new GuardianRepositoryError(
        'INVALID_GUARDIAN_INPUT',
        'Guardian link requires jurisdiction, policy key, consent method, and version.',
      );
    }

    this.sequence += 1;
    const id = input.id
      ? assertValidGuardianId(input.id, 'linkId')
      : `glink-${this.sequence}`;

    const nowIso = new Date().toISOString();
    const record: GuardianLink = {
      id,
      schemaVersion: 1,
      guardianUserId,
      learnerUserId,
      relationshipType: input.relationshipType,
      jurisdictionCode,
      ageBandPolicyKey,
      legalReviewSignedOff: input.legalReviewSignedOff,
      status: input.status,
      consentMethod,
      consentVersion,
      consentVerifiedAt: input.consentVerifiedAt,
      visibilityPermissions: { ...input.visibilityPermissions },
      approvalGates: { ...input.approvalGates },
      createdAt: nowIso,
      updatedAt: nowIso,
      revokedAt: input.status === 'revoked' ? nowIso : null,
    };

    this.links.set(id, record);
    return record;
  }

  async listLinksForGuardian(guardianUserId: string): Promise<GuardianLink[]> {
    const safeGuardianId = assertValidGuardianId(
      guardianUserId,
      'guardianUserId',
    );
    return Array.from(this.links.values()).filter(
      (link) => link.guardianUserId === safeGuardianId,
    );
  }

  async listLinksForLearner(learnerUserId: string): Promise<GuardianLink[]> {
    const safeLearnerId = assertValidGuardianId(learnerUserId, 'learnerUserId');
    return Array.from(this.links.values()).filter(
      (link) => link.learnerUserId === safeLearnerId,
    );
  }

  async updateLinkStatus(
    linkId: string,
    status: GuardianLinkStatus,
    actorUserId: string,
    nowIso: string,
  ): Promise<GuardianLink | null> {
    const safeLinkId = assertValidGuardianId(linkId, 'linkId');
    assertValidGuardianId(actorUserId, 'actorUserId');

    const existing = this.links.get(safeLinkId);
    if (!existing) {
      return null;
    }

    const updated: GuardianLink = {
      ...existing,
      status,
      updatedAt: nowIso,
      revokedAt: status === 'revoked' ? nowIso : existing.revokedAt,
    };

    this.links.set(safeLinkId, updated);
    return updated;
  }
}
