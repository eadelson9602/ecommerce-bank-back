import { describe, expect, it } from '@jest/globals';
import { Test } from '@nestjs/testing';
import { FindCustomerByEmailUseCase } from './application/use-cases/find-customer-by-email.use-case.js';
import { CUSTOMER_REPOSITORY } from './domain/identity.tokens.js';
import { IdentityModule } from './identity.module.js';

describe('IdentityModule', () => {
  it('resuelve la búsqueda de cliente contra el puerto', async () => {
    const moduleRef = await Test.createTestingModule({
      imports: [IdentityModule],
    })
      .overrideProvider(CUSTOMER_REPOSITORY)
      .useValue({
        findByEmail: () => Promise.resolve(null),
        findById: () => Promise.resolve(null),
        create: () => Promise.resolve('EMAIL_ALREADY_REGISTERED'),
        remove: () => Promise.resolve(),
      })
      .compile();

    await expect(
      moduleRef.get(FindCustomerByEmailUseCase).execute('ada@example.com'),
    ).resolves.toEqual({
      ok: true,
      value: null,
    });
  });
});
