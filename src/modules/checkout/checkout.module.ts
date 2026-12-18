import { Module } from '@nestjs/common';
import { ChangeCheckoutLineUseCase } from './application/use-cases/change-checkout-line.use-case.js';
import { CreateCheckoutSessionUseCase } from './application/use-cases/create-checkout-session.use-case.js';
import { GetCheckoutSessionUseCase } from './application/use-cases/get-checkout-session.use-case.js';
import { CHECKOUT_SESSION_REPOSITORY } from './domain/checkout.tokens.js';
import { PrismaCheckoutSessionRepository } from './infrastructure/adapters/prisma-checkout-session.repository.js';
import { CheckoutSessionsController } from './presentation/http/checkout-sessions.controller.js';

@Module({
  controllers: [CheckoutSessionsController],
  providers: [
    PrismaCheckoutSessionRepository,
    CreateCheckoutSessionUseCase,
    GetCheckoutSessionUseCase,
    ChangeCheckoutLineUseCase,
    { provide: CHECKOUT_SESSION_REPOSITORY, useExisting: PrismaCheckoutSessionRepository },
  ],
  exports: [
    CreateCheckoutSessionUseCase,
    GetCheckoutSessionUseCase,
    ChangeCheckoutLineUseCase,
    CHECKOUT_SESSION_REPOSITORY,
  ],
})
export class CheckoutModule {}
