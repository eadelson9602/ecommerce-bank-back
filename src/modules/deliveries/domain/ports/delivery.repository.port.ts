import type { Delivery } from '../models/delivery.model.js';

export interface DeliveryRepositoryPort {
  listByReference(reference: string): Promise<readonly Delivery[]>;
}
