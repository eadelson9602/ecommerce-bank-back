import type { ProductImage } from '../../../catalog/domain/models/product.model.js';
import type { CheckoutLine, CheckoutSession } from '../../domain/models/checkout-session.model.js';
import type { ShippingMethod } from '../../domain/quote.js';

export type CheckoutLineRecord = {
  productId: unknown;
  quantity: number;
  product: {
    name: string;
    priceInCents: number;
    imageSrc: string;
    imageSrcSet: string;
    imageAvifSrcSet: string;
    imageWidth: number;
    imageHeight: number;
    inventory: { onHand: number; reserved: number } | null;
  };
};

export type CheckoutSessionRecord = {
  id: unknown;
  lines: readonly CheckoutLineRecord[];
  guestEmail?: string | null;
  addressLine?: string | null;
  city?: string | null;
  region?: string | null;
  customerId?: unknown;
  shippingMethod?: string | null;
};

export function toCheckoutSession(row: CheckoutSessionRecord, assetBase: string): CheckoutSession {
  const lines = row.lines.map((line) => toLine(line, assetBase));
  return {
    id: String(row.id),
    lines,
    productSubtotalInCents: lines.reduce(
      (sum, line) => sum + line.unitPriceInCents * line.quantity,
      0,
    ),
    guestEmail: row.guestEmail ?? null,
    addressLine: row.addressLine ?? null,
    city: row.city ?? null,
    region: row.region ?? null,
    customerId: typeof row.customerId === 'string' ? row.customerId : null,
    shippingMethod: shippingMethodOf(row.shippingMethod),
  };
}

export function emptyCheckoutSession(id: string): CheckoutSession {
  return {
    id,
    lines: [],
    productSubtotalInCents: 0,
    guestEmail: null,
    addressLine: null,
    city: null,
    region: null,
    customerId: null,
    shippingMethod: null,
  };
}

function shippingMethodOf(value: string | null | undefined): ShippingMethod | null {
  if (value === 'URBAN' || value === 'NATIONAL' || value === 'EXPRESS') return value;
  return null;
}

function toLine(line: CheckoutLineRecord, assetBase: string): CheckoutLine {
  const onHand = line.product.inventory?.onHand ?? 0;
  const reserved = line.product.inventory?.reserved ?? 0;
  return {
    productId: String(line.productId),
    name: line.product.name,
    unitPriceInCents: line.product.priceInCents,
    quantity: line.quantity,
    availableUnits: onHand - reserved,
    image: imageOf(line, assetBase),
  };
}

function imageOf(line: CheckoutLineRecord, assetBase: string): ProductImage {
  return {
    src: absoluteUrl(line.product.imageSrc, assetBase),
    webpSrcSet: absoluteSrcSet(line.product.imageSrcSet, assetBase),
    avifSrcSet: absoluteSrcSet(line.product.imageAvifSrcSet, assetBase),
    width: line.product.imageWidth,
    height: line.product.imageHeight,
  };
}

function absoluteSrcSet(srcSet: string, assetBase: string): string {
  return srcSet
    .split(',')
    .map((part) => {
      const [url, descriptor] = part.trim().split(/\s+/);
      const absolute = absoluteUrl(url ?? '', assetBase);
      return descriptor ? `${absolute} ${descriptor}` : absolute;
    })
    .join(', ');
}

function absoluteUrl(path: string, assetBase: string): string {
  if (path.startsWith('http://') || path.startsWith('https://')) return path;
  return `${assetBase.replace(/\/$/, '')}${path}`;
}
