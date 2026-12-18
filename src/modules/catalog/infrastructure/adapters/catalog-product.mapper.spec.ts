import { describe, expect, it } from '@jest/globals';
import { absoluteSrcSet, toCatalogProduct, type ProductRecord } from './catalog-product.mapper.js';

describe('toCatalogProduct', () => {
  it('resta la reserva de la existencia y publica las fotos con el origen local', () => {
    const product = toCatalogProduct(sampleRecord(), 'http://localhost:3001');

    expect(product.availableUnits).toBe(10);
    expect(product.image.src).toBe('http://localhost:3001/media/cafe.webp');
    expect(product.image.webpSrcSet).toBe(
      'http://localhost:3001/media/cafe-480.webp 480w, http://localhost:3001/media/cafe-768.webp 768w',
    );
    expect(product.image.avifSrcSet).toBe('http://localhost:3001/media/cafe-480.avif 480w');
    expect(product.image).toEqual(expect.objectContaining({ width: 1200, height: 900 }));
  });

  it('informa cero unidades cuando el producto no tiene inventario', () => {
    const product = toCatalogProduct(sampleRecord({ inventory: null }), 'http://localhost:3001/');

    expect(product.availableUnits).toBe(0);
    expect(product.image.src).toBe('http://localhost:3001/media/cafe.webp');
  });

  it('conserva una url que ya es absoluta', () => {
    expect(absoluteSrcSet('https://cdn.example/a.webp 480w', 'http://localhost:3001')).toBe(
      'https://cdn.example/a.webp 480w',
    );
  });
});

function sampleRecord(overrides: Partial<ProductRecord> = {}): ProductRecord {
  return {
    id: '01900000-0000-7000-8000-000000000001',
    name: 'Café de origen',
    description: 'Grano tostado',
    priceInCents: 1_850_000,
    imageSrc: '/media/cafe.webp',
    imageSrcSet: '/media/cafe-480.webp 480w, /media/cafe-768.webp 768w',
    imageAvifSrcSet: '/media/cafe-480.avif 480w',
    imageWidth: 1200,
    imageHeight: 900,
    inventory: { onHand: 12, reserved: 2 },
    ...overrides,
  };
}
