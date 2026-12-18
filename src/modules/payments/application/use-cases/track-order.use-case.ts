import { Inject, Injectable } from '@nestjs/common';
import { Result } from '../../../../common/result/result.js';
import { CHECKOUT_SESSION_REPOSITORY } from '../../../checkout/domain/checkout.tokens.js';
import type { CheckoutSessionRepositoryPort } from '../../../checkout/domain/ports/checkout-session.repository.port.js';
import { hashTrackingToken } from '../../domain/tracking-token.js';
import { CHARGE_REPOSITORY } from '../../domain/payments.tokens.js';
import type {
  ChargeRepositoryPort,
  CheckoutPayment,
  TrackedPayment,
} from '../../domain/ports/charge.repository.port.js';

export type OrderView = {
  reference: string;
  status: CheckoutPayment['status'];
  amountInCents: number;
};

@Injectable()
export class TrackOrderUseCase {
  constructor(
    @Inject(CHARGE_REPOSITORY) private readonly charges: ChargeRepositoryPort,
    @Inject(CHECKOUT_SESSION_REPOSITORY)
    private readonly sessions: CheckoutSessionRepositoryPort,
  ) {}

  list(customerId: string): Promise<OrderView[]> {
    return this.charges.listForCustomer(customerId).then((payments) => payments.map(view));
  }

  async read(input: {
    reference: string;
    token?: string;
    sessionId?: string;
    customerId?: string;
  }): Promise<Result<OrderView, 'NOT_FOUND' | 'FORBIDDEN'>> {
    const payment = await this.charges.findTracked(input.reference);
    if (!payment) return Result.fail('NOT_FOUND');
    if (!(await this.allowed(payment, input))) return Result.fail('FORBIDDEN');
    return Result.ok(view(payment));
  }

  private async allowed(
    payment: TrackedPayment,
    input: { token?: string; sessionId?: string; customerId?: string },
  ): Promise<boolean> {
    if (input.token && payment.trackingTokenHash === hashTrackingToken(input.token)) return true;
    if (input.sessionId && input.sessionId === payment.sessionId) return true;
    if (!input.customerId) return false;
    const session = await this.sessions.findById(payment.sessionId);
    return session?.customerId === input.customerId;
  }
}

function view(payment: CheckoutPayment): OrderView {
  return {
    reference: payment.reference,
    status: payment.status,
    amountInCents: payment.amountInCents,
  };
}
