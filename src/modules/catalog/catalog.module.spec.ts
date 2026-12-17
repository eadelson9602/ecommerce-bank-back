import { describe, expect, it } from '@jest/globals';
import { Test } from '@nestjs/testing';
import { GetProductUseCase } from './application/use-cases/get-product.use-case.js';
import { ListProductsUseCase } from './application/use-cases/list-products.use-case.js';
import { PRODUCT_REPOSITORY } from './domain/catalog.tokens.js';
import { CatalogModule } from './catalog.module.js';

describe('CatalogModule', () => {
  it('resuelve los casos de uso contra el puerto de productos', async () => {
    const moduleRef = await Test.createTestingModule({
      imports: [CatalogModule],
    })
      .overrideProvider(PRODUCT_REPOSITORY)
      .useValue({
        list: () => Promise.resolve([]),
        findById: () => Promise.resolve(null),
      })
      .compile();

    const listed = await moduleRef.get(ListProductsUseCase).execute();
    const missing = await moduleRef
      .get(GetProductUseCase)
      .execute('01900000-0000-7000-8000-000000000001');

    expect(listed).toEqual({ ok: true, value: [] });
    expect(missing).toEqual({ ok: false, error: 'not-found' });
  });
});
