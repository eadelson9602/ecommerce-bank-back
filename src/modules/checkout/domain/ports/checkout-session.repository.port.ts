import type { CheckoutSession } from '../models/checkout-session.model.js';

export interface CheckoutSessionRepositoryPort {
  findById(id: string): Promise<CheckoutSession | null>;
}
