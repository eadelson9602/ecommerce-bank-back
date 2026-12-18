import type { ProductImage } from '../../../catalog/domain/models/product.model.js';
import type { ShippingMethod } from '../quote.js';

export type CheckoutLine = {
  productId: string;
  name: string;
  unitPriceInCents: number;
  quantity: number;
  availableUnits: number;
  image: ProductImage;
};

export type CheckoutContact = {
  guestEmail: string;
  addressLine: string;
  city: string;
  region: string;
  customerId?: string | null;
};

export type CheckoutSession = {
  id: string;
  lines: readonly CheckoutLine[];
  productSubtotalInCents: number;
  guestEmail: string | null;
  addressLine: string | null;
  city: string | null;
  region: string | null;
  customerId: string | null;
  shippingMethod: ShippingMethod | null;
};

export type CheckoutLineError =
  'CHECKOUT_NOT_FOUND' | 'PRODUCT_NOT_FOUND' | 'LINE_NOT_FOUND' | 'OUT_OF_STOCK';
