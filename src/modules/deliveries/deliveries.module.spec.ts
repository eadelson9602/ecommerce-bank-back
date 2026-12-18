import { describe, expect, it } from '@jest/globals';

import { Test } from '@nestjs/testing';
import { ListDeliveriesByReferenceUseCase } from './application/use-cases/list-deliveries-by-reference.use-case.js';
import { DeliveriesModule } from './deliveries.module.js';

describe('DeliveriesModule', () => {
  it('resuelve el listado de entregas contra el puerto', async () => {
    const moduleRef = await Test.createTestingModule({
      imports: [DeliveriesModule],
    }).compile();

    const useCase = moduleRef.get(ListDeliveriesByReferenceUseCase);

    await expect(useCase.execute('ref-1')).resolves.toEqual({
      ok: true,
      value: [],
    });
  });
});
