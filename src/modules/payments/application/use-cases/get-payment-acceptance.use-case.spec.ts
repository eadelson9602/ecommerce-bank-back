import { describe, expect, it } from '@jest/globals';

import { GetPaymentAcceptanceUseCase } from './get-payment-acceptance.use-case.js';
import type { CardGatewayPort } from '../../domain/ports/card-gateway.port.js';

describe('GetPaymentAcceptanceUseCase', () => {
  it('devuelve el token de aceptación', async () => {
    const useCase = new GetPaymentAcceptanceUseCase(gateway({ token: 'acc-1' }));

    await expect(useCase.execute()).resolves.toEqual({ ok: true, value: 'acc-1' });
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
    getAcceptanceToken: () =>
      options.token ? Promise.resolve(options.token) : Promise.reject(failure),
    createCharge: () => Promise.reject(failure),
    findTransaction: () => Promise.reject(failure),
  };
}
