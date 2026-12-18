import { describe, expect, it } from '@jest/globals';

import { GetCheckoutSessionUseCase } from './get-checkout-session.use-case.js';
import type { CheckoutSessionRepositoryPort } from '../../domain/ports/checkout-session.repository.port.js';

describe('GetCheckoutSessionUseCase', () => {
  it('devuelve la sesión cuando el puerto la encuentra', async () => {
    const sessions: CheckoutSessionRepositoryPort = {
      findById: () => Promise.resolve({ id: 's-1', lines: [{ productId: 'p-1', quantity: 2 }] }),
    };
    const useCase = new GetCheckoutSessionUseCase(sessions);

    await expect(useCase.execute('s-1')).resolves.toEqual({
      ok: true,
      value: { id: 's-1', lines: [{ productId: 'p-1', quantity: 2 }] },
    });
  });
});
