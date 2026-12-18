import { afterEach, describe, expect, it } from '@jest/globals';
import type { ProductRecord } from './catalog-product.mapper.js';
import { PrismaProductRepository, type CatalogDatabase } from './prisma-product.repository.js';

describe('PrismaProductRepository', () => {
  const previousUrl = process.env.DATABASE_URL;
  const previousAssetBase = process.env.ASSET_BASE_URL;

  afterEach(() => {
    restore('DATABASE_URL', previousUrl);
    restore('ASSET_BASE_URL', previousAssetBase);
  });

  it('lista el stock disponible con las fotos del origen configurado', async () => {
    process.env.DATABASE_URL = 'postgresql://ecommerce:ecommerce@localhost:5432/ecommerce';
    process.env.ASSET_BASE_URL = 'http://127.0.0.1:3001/';
    const repository = new PrismaProductRepository(fakeDatabase([sampleRecord()]));

    const products = await repository.list();

    expect(products[0]).toEqual(
      expect.objectContaining({
        availableUnits: 10,
        image: expect.objectContaining({ src: 'http://127.0.0.1:3001/media/cafe.webp' }),
      }),
    );
  });

  it('devuelve el producto pedido y null si no existe', async () => {
    process.env.DATABASE_URL = 'postgresql://ecommerce:ecommerce@localhost:5432/ecommerce';
    const repository = new PrismaProductRepository(fakeDatabase([sampleRecord()]));

    await expect(repository.findById(sampleRecord().id as string)).resolves.toEqual(
      expect.objectContaining({ name: 'Café de origen' }),
    );
    await expect(repository.findById('01900000-0000-7000-8000-000000000099')).resolves.toBeNull();
  });

  it('exige la url de la base antes de consultar', async () => {
    delete process.env.DATABASE_URL;
    const repository = new PrismaProductRepository(fakeDatabase([]));

    await expect(repository.list()).rejects.toThrow('DATABASE_URL no está configurada');
  });
});

function fakeDatabase(rows: readonly ProductRecord[]): CatalogDatabase {
  const collection = {
    include() {
      return collection;
    },
    orderBy(order: (product: { name: { asc(): unknown } }) => unknown) {
      order({ name: { asc: () => 'name' } });
      return collection;
    },
    all: () => Promise.resolve(rows),
    first: (query: { id: string }) =>
      Promise.resolve(rows.find((row) => row.id === query.id) ?? null),
  };
  return { orm: { public: { Product: collection } } };
}

function sampleRecord(): ProductRecord {
  return {
    id: '01900000-0000-7000-8000-000000000001',
    name: 'Café de origen',
    description: 'Grano tostado',
    priceInCents: 1_850_000,
    imageSrc: '/media/cafe.webp',
    imageSrcSet: '/media/cafe.webp 768w',
    imageAvifSrcSet: '/media/cafe.avif 768w',
    imageWidth: 1200,
    imageHeight: 900,
    inventory: { onHand: 12, reserved: 2 },
  };
}

function restore(key: 'DATABASE_URL' | 'ASSET_BASE_URL', value: string | undefined): void {
  if (value === undefined) delete process.env[key];
  else process.env[key] = value;
}
