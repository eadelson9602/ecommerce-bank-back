import { Module } from '@nestjs/common';
import { GetPaymentAcceptanceUseCase } from './application/use-cases/get-payment-acceptance.use-case.js';
import { CARD_GATEWAY } from './domain/payments.tokens.js';
import { SandboxCardGateway } from './infrastructure/adapters/sandbox-card-gateway.js';
import { PaymentsController } from './presentation/http/payments.controller.js';

@Module({
  controllers: [PaymentsController],
  providers: [
    SandboxCardGateway,
    GetPaymentAcceptanceUseCase,
    { provide: CARD_GATEWAY, useExisting: SandboxCardGateway },
  ],
  exports: [GetPaymentAcceptanceUseCase, CARD_GATEWAY],
})
export class PaymentsModule {}
