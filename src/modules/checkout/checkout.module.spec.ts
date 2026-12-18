import { describe, expect, it } from '@jest/globals';
import { Test } from '@nestjs/testing';
import { GetCheckoutSessionUseCase } from './application/use-cases/get-checkout-session.use-case.js';
import { CHECKOUT_SESSION_REPOSITORY } from './domain/checkout.tokens.js';
import { CheckoutModule } from './checkout.module.js';

describe('CheckoutModule', () => {
  it('responde que la sesión no existe cuando el puerto no la tiene', async () => {
    const moduleRef = await Test.createTestingModule({
      imports: [CheckoutModule],
    })
      .overrideProvider(CHECKOUT_SESSION_REPOSITORY)
      .useValue({
        create: () => Promise.resolve({ id: 's1', lines: [], productSubtotalInCents: 0 }),
        findById: () => Promise.resolve(null),
        upsertLine: () => Promise.resolve('CHECKOUT_NOT_FOUND'),
        updateLine: () => Promise.resolve('LINE_NOT_FOUND'),
        removeLine: () => Promise.resolve('LINE_NOT_FOUND'),
        saveContact: () => Promise.resolve('CHECKOUT_NOT_FOUND'),
        linkCustomer: () => Promise.resolve('CHECKOUT_NOT_FOUND'),
        saveDelivery: () => Promise.resolve('CHECKOUT_NOT_FOUND'),
      })
      .compile();

    await expect(moduleRef.get(GetCheckoutSessionUseCase).execute('ausente')).resolves.toEqual({
      ok: false,
      error: 'CHECKOUT_NOT_FOUND',
    });
  });
});
