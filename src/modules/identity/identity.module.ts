import { Module } from '@nestjs/common';
import { FindCustomerByEmailUseCase } from './application/use-cases/find-customer-by-email.use-case.js';
import { CUSTOMER_REPOSITORY } from './domain/identity.tokens.js';
import { InMemoryCustomerRepository } from './infrastructure/adapters/in-memory-customer.repository.js';

@Module({
  providers: [
    InMemoryCustomerRepository,
    FindCustomerByEmailUseCase,
    { provide: CUSTOMER_REPOSITORY, useExisting: InMemoryCustomerRepository },
  ],
  exports: [FindCustomerByEmailUseCase, CUSTOMER_REPOSITORY],
})
export class IdentityModule {}
