import { Module } from '@nestjs/common';
import { IdentityModule } from '../identity/identity.module.js';
import { PaymentsModule } from '../payments/payments.module.js';
import { ListDeliveriesByReferenceUseCase } from './application/use-cases/list-deliveries-by-reference.use-case.js';
import { DELIVERY_REPOSITORY } from './domain/deliveries.tokens.js';
import { InMemoryDeliveryRepository } from './infrastructure/adapters/in-memory-delivery.repository.js';
import { OrdersController } from './presentation/http/orders.controller.js';

@Module({
  imports: [PaymentsModule, IdentityModule],
  controllers: [OrdersController],
  providers: [
    InMemoryDeliveryRepository,
    ListDeliveriesByReferenceUseCase,
    { provide: DELIVERY_REPOSITORY, useExisting: InMemoryDeliveryRepository },
  ],
  exports: [ListDeliveriesByReferenceUseCase, DELIVERY_REPOSITORY],
})
export class DeliveriesModule {}
