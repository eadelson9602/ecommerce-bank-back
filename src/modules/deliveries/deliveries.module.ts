import { Module } from '@nestjs/common';
import { CheckoutModule } from '../checkout/checkout.module.js';
import { IdentityModule } from '../identity/identity.module.js';
import { PaymentsModule } from '../payments/payments.module.js';
import { ListDeliveriesByReferenceUseCase } from './application/use-cases/list-deliveries-by-reference.use-case.js';
import { DELIVERY_REPOSITORY } from './domain/deliveries.tokens.js';
import { PrismaDeliveryRepository } from './infrastructure/adapters/prisma-delivery.repository.js';
import { DeliveriesController } from './presentation/http/deliveries.controller.js';
import { OrdersController } from './presentation/http/orders.controller.js';

@Module({
  imports: [CheckoutModule, PaymentsModule, IdentityModule],
  controllers: [OrdersController, DeliveriesController],
  providers: [
    PrismaDeliveryRepository,
    ListDeliveriesByReferenceUseCase,
    { provide: DELIVERY_REPOSITORY, useExisting: PrismaDeliveryRepository },
  ],
  exports: [ListDeliveriesByReferenceUseCase, DELIVERY_REPOSITORY],
})
export class DeliveriesModule {}
