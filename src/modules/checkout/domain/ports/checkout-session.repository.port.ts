import type {
  CheckoutContact,
  CheckoutLineError,
  CheckoutSession,
} from '../models/checkout-session.model.js';
import type { ShippingMethod } from '../quote.js';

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
  saveContact(
    sessionId: string,
    contact: CheckoutContact,
  ): Promise<CheckoutSession | 'CHECKOUT_NOT_FOUND'>;
  linkCustomer(
    sessionId: string,
    customerId: string,
    email: string,
  ): Promise<CheckoutSession | 'CHECKOUT_NOT_FOUND'>;
  saveDelivery(
    sessionId: string,
    delivery: {
      addressLine: string;
      city: string;
      region: string;
      shippingMethod: ShippingMethod;
    },
  ): Promise<CheckoutSession | 'CHECKOUT_NOT_FOUND'>;
}
