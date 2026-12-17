import { Injectable } from '@nestjs/common';
import type { CheckoutSession } from '../../domain/models/checkout-session.model.js';
import type { CheckoutSessionRepositoryPort } from '../../domain/ports/checkout-session.repository.port.js';

@Injectable()
export class InMemoryCheckoutSessionRepository implements CheckoutSessionRepositoryPort {
  findById(_id: string): Promise<CheckoutSession | null> {
    return Promise.resolve(null);
  }
}
