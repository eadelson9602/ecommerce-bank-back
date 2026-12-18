import { Inject, Injectable } from '@nestjs/common';
import { Result } from '../../../../common/result/result.js';
import { CHECKOUT_SESSION_REPOSITORY } from '../../domain/checkout.tokens.js';
import type { CheckoutSessionRepositoryPort } from '../../domain/ports/checkout-session.repository.port.js';
import { quoteCheckout, type CheckoutQuote, type ShippingMethod } from '../../domain/quote.js';

@Injectable()
export class QuoteCheckoutUseCase {
  constructor(
    @Inject(CHECKOUT_SESSION_REPOSITORY)
    private readonly sessions: CheckoutSessionRepositoryPort,
  ) {}

  async execute(
    sessionId: string | undefined,
  ): Promise<Result<CheckoutQuote, 'CHECKOUT_NOT_FOUND' | 'SHIPPING_REQUIRED'>> {
    if (!sessionId) return Result.fail('CHECKOUT_NOT_FOUND');
    const session = await this.sessions.findById(sessionId);
    if (!session) return Result.fail('CHECKOUT_NOT_FOUND');
    if (!session.shippingMethod) return Result.fail('SHIPPING_REQUIRED');
    return Result.ok(quoteCheckout(session.productSubtotalInCents, session.shippingMethod));
  }

  async save(
    sessionId: string | undefined,
    delivery: {
      addressLine: string;
      city: string;
      region: string;
      shippingMethod: ShippingMethod;
    },
  ): Promise<Result<CheckoutQuote, 'CHECKOUT_NOT_FOUND' | 'DELIVERY_INVALID'>> {
    if (!sessionId) return Result.fail('CHECKOUT_NOT_FOUND');
    if (!delivery.addressLine.trim() || !delivery.city.trim() || !delivery.region.trim()) {
      return Result.fail('DELIVERY_INVALID');
    }
    const saved = await this.sessions.saveDelivery(sessionId, {
      addressLine: delivery.addressLine.trim(),
      city: delivery.city.trim(),
      region: delivery.region.trim(),
      shippingMethod: delivery.shippingMethod,
    });
    if (saved === 'CHECKOUT_NOT_FOUND') return Result.fail(saved);
    return Result.ok(quoteCheckout(saved.productSubtotalInCents, delivery.shippingMethod));
  }
}
