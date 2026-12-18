import { describe, expect, it } from '@jest/globals';
import type { CheckoutSession } from '../../domain/models/checkout-session.model.js';
import type { CheckoutSessionRepositoryPort } from '../../domain/ports/checkout-session.repository.port.js';
import { ChangeCheckoutLineUseCase } from './change-checkout-line.use-case.js';

const session: CheckoutSession = {
  id: 's1',
  lines: [],
  productSubtotalInCents: 0,
  guestEmail: null,
  addressLine: null,
  city: null,
  region: null,
  customerId: null,
  shippingMethod: null,
};

describe('ChangeCheckoutLineUseCase', () => {
  it('rechaza una cantidad fuera de rango sin tocar el repositorio', async () => {
    const useCase = new ChangeCheckoutLineUseCase(repository(session));

    await expect(
      useCase.execute({ sessionId: 's1', productId: 'p1', quantity: 11, change: 'upsert' }),
    ).resolves.toEqual({ ok: false, error: 'QUANTITY_OUT_OF_RANGE' });
  });

  it('pide la sesión cuando la cookie no viene', async () => {
    const useCase = new ChangeCheckoutLineUseCase(repository(session));

    await expect(
      useCase.execute({ sessionId: undefined, productId: 'p1', change: 'remove' }),
    ).resolves.toEqual({ ok: false, error: 'CHECKOUT_NOT_FOUND' });
  });

  it('guarda la línea cuando la cantidad es válida', async () => {
    const useCase = new ChangeCheckoutLineUseCase(repository(session));

    await expect(
      useCase.execute({ sessionId: 's1', productId: 'p1', quantity: 2, change: 'update' }),
    ).resolves.toEqual({ ok: true, value: session });
  });
});

function repository(found: CheckoutSession): CheckoutSessionRepositoryPort {
  return {
    create: () => Promise.resolve(found),
    findById: () => Promise.resolve(found),
    upsertLine: () => Promise.resolve(found),
    updateLine: () => Promise.resolve(found),
    removeLine: () => Promise.resolve('LINE_NOT_FOUND'),
    saveContact: () => Promise.resolve(found),
    linkCustomer: () => Promise.resolve(found),
    saveDelivery: () => Promise.resolve(found),
  };
}
