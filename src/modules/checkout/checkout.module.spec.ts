import { describe, expect, it } from '@jest/globals';

import { Test } from '@nestjs/testing';
import { GetCheckoutSessionUseCase } from './application/use-cases/get-checkout-session.use-case.js';
import { CheckoutModule } from './checkout.module.js';

describe('CheckoutModule', () => {
  it('responde que la sesión no existe cuando el puerto no la tiene', async () => {
    const moduleRef = await Test.createTestingModule({
      imports: [CheckoutModule],
    }).compile();

    const useCase = moduleRef.get(GetCheckoutSessionUseCase);

    await expect(useCase.execute('ausente')).resolves.toEqual({
      ok: false,
      error: 'CHECKOUT_NOT_FOUND',
    });
  });
});
