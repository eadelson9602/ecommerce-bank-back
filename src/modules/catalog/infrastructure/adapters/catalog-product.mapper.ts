import type { Product } from '../../domain/models/product.model.js';

export type ProductStock = {
  onHand: number;
  reserved: number;
};

export type ProductRecord = {
  id: unknown;
  name: string;
  description: string;
  priceInCents: number;
  imageSrc: string;
  imageSrcSet: string;
  imageAvifSrcSet: string;
  imageWidth: number;
  imageHeight: number;
  inventory: ProductStock | null;
};

export function toCatalogProduct(row: ProductRecord, assetBase: string): Product {
  return {
    id: String(row.id),
    name: row.name,
    description: row.description,
    priceInCents: row.priceInCents,
    availableUnits: availableUnits(row.inventory),
    image: {
      src: absoluteUrl(row.imageSrc, assetBase),
      webpSrcSet: absoluteSrcSet(row.imageSrcSet, assetBase),
      avifSrcSet: absoluteSrcSet(row.imageAvifSrcSet, assetBase),
      width: row.imageWidth,
      height: row.imageHeight,
    },
  };
}

export function absoluteSrcSet(srcSet: string, assetBase: string): string {
  return srcSet
    .split(',')
    .map((part) => absoluteCandidate(part, assetBase))
    .join(', ');
}

function availableUnits(inventory: ProductStock | null): number {
  if (!inventory) return 0;
  return inventory.onHand - inventory.reserved;
}

function absoluteCandidate(part: string, assetBase: string): string {
  const [url, descriptor] = part.trim().split(/\s+/);
  const absolute = absoluteUrl(url ?? '', assetBase);
  return descriptor ? `${absolute} ${descriptor}` : absolute;
}

function absoluteUrl(path: string, assetBase: string): string {
  if (path.startsWith('http://') || path.startsWith('https://')) return path;
  return `${assetBase.replace(/\/$/, '')}${path}`;
}
