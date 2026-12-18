import { afterEach, describe, expect, it } from '@jest/globals';
import { Test } from '@nestjs/testing';
import { ListDeliveriesByReferenceUseCase } from './application/use-cases/list-deliveries-by-reference.use-case.js';
import { DeliveriesModule } from './deliveries.module.js';

describe('DeliveriesModule', () => {
  const previousUrl = process.env.DATABASE_URL;

  afterEach(() => {
    if (previousUrl === undefined) delete process.env.DATABASE_URL;
    else process.env.DATABASE_URL = previousUrl;
  });

  it('resuelve el listado de entregas contra el puerto de Prisma', async () => {
    delete process.env.DATABASE_URL;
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
