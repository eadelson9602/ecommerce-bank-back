import { Module } from '@nestjs/common';
import { GetCheckoutSessionUseCase } from './application/use-cases/get-checkout-session.use-case.js';
import { CHECKOUT_SESSION_REPOSITORY } from './domain/checkout.tokens.js';
import { InMemoryCheckoutSessionRepository } from './infrastructure/adapters/in-memory-checkout-session.repository.js';

@Module({
  providers: [
    InMemoryCheckoutSessionRepository,
    GetCheckoutSessionUseCase,
    {
      provide: CHECKOUT_SESSION_REPOSITORY,
      useExisting: InMemoryCheckoutSessionRepository,
    },
  ],
  exports: [GetCheckoutSessionUseCase, CHECKOUT_SESSION_REPOSITORY],
})
export class CheckoutModule {}
