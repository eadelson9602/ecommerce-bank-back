import { describe, expect, it } from '@jest/globals';
import type { Customer } from '../../../identity/domain/models/customer.model.js';
import type { CustomerRepositoryPort } from '../../../identity/domain/ports/customer.repository.port.js';
import type { CheckoutSession } from '../../domain/models/checkout-session.model.js';
import type { CheckoutSessionRepositoryPort } from '../../domain/ports/checkout-session.repository.port.js';
import { LinkCheckoutCustomerUseCase } from './link-checkout-customer.use-case.js';

const customer: Customer = { id: 'c1', email: 'ada@example.com', passwordHash: 'hash' };
const session = { id: 's1', customerId: 'c1' } as CheckoutSession;

describe('LinkCheckoutCustomerUseCase', () => {
  it('liga el carrito o pide la sesión y la cuenta', async () => {
    const linked = new LinkCheckoutCustomerUseCase(sessions(session), customers(customer));
    await expect(linked.execute(undefined, 'c1')).resolves.toEqual({
      ok: false,
      error: 'CHECKOUT_NOT_FOUND',
    });
    await expect(linked.execute('s1', 'c1')).resolves.toEqual({ ok: true, value: session });

    const anonymous = new LinkCheckoutCustomerUseCase(sessions(session), customers(null));
    await expect(anonymous.execute('s1', 'c1')).resolves.toEqual({
      ok: false,
      error: 'UNAUTHENTICATED',
    });
    const missing = new LinkCheckoutCustomerUseCase(
      sessions('CHECKOUT_NOT_FOUND'),
      customers(customer),
    );
    await expect(missing.execute('s1', 'c1')).resolves.toEqual({
      ok: false,
      error: 'CHECKOUT_NOT_FOUND',
    });
  });
});

function sessions(saved: CheckoutSession | 'CHECKOUT_NOT_FOUND'): CheckoutSessionRepositoryPort {
  return {
    create: () => Promise.resolve(session),
    findById: () => Promise.resolve(session),
    upsertLine: () => Promise.resolve(saved),
    updateLine: () => Promise.resolve(saved),
    removeLine: () => Promise.resolve(saved),
    saveContact: () => Promise.resolve(saved),
    linkCustomer: () => Promise.resolve(saved),
    saveDelivery: () => Promise.resolve(saved),
  };
}

function customers(found: Customer | null): CustomerRepositoryPort {
  return {
    findByEmail: () => Promise.resolve(found),
    findById: () => Promise.resolve(found),
    create: () => Promise.resolve('EMAIL_ALREADY_REGISTERED'),
    remove: () => Promise.resolve(),
  };
}
