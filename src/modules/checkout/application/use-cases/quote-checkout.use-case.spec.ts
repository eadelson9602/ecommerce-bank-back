import { describe, expect, it } from '@jest/globals';
import type { CheckoutSession } from '../../domain/models/checkout-session.model.js';
import type { CheckoutSessionRepositoryPort } from '../../domain/ports/checkout-session.repository.port.js';
import { QuoteCheckoutUseCase } from './quote-checkout.use-case.js';

const session: CheckoutSession = {
  id: 's1',
  lines: [],
  productSubtotalInCents: 1_850_000,
  guestEmail: 'ada@example.com',
  addressLine: 'Calle 1',
  city: 'Medellín',
  region: 'Antioquia',
  customerId: null,
  shippingMethod: 'URBAN',
};

describe('QuoteCheckoutUseCase', () => {
  it('cotiza el urbano y rechaza el envío incompleto', async () => {
    const useCase = new QuoteCheckoutUseCase(repository(session));
    const delivery = {
      addressLine: ' Calle 1 ',
      city: ' Medellín ',
      region: ' Antioquia ',
      shippingMethod: 'URBAN' as const,
    };

    await expect(useCase.execute('s1')).resolves.toMatchObject({
      ok: true,
      value: { totalInCents: 3_130_000, shippingInCents: 990_000 },
    });
    await expect(useCase.execute(undefined)).resolves.toEqual({
      ok: false,
      error: 'CHECKOUT_NOT_FOUND',
    });
    await expect(useCase.save(undefined, delivery)).resolves.toEqual({
      ok: false,
      error: 'CHECKOUT_NOT_FOUND',
    });
    await expect(useCase.save('s1', { ...delivery, addressLine: '  ' })).resolves.toEqual({
      ok: false,
      error: 'DELIVERY_INVALID',
    });
    await expect(useCase.save('s1', delivery)).resolves.toMatchObject({ ok: true });
  });

  it('exige modalidad cuando la sesión no tiene envío', async () => {
    const bare = new QuoteCheckoutUseCase(repository({ ...session, shippingMethod: null }));
    const missing = new QuoteCheckoutUseCase(repository(null));

    await expect(bare.execute('s1')).resolves.toEqual({ ok: false, error: 'SHIPPING_REQUIRED' });
    await expect(missing.execute('s1')).resolves.toEqual({
      ok: false,
      error: 'CHECKOUT_NOT_FOUND',
    });
    await expect(
      missing.save('s1', {
        addressLine: 'Calle 1',
        city: 'Medellín',
        region: 'Antioquia',
        shippingMethod: 'NATIONAL',
      }),
    ).resolves.toEqual({ ok: false, error: 'CHECKOUT_NOT_FOUND' });
  });
});

function repository(found: CheckoutSession | null): CheckoutSessionRepositoryPort {
  const saved = found ?? 'CHECKOUT_NOT_FOUND';
  return {
    create: () => Promise.resolve(found ?? session),
    findById: () => Promise.resolve(found),
    upsertLine: () => Promise.resolve(saved),
    updateLine: () => Promise.resolve(saved),
    removeLine: () => Promise.resolve(saved),
    saveContact: () => Promise.resolve(saved),
    linkCustomer: () => Promise.resolve(saved),
    saveDelivery: (_id, delivery) =>
      Promise.resolve(
        found ? { ...found, ...delivery, shippingMethod: delivery.shippingMethod } : saved,
      ),
  };
}
