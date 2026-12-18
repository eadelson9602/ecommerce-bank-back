import { describe, expect, it } from '@jest/globals';
import type { CheckoutSession } from '../../domain/models/checkout-session.model.js';
import type { CheckoutSessionRepositoryPort } from '../../domain/ports/checkout-session.repository.port.js';
import { SaveCheckoutContactUseCase } from './save-checkout-contact.use-case.js';

const session = {
  id: 's1',
  lines: [],
  productSubtotalInCents: 0,
  guestEmail: 'nueva@example.com',
  addressLine: 'Calle 1',
  city: 'Bogotá',
  region: 'Cundinamarca',
  customerId: null,
  shippingMethod: null,
} satisfies CheckoutSession;

describe('SaveCheckoutContactUseCase', () => {
  it('guarda el correo y enlaza al cliente invitado cuando el puerto está presente', async () => {
    const useCase = new SaveCheckoutContactUseCase(sessions(session), {
      findByEmail: () => Promise.resolve(null),
      findById: () => Promise.resolve(null),
      create: () => Promise.resolve('EMAIL_ALREADY_REGISTERED'),
      upsertGuest: (email) => Promise.resolve({ id: 'c1', email, passwordHash: '' }),
      remove: () => Promise.resolve(),
    });

    await expect(useCase.execute(input())).resolves.toEqual({ ok: true, value: session });
  });

  it('guarda el correo y la dirección sin pedir una cuenta', async () => {
    const useCase = new SaveCheckoutContactUseCase(sessions(session));

    await expect(useCase.execute(input())).resolves.toEqual({ ok: true, value: session });
  });

  it('rechaza un correo o una dirección vacíos', async () => {
    const useCase = new SaveCheckoutContactUseCase(sessions(session));

    await expect(useCase.execute({ ...input(), email: 'sin-arroba' })).resolves.toEqual({
      ok: false,
      error: 'CONTACT_INVALID',
    });
    await expect(useCase.execute({ ...input(), sessionId: undefined })).resolves.toEqual({
      ok: false,
      error: 'CHECKOUT_NOT_FOUND',
    });
  });
});

function input() {
  return {
    sessionId: 's1',
    email: 'Nueva@example.com',
    addressLine: 'Calle 1',
    city: 'Bogotá',
    region: 'Cundinamarca',
  };
}

function sessions(found: CheckoutSession): CheckoutSessionRepositoryPort {
  return {
    create: () => Promise.resolve(found),
    findById: () => Promise.resolve(found),
    upsertLine: () => Promise.resolve(found),
    updateLine: () => Promise.resolve(found),
    removeLine: () => Promise.resolve(found),
    saveContact: () => Promise.resolve(found),
    linkCustomer: () => Promise.resolve(found),
    saveDelivery: () => Promise.resolve(found),
  };
}
