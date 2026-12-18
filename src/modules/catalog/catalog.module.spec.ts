import { describe, expect, it } from '@jest/globals';

import { Test } from '@nestjs/testing';
import { CatalogModule } from './catalog.module.js';
import { ListProductsUseCase } from './application/use-cases/list-products.use-case.js';

describe('CatalogModule', () => {
  it('resuelve el caso de uso contra el puerto de productos', async () => {
    const moduleRef = await Test.createTestingModule({
      imports: [CatalogModule],
    }).compile();

    const useCase = moduleRef.get(ListProductsUseCase);
    const result = await useCase.execute();

    expect(result).toEqual({ ok: true, value: [] });
  });
});
