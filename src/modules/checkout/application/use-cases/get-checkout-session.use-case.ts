import { Inject, Injectable } from '@nestjs/common';
import { Result } from '../../../../common/result/result.js';
import { CHECKOUT_SESSION_REPOSITORY } from '../../domain/checkout.tokens.js';
import type { CheckoutSession } from '../../domain/models/checkout-session.model.js';
import type { CheckoutSessionRepositoryPort } from '../../domain/ports/checkout-session.repository.port.js';

export type GetCheckoutSessionError = 'CHECKOUT_NOT_FOUND';

@Injectable()
export class GetCheckoutSessionUseCase {
  constructor(
    @Inject(CHECKOUT_SESSION_REPOSITORY)
    private readonly sessions: CheckoutSessionRepositoryPort,
  ) {}

  async execute(id: string): Promise<Result<CheckoutSession, GetCheckoutSessionError>> {
    if (!id) return Result.fail('CHECKOUT_NOT_FOUND');
    const session = await this.sessions.findById(id);
    if (!session) {
      return Result.fail('CHECKOUT_NOT_FOUND');
    }
    return Result.ok(session);
  }
}
