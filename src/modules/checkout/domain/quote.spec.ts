import { describe, expect, it } from '@jest/globals';
import { quoteCheckout } from './quote.js';

describe('quoteCheckout', () => {
  it('cobra base y envío cuando el subtotal no llega al umbral', () => {
    expect(quoteCheckout(13_300_000, 'URBAN')).toEqual({
      productSubtotalInCents: 13_300_000,
      baseFeeInCents: 290_000,
      shippingInCents: 990_000,
      totalInCents: 14_580_000,
      shippingMethod: 'URBAN',
    });
    expect(quoteCheckout(13_300_000, 'NATIONAL').shippingInCents).toBe(1_690_000);
    expect(quoteCheckout(13_300_000, 'EXPRESS').shippingInCents).toBe(2_490_000);
  });

  it('deja gratis el urbano y el nacional, y siempre cobra el express', () => {
    expect(quoteCheckout(18_000_000, 'URBAN').shippingInCents).toBe(0);
    expect(quoteCheckout(18_000_000, 'NATIONAL').shippingInCents).toBe(0);
    expect(quoteCheckout(20_000_000, 'EXPRESS').shippingInCents).toBe(2_490_000);
  });
});
