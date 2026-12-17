import type { ProductImage } from '../../../catalog/domain/models/product.model.js';

export type CheckoutLine = {
  productId: string;
  name: string;
  unitPriceInCents: number;
  quantity: number;
  availableUnits: number;
  image: ProductImage;
};

export type CheckoutSession = {
  id: string;
  lines: readonly CheckoutLine[];
  productSubtotalInCents: number;
};

export type CheckoutLineError = 'CHECKOUT_NOT_FOUND' | 'PRODUCT_NOT_FOUND' | 'LINE_NOT_FOUND';
