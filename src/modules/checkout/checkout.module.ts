import { Module } from '@nestjs/common';
import { IdentityModule } from '../identity/identity.module.js';
import { ChangeCheckoutLineUseCase } from './application/use-cases/change-checkout-line.use-case.js';
import { CreateCheckoutSessionUseCase } from './application/use-cases/create-checkout-session.use-case.js';
import { GetCheckoutSessionUseCase } from './application/use-cases/get-checkout-session.use-case.js';
import { LinkCheckoutCustomerUseCase } from './application/use-cases/link-checkout-customer.use-case.js';
import { QuoteCheckoutUseCase } from './application/use-cases/quote-checkout.use-case.js';
import { SaveCheckoutContactUseCase } from './application/use-cases/save-checkout-contact.use-case.js';
import { CHECKOUT_SESSION_REPOSITORY } from './domain/checkout.tokens.js';
import { PrismaCheckoutSessionRepository } from './infrastructure/adapters/prisma-checkout-session.repository.js';
import { CheckoutContactController } from './presentation/http/checkout-contact.controller.js';
import { CheckoutDeliveryController } from './presentation/http/checkout-delivery.controller.js';
import { CheckoutSessionsController } from './presentation/http/checkout-sessions.controller.js';

@Module({
  imports: [IdentityModule],
  controllers: [CheckoutSessionsController, CheckoutContactController, CheckoutDeliveryController],
  providers: [
    PrismaCheckoutSessionRepository,
    CreateCheckoutSessionUseCase,
    GetCheckoutSessionUseCase,
    ChangeCheckoutLineUseCase,
    SaveCheckoutContactUseCase,
    LinkCheckoutCustomerUseCase,
    QuoteCheckoutUseCase,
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
