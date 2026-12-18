import { Module } from '@nestjs/common';
import { CheckoutModule } from '../checkout/checkout.module.js';
import { ChargeCheckoutUseCase } from './application/use-cases/charge-checkout.use-case.js';
import { GetPaymentAcceptanceUseCase } from './application/use-cases/get-payment-acceptance.use-case.js';
import { ReceiveCardEventUseCase } from './application/use-cases/receive-card-event.use-case.js';
import { TrackOrderUseCase } from './application/use-cases/track-order.use-case.js';
import { CARD_GATEWAY, CHARGE_REPOSITORY } from './domain/payments.tokens.js';
import { PrismaChargeRepository } from './infrastructure/adapters/prisma-charge.repository.js';
import { PaymentReconciler } from './infrastructure/payment-reconciler.js';
import { SandboxCardGateway } from './infrastructure/adapters/sandbox-card-gateway.js';
import { CardEventsController } from './presentation/http/card-events.controller.js';
import { CheckoutPaymentsController } from './presentation/http/checkout-payments.controller.js';
import { PaymentsController } from './presentation/http/payments.controller.js';

@Module({
  imports: [CheckoutModule],
  controllers: [PaymentsController, CheckoutPaymentsController, CardEventsController],
  providers: [
    SandboxCardGateway,
    PrismaChargeRepository,
    PaymentReconciler,
    GetPaymentAcceptanceUseCase,
    ChargeCheckoutUseCase,
    ReceiveCardEventUseCase,
    TrackOrderUseCase,
    { provide: CARD_GATEWAY, useExisting: SandboxCardGateway },
    { provide: CHARGE_REPOSITORY, useExisting: PrismaChargeRepository },
  ],
  exports: [GetPaymentAcceptanceUseCase, TrackOrderUseCase, CARD_GATEWAY],
})
export class PaymentsModule {}
