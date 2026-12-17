import { Inject, Injectable } from '@nestjs/common';
import { Result } from '../../../../common/result/result.js';
import { CUSTOMER_REPOSITORY, CUSTOMER_SESSION_REPOSITORY } from '../../domain/identity.tokens.js';
import type { CustomerProfile } from '../../domain/models/customer.model.js';
import type { CustomerRepositoryPort } from '../../domain/ports/customer.repository.port.js';
import type { CustomerSessionRepositoryPort } from '../../domain/ports/customer-session.repository.port.js';
import { hashToken } from '../session-token.js';

@Injectable()
export class CurrentCustomerUseCase {
  constructor(
    @Inject(CUSTOMER_SESSION_REPOSITORY)
    private readonly sessions: CustomerSessionRepositoryPort,
    @Inject(CUSTOMER_REPOSITORY) private readonly customers: CustomerRepositoryPort,
  ) {}

  async execute(rawToken: string | undefined): Promise<Result<CustomerProfile, 'UNAUTHENTICATED'>> {
    if (!rawToken) return Result.fail('UNAUTHENTICATED');
    const customerId = await this.sessions.findCustomerId(hashToken(rawToken), new Date());
    if (!customerId) return Result.fail('UNAUTHENTICATED');
    const customer = await this.customers.findById(customerId);
    if (!customer) return Result.fail('UNAUTHENTICATED');
    return Result.ok({ id: customer.id, email: customer.email });
  }
}
