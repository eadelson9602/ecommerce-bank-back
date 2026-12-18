import type { GatewayTransaction } from '../models/gateway-transaction.model.js';

export type CheckoutPayment = {
  reference: string;
  status: GatewayTransaction['status'];
  amountInCents: number;
  gatewayTransactionId: string | null;
  threeDsHtml?: string | null;
  trackingToken?: string | null;
};

export type TrackedPayment = CheckoutPayment & {
  sessionId: string;
  trackingTokenHash: string | null;
};

export type ReserveCharge = {
  sessionId: string;
  idempotencyKey: string;
  reference: string;
  amountInCents: number;
  customerEmail: string;
  lines: readonly { productId: string; quantity: number }[];
};

export type SessionPayment = CheckoutPayment & {
  productId: string | null;
};

export interface ChargeRepositoryPort {
  findByIdempotencyKey(key: string): Promise<CheckoutPayment | null>;
  findByReference(reference: string, sessionId: string): Promise<CheckoutPayment | null>;
  findLatestBySession?(sessionId: string): Promise<SessionPayment | null>;
  reserve(input: ReserveCharge): Promise<CheckoutPayment | 'OUT_OF_STOCK' | 'CHECKOUT_NOT_FOUND'>;
  attach(reference: string, gatewayTransactionId: string): Promise<void>;
  release(reference: string): Promise<void>;
  releaseExpired?(now?: Date): Promise<number>;
  settle(
    reference: string,
    status: GatewayTransaction['status'],
  ): Promise<CheckoutPayment | 'NOT_FOUND'>;
  listPending(): Promise<CheckoutPayment[]>;
  listForCustomer(customerId: string): Promise<CheckoutPayment[]>;
  findTracked(reference: string): Promise<TrackedPayment | null>;
}
