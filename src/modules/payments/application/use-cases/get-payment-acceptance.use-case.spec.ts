import { describe, expect, it } from '@jest/globals';

import { GetPaymentAcceptanceUseCase } from './get-payment-acceptance.use-case.js';
import type { CardGatewayPort } from '../../domain/ports/card-gateway.port.js';

describe('GetPaymentAcceptanceUseCase', () => {
  it('devuelve el token de aceptación y la url pública', async () => {
    process.env.CARD_GATEWAY_PUBLIC_KEY = 'pub_test';
    process.env.CARD_GATEWAY_PRIVATE_KEY = 'prv_secreta';
    process.env.CARD_GATEWAY_BASE_URL = 'https://sandbox.example.test';
    const useCase = new GetPaymentAcceptanceUseCase(gateway({ token: 'acc-1' }));

    const result = await useCase.execute();
    expect(JSON.stringify(result)).not.toContain('prv_secreta');
    expect(result).toEqual({
      ok: true,
      value: {
        acceptanceToken: 'acc-1',
        publicKey: 'pub_test',
        tokenizeUrl: 'https://sandbox.example.test/v1/tokens/cards',
      },
    });
    delete process.env.CARD_GATEWAY_PUBLIC_KEY;
    delete process.env.CARD_GATEWAY_PRIVATE_KEY;
    delete process.env.CARD_GATEWAY_BASE_URL;
  });

  it('deja salir un fallo que no es de configuración', async () => {
    const useCase = new GetPaymentAcceptanceUseCase(
      gateway({ error: new Error('pasarela caída') }),
    );

    await expect(useCase.execute()).rejects.toThrow('pasarela caída');
  });
});

function gateway(options: { token?: string; error?: Error }): CardGatewayPort {
  const failure = options.error ?? new Error('no usado');
  return {
    isConfigured: () => true,
    getAcceptanceToken: () =>
      options.token ? Promise.resolve(options.token) : Promise.reject(failure),
    createCharge: () => Promise.reject(failure),
    findTransaction: () => Promise.reject(failure),
  };
}
