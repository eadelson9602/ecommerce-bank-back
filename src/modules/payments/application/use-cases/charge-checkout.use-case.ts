import { Inject, Injectable } from '@nestjs/common';
import { randomUUID } from 'node:crypto';
import { Result } from '../../../../common/result/result.js';
import { CHECKOUT_SESSION_REPOSITORY } from '../../../checkout/domain/checkout.tokens.js';
import type { CheckoutSessionRepositoryPort } from '../../../checkout/domain/ports/checkout-session.repository.port.js';
import { quoteCheckout } from '../../../checkout/domain/quote.js';
import { CardGatewayNotConfiguredError } from '../../domain/errors/card-gateway-not-configured.error.js';
import type { GatewayTransaction } from '../../domain/models/gateway-transaction.model.js';
import type {
  ChargeRepositoryPort,
  CheckoutPayment,
  SessionPayment,
} from '../../domain/ports/charge.repository.port.js';
import type { CardGatewayPort } from '../../domain/ports/card-gateway.port.js';
import { CARD_GATEWAY, CHARGE_REPOSITORY } from '../../domain/payments.tokens.js';

export type ChargeError =
  | 'CHECKOUT_NOT_FOUND'
  | 'DELIVERY_REQUIRED'
  | 'OUT_OF_STOCK'
  | 'GATEWAY_NOT_CONFIGURED'
  | 'GATEWAY_REJECTED';

@Injectable()
export class ChargeCheckoutUseCase {
  constructor(
    @Inject(CHECKOUT_SESSION_REPOSITORY)
    private readonly sessions: CheckoutSessionRepositoryPort,
    @Inject(CHARGE_REPOSITORY) private readonly charges: ChargeRepositoryPort,
    @Inject(CARD_GATEWAY) private readonly gateway: CardGatewayPort,
  ) {}

  async execute(input: {
    sessionId?: string;
    idempotencyKey: string;
    cardToken: string;
    acceptanceToken: string;
  }): Promise<Result<CheckoutPayment, ChargeError>> {
    if (!input.sessionId) return Result.fail('CHECKOUT_NOT_FOUND');
    const existing = await this.charges.findByIdempotencyKey(input.idempotencyKey);
    if (existing) return Result.ok(existing);
    if (!this.gateway.isConfigured()) return Result.fail('GATEWAY_NOT_CONFIGURED');
    const session = await this.sessions.findById(input.sessionId);
    if (!session) return Result.fail('CHECKOUT_NOT_FOUND');
    if (!session.shippingMethod || !session.guestEmail || session.lines.length === 0) {
      return Result.fail('DELIVERY_REQUIRED');
    }
    const quote = quoteCheckout(session.productSubtotalInCents, session.shippingMethod);
    const reserved = await this.charges.reserve({
      sessionId: session.id,
      idempotencyKey: input.idempotencyKey,
      reference: randomUUID(),
      amountInCents: quote.totalInCents,
      customerEmail: session.guestEmail,
      lines: session.lines.map((line) => ({ productId: line.productId, quantity: line.quantity })),
    });
    if (typeof reserved === 'string') return Result.fail(reserved);
    return this.charge(reserved, session.guestEmail, input.cardToken, input.acceptanceToken);
  }

  async read(
    sessionId: string | undefined,
    reference: string,
  ): Promise<Result<CheckoutPayment, 'CHECKOUT_NOT_FOUND'>> {
    if (!sessionId) return Result.fail('CHECKOUT_NOT_FOUND');
    const payment = await this.charges.findByReference(reference, sessionId);
    if (!payment) return Result.fail('CHECKOUT_NOT_FOUND');
    return Result.ok(await this.refresh(payment));
  }

  async readLatest(sessionId: string | undefined): Promise<Result<SessionPayment | null, never>> {
    if (!sessionId || !this.charges.findLatestBySession) return Result.ok(null);
    const payment = await this.charges.findLatestBySession(sessionId);
    if (!payment) return Result.ok(null);
    const refreshed = await this.refresh(payment);
    return Result.ok({ ...refreshed, productId: payment.productId });
  }

  private async charge(
    reserved: CheckoutPayment,
    customerEmail: string,
    cardToken: string,
    acceptanceToken: string,
  ): Promise<Result<CheckoutPayment, ChargeError>> {
    try {
      const gateway = await this.gateway.createCharge({
        reference: reserved.reference,
        amountInCents: reserved.amountInCents,
        currency: 'COP',
        customerEmail,
        cardToken,
        acceptanceToken,
        installments: 1,
      });
      await this.charges.attach(reserved.reference, gateway.id);
      return Result.ok(this.view(reserved, gateway));
    } catch (error) {
      await this.charges.release(reserved.reference);
      if (error instanceof CardGatewayNotConfiguredError) return Result.fail(error.code);
      return Result.fail('GATEWAY_REJECTED');
    }
  }

  private async refresh(payment: CheckoutPayment): Promise<CheckoutPayment> {
    if (payment.status !== 'PENDING' || !payment.gatewayTransactionId) return payment;
    if (!this.gateway.isConfigured()) return payment;
    try {
      const fresh = await this.gateway.findTransaction(payment.gatewayTransactionId);
      if (!fresh || fresh.status === 'PENDING') return fresh ? this.view(payment, fresh) : payment;
      const settled = await this.charges.settle(payment.reference, fresh.status);
      if (typeof settled === 'string') return this.view(payment, fresh);
      return { ...settled, threeDsHtml: fresh.threeDsHtml ?? null };
    } catch (error) {
      if (error instanceof Error) return payment;
      throw error;
    }
  }

  private view(reserved: CheckoutPayment, gateway: GatewayTransaction): CheckoutPayment {
    return {
      ...reserved,
      status: gateway.status,
      gatewayTransactionId: gateway.id,
      threeDsHtml: gateway.threeDsHtml ?? null,
    };
  }
}
