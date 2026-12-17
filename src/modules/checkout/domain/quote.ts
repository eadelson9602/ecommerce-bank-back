export type ShippingMethod = 'URBAN' | 'NATIONAL' | 'EXPRESS';

export const BASE_FEE_IN_CENTS = 290_000;
export const FREE_SHIPPING_FROM_IN_CENTS = 18_000_000;

const SHIPPING_IN_CENTS: Record<ShippingMethod, number> = {
  URBAN: 990_000,
  NATIONAL: 1_690_000,
  EXPRESS: 2_490_000,
};

export type CheckoutQuote = {
  productSubtotalInCents: number;
  baseFeeInCents: number;
  shippingInCents: number;
  totalInCents: number;
  shippingMethod: ShippingMethod;
};

export function quoteCheckout(
  productSubtotalInCents: number,
  shippingMethod: ShippingMethod,
): CheckoutQuote {
  const shippingInCents = shippingFee(productSubtotalInCents, shippingMethod);
  return {
    productSubtotalInCents,
    baseFeeInCents: BASE_FEE_IN_CENTS,
    shippingInCents,
    totalInCents: productSubtotalInCents + BASE_FEE_IN_CENTS + shippingInCents,
    shippingMethod,
  };
}

function shippingFee(subtotal: number, method: ShippingMethod): number {
  if (method !== 'EXPRESS' && subtotal >= FREE_SHIPPING_FROM_IN_CENTS) return 0;
  return SHIPPING_IN_CENTS[method];
}
