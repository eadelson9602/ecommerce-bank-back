import { Inject, Injectable } from '@nestjs/common';
import { Result } from '../../../../common/result/result.js';
import { CUSTOMER_REPOSITORY } from '../../domain/identity.tokens.js';
import type { Customer } from '../../domain/models/customer.model.js';
import type { CustomerRepositoryPort } from '../../domain/ports/customer.repository.port.js';

@Injectable()
export class FindCustomerByEmailUseCase {
  constructor(
    @Inject(CUSTOMER_REPOSITORY)
    private readonly customers: CustomerRepositoryPort,
  ) {}

  async execute(email: string): Promise<Result<Customer | null, never>> {
    return Result.ok(await this.customers.findByEmail(email));
  }
}
