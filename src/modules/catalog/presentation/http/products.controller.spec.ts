import { describe, expect, it, jest } from '@jest/globals';
import { NotFoundException } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import { GetProductUseCase } from '../../application/use-cases/get-product.use-case.js';
import { ListProductsUseCase } from '../../application/use-cases/list-products.use-case.js';
import type { Product } from '../../domain/models/product.model.js';
import { ProductsController } from './products.controller.js';

const product: Product = {
  id: '01900000-0000-7000-8000-000000000001',
  name: 'Café de origen',
  description: 'Grano tostado',
  priceInCents: 1_850_000,
  availableUnits: 10,
  image: {
    src: 'http://localhost:3001/media/cafe.webp',
    webpSrcSet: 'http://localhost:3001/media/cafe.webp 768w',
    avifSrcSet: 'http://localhost:3001/media/cafe.avif 768w',
    width: 1200,
    height: 900,
  },
};

describe('ProductsController', () => {
  it('publica el listado que calcula el caso de uso', async () => {
    const controller = await controllerWith({
      list: () => Promise.resolve({ ok: true as const, value: [product] }),
      find: () => Promise.resolve({ ok: false as const, error: 'not-found' as const }),
    });

    await expect(controller.list()).resolves.toEqual([product]);

    const empty = await controllerWith({
      list: () => Promise.resolve({ ok: false as const, error: 'unavailable' as const }),
      find: () => Promise.resolve({ ok: false as const, error: 'not-found' as const }),
    });
    await expect(empty.list()).resolves.toEqual([]);
  });

  it('entrega la ficha cuando el producto existe', async () => {
    const controller = await controllerWith({
      list: () => Promise.resolve({ ok: true as const, value: [] }),
      find: () => Promise.resolve({ ok: true as const, value: product }),
    });

    await expect(controller.findOne(product.id)).resolves.toEqual(product);
  });

  it('traduce un producto ausente a 404', async () => {
    const controller = await controllerWith({
      list: () => Promise.resolve({ ok: true as const, value: [] }),
      find: () => Promise.resolve({ ok: false as const, error: 'not-found' as const }),
    });

    await expect(controller.findOne(product.id)).rejects.toBeInstanceOf(NotFoundException);
  });
});

async function controllerWith(handlers: {
  list: ListProductsUseCase['execute'];
  find: GetProductUseCase['execute'];
}): Promise<ProductsController> {
  const moduleRef = await Test.createTestingModule({
    controllers: [ProductsController],
    providers: [
      { provide: ListProductsUseCase, useValue: { execute: jest.fn(handlers.list) } },
      { provide: GetProductUseCase, useValue: { execute: jest.fn(handlers.find) } },
    ],
  }).compile();
  return moduleRef.get(ProductsController);
}
