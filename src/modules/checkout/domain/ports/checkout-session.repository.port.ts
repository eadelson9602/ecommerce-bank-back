import type { CheckoutLineError, CheckoutSession } from '../models/checkout-session.model.js';

export interface CheckoutSessionRepositoryPort {
  create(): Promise<CheckoutSession>;
  findById(id: string): Promise<CheckoutSession | null>;
  upsertLine(
    sessionId: string,
    productId: string,
    quantity: number,
  ): Promise<CheckoutSession | CheckoutLineError>;
  updateLine(
    sessionId: string,
    productId: string,
    quantity: number,
  ): Promise<CheckoutSession | CheckoutLineError>;
  removeLine(sessionId: string, productId: string): Promise<CheckoutSession | CheckoutLineError>;
}
