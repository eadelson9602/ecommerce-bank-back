import { describe, expect, it } from '@jest/globals';
import type { CustomerRepositoryPort } from '../../../identity/domain/ports/customer.repository.port.js';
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
  it('pide login cuando el correo ya tiene cuenta', async () => {
    const useCase = new SaveCheckoutContactUseCase(sessions(session), customers(true));

    await expect(useCase.execute(input())).resolves.toEqual({
      ok: false,
      error: 'EMAIL_ALREADY_REGISTERED',
    });
  });

  it('guarda la dirección de un correo nuevo', async () => {
    const useCase = new SaveCheckoutContactUseCase(sessions(session), customers(false));

    await expect(useCase.execute(input())).resolves.toEqual({ ok: true, value: session });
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

function customers(exists: boolean): CustomerRepositoryPort {
  const customer = { id: 'c1', email: 'nueva@example.com', passwordHash: 'hash' };
  return {
    findByEmail: () => Promise.resolve(exists ? customer : null),
    findById: () => Promise.resolve(exists ? customer : null),
    create: () => Promise.resolve(customer),
  };
}
