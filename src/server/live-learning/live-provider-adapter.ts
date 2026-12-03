import 'server-only';
import {
  LiveLearningError,
  type LiveProviderKind,
} from './types';

export interface ProvisionLiveRoomInput {
  readonly sessionId: string;
  readonly title: string;
  readonly scheduledStartAt: string;
  readonly scheduledEndAt: string;
  readonly maxParticipants: number | null;
  readonly institutionId: string | null;
}

export interface ProvisionLiveRoomResult {
  readonly providerKind: LiveProviderKind;
  readonly externalRoomId: string;
  readonly joinUrl: string;
}

export interface EndLiveRoomInput {
  readonly sessionId: string;
  readonly externalRoomId: string;
}

export interface EndLiveRoomResult {
  readonly ended: boolean;
  readonly endedAt: string;
}

export interface LiveProviderAdapter {
  readonly providerKind: LiveProviderKind;
  isConfigured(): boolean;
  provisionRoom(input: ProvisionLiveRoomInput): Promise<ProvisionLiveRoomResult>;
  endRoom(input: EndLiveRoomInput): Promise<EndLiveRoomResult>;
}

/**
 * Default fail-closed LiveProviderAdapter.
 * Rejects provider-managed room provisioning until an external video/meeting
 * provider (LiveKit, Zoom, Google Meet, Jitsi, etc.) is configured and approved.
 */
export class UnconfiguredLiveProviderAdapter implements LiveProviderAdapter {
  readonly providerKind: LiveProviderKind = 'unconfigured';

  isConfigured(): boolean {
    return false;
  }

  async provisionRoom(
    _input: ProvisionLiveRoomInput,
  ): Promise<ProvisionLiveRoomResult> {
    throw new LiveLearningError(
      'LIVE_PROVIDER_NOT_CONFIGURED',
      'Live video provider is not configured. Provider-managed sessions fail closed until credentials and readiness review are configured.',
    );
  }

  async endRoom(_input: EndLiveRoomInput): Promise<EndLiveRoomResult> {
    throw new LiveLearningError(
      'LIVE_PROVIDER_NOT_CONFIGURED',
      'Live video provider is not configured.',
    );
  }
}

export interface TestLiveProviderOptions {
  shouldFailProvision?: boolean;
  provisionErrorMessage?: string;
  shouldFailEndRoom?: boolean;
  endRoomErrorMessage?: string;
}

/**
 * Deterministic in-memory test adapter for unit and integration tests only.
 */
export class TestLiveProviderAdapter implements LiveProviderAdapter {
  readonly providerKind: LiveProviderKind = 'test_adapter';
  private options: TestLiveProviderOptions;
  public provisionedCalls: ProvisionLiveRoomInput[] = [];
  public endedCalls: EndLiveRoomInput[] = [];

  constructor(options: TestLiveProviderOptions = {}) {
    this.options = { ...options };
  }

  setOptions(options: TestLiveProviderOptions): void {
    this.options = { ...this.options, ...options };
  }

  reset(): void {
    this.provisionedCalls = [];
    this.endedCalls = [];
    this.options = {};
  }

  isConfigured(): boolean {
    return true;
  }

  async provisionRoom(
    input: ProvisionLiveRoomInput,
  ): Promise<ProvisionLiveRoomResult> {
    this.provisionedCalls.push({ ...input });
    if (this.options.shouldFailProvision) {
      throw new LiveLearningError(
        'LIVE_PROVIDER_NOT_CONFIGURED',
        this.options.provisionErrorMessage ??
          'Test live room provisioning failed.',
      );
    }
    const externalRoomId = `room_${input.sessionId}`;
    return {
      providerKind: this.providerKind,
      externalRoomId,
      joinUrl: `https://live.studybuddy.example/rooms/${externalRoomId}`,
    };
  }

  async endRoom(input: EndLiveRoomInput): Promise<EndLiveRoomResult> {
    this.endedCalls.push({ ...input });
    if (this.options.shouldFailEndRoom) {
      throw new LiveLearningError(
        'LIVE_PROVIDER_NOT_CONFIGURED',
        this.options.endRoomErrorMessage ?? 'Test live room shutdown failed.',
      );
    }
    return {
      ended: true,
      endedAt: new Date().toISOString(),
    };
  }
}
