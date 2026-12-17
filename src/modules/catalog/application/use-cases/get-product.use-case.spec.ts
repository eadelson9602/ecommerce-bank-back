import { describe, expect, it, jest } from '@jest/globals';
import { GetProductUseCase } from './get-product.use-case.js';
import type { Product } from '../../domain/models/product.model.js';
import type { ProductRepositoryPort } from '../../domain/ports/product.repository.port.js';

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

describe('GetProductUseCase', () => {
  it('entrega el producto que el repositorio encuentra', async () => {
    const useCase = new GetProductUseCase(repository(product));

    await expect(useCase.execute(product.id)).resolves.toEqual({ ok: true, value: product });
  });

  it('avisa cuando el producto no existe', async () => {
    const useCase = new GetProductUseCase(repository(null));

    await expect(useCase.execute(product.id)).resolves.toEqual({ ok: false, error: 'not-found' });
  });
});

function repository(found: Product | null): ProductRepositoryPort {
  return {
    list: jest.fn(() => Promise.resolve([])),
    findById: jest.fn(() => Promise.resolve(found)),
  };
}
