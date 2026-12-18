import { describe, expect, it } from '@jest/globals';

import { Test } from '@nestjs/testing';
import { GetPaymentAcceptanceUseCase } from './application/use-cases/get-payment-acceptance.use-case.js';
import { PaymentsModule } from './payments.module.js';

describe('PaymentsModule', () => {
  it('devuelve el fallo de dominio cuando la pasarela no está configurada', async () => {
    const moduleRef = await Test.createTestingModule({
      imports: [PaymentsModule],
    }).compile();

    const useCase = moduleRef.get(GetPaymentAcceptanceUseCase);

    await expect(useCase.execute()).resolves.toEqual({
      ok: false,
      error: 'GATEWAY_NOT_CONFIGURED',
    });
  });
});
