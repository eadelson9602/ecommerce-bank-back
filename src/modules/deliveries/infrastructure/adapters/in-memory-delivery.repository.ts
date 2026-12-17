import { Injectable } from '@nestjs/common';
import type { Delivery } from '../../domain/models/delivery.model.js';
import type { DeliveryRepositoryPort } from '../../domain/ports/delivery.repository.port.js';

@Injectable()
export class InMemoryDeliveryRepository implements DeliveryRepositoryPort {
  listByReference(_reference: string): Promise<readonly Delivery[]> {
    return Promise.resolve([]);
  }
}
