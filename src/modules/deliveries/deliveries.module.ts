import { Module } from '@nestjs/common';
import { ListDeliveriesByReferenceUseCase } from './application/use-cases/list-deliveries-by-reference.use-case.js';
import { DELIVERY_REPOSITORY } from './domain/deliveries.tokens.js';
import { InMemoryDeliveryRepository } from './infrastructure/adapters/in-memory-delivery.repository.js';

@Module({
  providers: [
    InMemoryDeliveryRepository,
    ListDeliveriesByReferenceUseCase,
    { provide: DELIVERY_REPOSITORY, useExisting: InMemoryDeliveryRepository },
  ],
  exports: [ListDeliveriesByReferenceUseCase, DELIVERY_REPOSITORY],
})
export class DeliveriesModule {}
