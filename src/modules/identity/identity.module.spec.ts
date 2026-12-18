import { describe, expect, it } from '@jest/globals';

import { Test } from '@nestjs/testing';
import { FindCustomerByEmailUseCase } from './application/use-cases/find-customer-by-email.use-case.js';
import { IdentityModule } from './identity.module.js';

describe('IdentityModule', () => {
  it('resuelve la búsqueda de cliente contra el puerto', async () => {
    const moduleRef = await Test.createTestingModule({
      imports: [IdentityModule],
    }).compile();

    const useCase = moduleRef.get(FindCustomerByEmailUseCase);

    await expect(useCase.execute('ada@example.com')).resolves.toEqual({
      ok: true,
      value: null,
    });
  });
});
