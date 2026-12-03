import 'server-only';
import {
  CommerceRepositoryError,
  PaymentGatewayProviderKind,
} from './types';

export interface CapturePaymentInput {
  readonly orderId: string;
  readonly amountMinorUnits: number;
  readonly currencyCode: string;
  readonly idempotencyKey: string;
  readonly paymentMethodNonce?: string | null;
}

export interface CapturePaymentResult {
  readonly success: boolean;
  readonly gatewayTransactionId: string;
  readonly capturedAt: string;
}

export interface GatewayRefundInput {
  readonly orderId: string;
  readonly gatewayTransactionId: string;
  readonly refundAmountMinorUnits: number;
  readonly currencyCode: string;
  readonly idempotencyKey: string;
  readonly reason: string;
}

export interface GatewayRefundResult {
  readonly success: boolean;
  readonly refundTransactionId: string;
  readonly refundedAt: string;
}

export interface PaymentGatewayAdapter {
  readonly providerKind: PaymentGatewayProviderKind;
  isConfigured(): boolean;
  capturePayment(input: CapturePaymentInput): Promise<CapturePaymentResult>;
  issueRefund(input: GatewayRefundInput): Promise<GatewayRefundResult>;
}

export class UnconfiguredPaymentGatewayAdapter implements PaymentGatewayAdapter {
  readonly providerKind: PaymentGatewayProviderKind = 'unconfigured';

  isConfigured(): boolean {
    return false;
  }

  async capturePayment(_input: CapturePaymentInput): Promise<CapturePaymentResult> {
    throw new CommerceRepositoryError(
      'PAYMENT_GATEWAY_NOT_CONFIGURED',
      'Payment gateway is not configured. Live transactions fail closed until credentials are configured.',
    );
  }

  async issueRefund(_input: GatewayRefundInput): Promise<GatewayRefundResult> {
    throw new CommerceRepositoryError(
      'PAYMENT_GATEWAY_NOT_CONFIGURED',
      'Payment gateway is not configured. Refunds fail closed until credentials are configured.',
    );
  }
}

export interface TestPaymentGatewayOptions {
  shouldFailCapture?: boolean;
  captureErrorMessage?: string;
  shouldFailRefund?: boolean;
  refundErrorMessage?: string;
}

export class TestPaymentGatewayAdapter implements PaymentGatewayAdapter {
  readonly providerKind: PaymentGatewayProviderKind = 'test_adapter';
  private options: TestPaymentGatewayOptions;
  public capturedCalls: CapturePaymentInput[] = [];
  public refundCalls: GatewayRefundInput[] = [];

  constructor(options: TestPaymentGatewayOptions = {}) {
    this.options = { ...options };
  }

  setOptions(options: TestPaymentGatewayOptions): void {
    this.options = { ...this.options, ...options };
  }

  isConfigured(): boolean {
    return true;
  }

  async capturePayment(input: CapturePaymentInput): Promise<CapturePaymentResult> {
    this.capturedCalls.push({ ...input });
    if (this.options.shouldFailCapture) {
      throw new CommerceRepositoryError(
        'PAYMENT_FAILED',
        this.options.captureErrorMessage ?? 'Test payment capture declined.',
      );
    }
    return {
      success: true,
      gatewayTransactionId: `test_txn_${input.idempotencyKey}`,
      capturedAt: new Date().toISOString(),
    };
  }

  async issueRefund(input: GatewayRefundInput): Promise<GatewayRefundResult> {
    this.refundCalls.push({ ...input });
    if (this.options.shouldFailRefund) {
      throw new CommerceRepositoryError(
        'PAYMENT_FAILED',
        this.options.refundErrorMessage ?? 'Test refund processing failed.',
      );
    }
    return {
      success: true,
      refundTransactionId: `test_ref_${input.idempotencyKey}`,
      refundedAt: new Date().toISOString(),
    };
  }
}
