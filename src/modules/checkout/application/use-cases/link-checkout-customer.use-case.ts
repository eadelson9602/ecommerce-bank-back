import { Inject, Injectable } from '@nestjs/common';
import { Result } from '../../../../common/result/result.js';
import { CUSTOMER_REPOSITORY } from '../../../identity/domain/identity.tokens.js';
import type { CustomerRepositoryPort } from '../../../identity/domain/ports/customer.repository.port.js';
import { CHECKOUT_SESSION_REPOSITORY } from '../../domain/checkout.tokens.js';
import type { CheckoutSession } from '../../domain/models/checkout-session.model.js';
import type { CheckoutSessionRepositoryPort } from '../../domain/ports/checkout-session.repository.port.js';

@Injectable()
export class LinkCheckoutCustomerUseCase {
  constructor(
    @Inject(CHECKOUT_SESSION_REPOSITORY)
    private readonly sessions: CheckoutSessionRepositoryPort,
    @Inject(CUSTOMER_REPOSITORY) private readonly customers: CustomerRepositoryPort,
  ) {}

  async execute(
    sessionId: string | undefined,
    customerId: string,
  ): Promise<Result<CheckoutSession, 'CHECKOUT_NOT_FOUND' | 'UNAUTHENTICATED'>> {
    if (!sessionId) return Result.fail('CHECKOUT_NOT_FOUND');
    const customer = await this.customers.findById(customerId);
    if (!customer) return Result.fail('UNAUTHENTICATED');
    const saved = await this.sessions.linkCustomer(sessionId, customer.id, customer.email);
    if (saved === 'CHECKOUT_NOT_FOUND') return Result.fail(saved);
    return Result.ok(saved);
  }
}
