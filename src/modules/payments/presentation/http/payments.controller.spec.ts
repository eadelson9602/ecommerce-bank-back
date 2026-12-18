import { describe, expect, it } from '@jest/globals';
import { ServiceUnavailableException } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import { GetPaymentAcceptanceUseCase } from '../../application/use-cases/get-payment-acceptance.use-case.js';
import { PaymentsController } from './payments.controller.js';

describe('PaymentsController', () => {
  it('entrega la llave pública y responde 503 si falta la pasarela', async () => {
    const ready = await controller(() =>
      Promise.resolve({
        ok: true as const,
        value: {
          acceptanceToken: 'acc',
          publicKey: 'pub_test',
          tokenizeUrl: 'https://sandbox.example.test/v1/tokens/cards',
        },
      }),
    );
    await expect(ready.getAcceptance()).resolves.toMatchObject({ publicKey: 'pub_test' });

    const missing = await controller(() =>
      Promise.resolve({ ok: false as const, error: 'GATEWAY_NOT_CONFIGURED' as const }),
    );
    await expect(missing.getAcceptance()).rejects.toBeInstanceOf(ServiceUnavailableException);
  });
});

async function controller(
  execute: GetPaymentAcceptanceUseCase['execute'],
): Promise<PaymentsController> {
  const moduleRef = await Test.createTestingModule({
    controllers: [PaymentsController],
    providers: [{ provide: GetPaymentAcceptanceUseCase, useValue: { execute } }],
  }).compile();
  return moduleRef.get(PaymentsController);
}
