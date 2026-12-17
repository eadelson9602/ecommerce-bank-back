import { Inject, Injectable } from '@nestjs/common';
import { Result } from '../../../../common/result/result.js';
import { CHECKOUT_SESSION_REPOSITORY } from '../../domain/checkout.tokens.js';
import type {
  CheckoutLineError,
  CheckoutSession,
} from '../../domain/models/checkout-session.model.js';
import type { CheckoutSessionRepositoryPort } from '../../domain/ports/checkout-session.repository.port.js';
import { parseQuantity } from '../../domain/quantity.js';

export type LineChange = 'upsert' | 'update' | 'remove';

@Injectable()
export class ChangeCheckoutLineUseCase {
  constructor(
    @Inject(CHECKOUT_SESSION_REPOSITORY)
    private readonly sessions: CheckoutSessionRepositoryPort,
  ) {}

  async execute(input: {
    sessionId: string | undefined;
    productId: string;
    quantity?: number;
    change: LineChange;
  }): Promise<Result<CheckoutSession, CheckoutLineError | 'QUANTITY_OUT_OF_RANGE'>> {
    if (!input.sessionId) return Result.fail('CHECKOUT_NOT_FOUND');
    if (input.change === 'remove') {
      return this.finish(await this.sessions.removeLine(input.sessionId, input.productId));
    }
    const quantity = parseQuantity(input.quantity ?? 0);
    if (!quantity.ok) return quantity;
    const saved =
      input.change === 'upsert'
        ? await this.sessions.upsertLine(input.sessionId, input.productId, quantity.value)
        : await this.sessions.updateLine(input.sessionId, input.productId, quantity.value);
    return this.finish(saved);
  }

  private finish(
    saved: CheckoutSession | CheckoutLineError,
  ): Result<CheckoutSession, CheckoutLineError> {
    if (typeof saved === 'string') return Result.fail(saved);
    return Result.ok(saved);
  }
}
