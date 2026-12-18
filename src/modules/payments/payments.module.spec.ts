import { describe, expect, it } from '@jest/globals';

import { Test } from '@nestjs/testing';
import { GetPaymentAcceptanceUseCase } from './application/use-cases/get-payment-acceptance.use-case.js';
import { PaymentsModule } from './payments.module.js';

const GATEWAY_KEYS = [
  'CARD_GATEWAY_BASE_URL',
  'CARD_GATEWAY_PUBLIC_KEY',
  'CARD_GATEWAY_PRIVATE_KEY',
  'CARD_GATEWAY_INTEGRITY_SECRET',
] as const;

describe('PaymentsModule', () => {
  it('devuelve el fallo de dominio cuando la pasarela no está configurada', async () => {
    const previous = new Map(GATEWAY_KEYS.map((key) => [key, process.env[key]]));
    for (const key of GATEWAY_KEYS) delete process.env[key];
    try {
      const moduleRef = await Test.createTestingModule({
        imports: [PaymentsModule],
      }).compile();
      const useCase = moduleRef.get(GetPaymentAcceptanceUseCase);

      await expect(useCase.execute()).resolves.toEqual({
        ok: false,
        error: 'GATEWAY_NOT_CONFIGURED',
      });
    } finally {
      for (const key of GATEWAY_KEYS) {
        const value = previous.get(key);
        if (value === undefined) delete process.env[key];
        else process.env[key] = value;
      }
    }
  });
});
