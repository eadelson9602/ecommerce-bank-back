import { Module } from '@nestjs/common';
import { CheckoutModule } from '../checkout/checkout.module.js';
import { ChargeCheckoutUseCase } from './application/use-cases/charge-checkout.use-case.js';
import { GetPaymentAcceptanceUseCase } from './application/use-cases/get-payment-acceptance.use-case.js';
import { CARD_GATEWAY, CHARGE_REPOSITORY } from './domain/payments.tokens.js';
import { PrismaChargeRepository } from './infrastructure/adapters/prisma-charge.repository.js';
import { SandboxCardGateway } from './infrastructure/adapters/sandbox-card-gateway.js';
import { CheckoutPaymentsController } from './presentation/http/checkout-payments.controller.js';
import { PaymentsController } from './presentation/http/payments.controller.js';

@Module({
  imports: [CheckoutModule],
  controllers: [PaymentsController, CheckoutPaymentsController],
  providers: [
    SandboxCardGateway,
    PrismaChargeRepository,
    GetPaymentAcceptanceUseCase,
    ChargeCheckoutUseCase,
    { provide: CARD_GATEWAY, useExisting: SandboxCardGateway },
    { provide: CHARGE_REPOSITORY, useExisting: PrismaChargeRepository },
  ],
  exports: [GetPaymentAcceptanceUseCase, CARD_GATEWAY],
})
export class PaymentsModule {}
